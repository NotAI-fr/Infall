package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"
)

// Set by wrap/build.sh.
var (
	version  string                                                             // of this program, such as 0.57.0
	official string                                                             // the fingerprint of the game files it was made for
	latest   = "https://api.github.com/repositories/1511664183/releases/latest" // its number, which stays when it is renamed
	files    = "https://github.com/"
)

// The game asks for this and shows the button. Android gives the same answers.
var update struct {
	sync.Mutex
	state   string  // "", checking, none, ready, loading, loaded, failed, done
	part    float64 // of the download, 0 to 1
	checked time.Time
	asset   asset
	program []byte // the new one
}

type asset struct {
	Name, Digest string
	Address      string `json:"browser_download_url"`
	Size         int64
}

func updateFacts() []byte {
	u := &update
	u.Lock()
	defer u.Unlock()
	if (u.state == "" || u.state == "none") && time.Since(u.checked) > time.Hour {
		u.state, u.checked = "checking", time.Now()
		go findUpdate()
	}
	facts, _ := json.Marshal(map[string]any{"key": key, "state": u.state, "part": u.part})
	return facts
}

func findUpdate() {
	found, one, err := newest()
	u := &update
	u.Lock()
	defer u.Unlock()
	u.state = "none"
	if err != nil {
		u.checked = time.Time{} // offline: look again when the game asks again
	} else if found != "" {
		u.state, u.asset = "ready", one
	}
}

// The newest release, if it is newer than this program and has a download for it.
func newest() (string, asset, error) {
	if fingerprint() != official { // somebody's own version of the game is never replaced
		return "", asset{}, nil
	}
	body, err := get(latest, 1<<20, nil)
	if err != nil {
		return "", asset{}, err
	}
	var release struct {
		Tag    string `json:"tag_name"`
		Assets []asset
	}
	if err := json.Unmarshal(body, &release); err != nil {
		return "", asset{}, err
	}
	found := strings.TrimPrefix(release.Tag, "v")
	name := "Infall-" + found + "-" + runtime.GOOS + map[bool]string{true: ".zip", false: ".tar.gz"}[windows]
	i := slices.IndexFunc(release.Assets, func(a asset) bool {
		return a.Name == name && strings.HasPrefix(a.Digest, "sha256:") && strings.HasPrefix(a.Address, files)
	})
	if i < 0 || !newer(found, version) {
		return "", asset{}, nil
	}
	return found, release.Assets[i], nil
}

func newer(a, b string) bool {
	x, y := numbers(a), numbers(b)
	return x != nil && y != nil && slices.Compare(x, y) > 0
}

func numbers(version string) []int {
	var a, b, c int
	if n, _ := fmt.Sscanf(version, "%d.%d.%d", &a, &b, &c); n != 3 || version != fmt.Sprintf("%d.%d.%d", a, b, c) {
		return nil
	}
	return []int{a, b, c}
}

// The same as sha256sum prints for the list of all files: see wrap/build.sh.
func fingerprint() string {
	packs.RLock()
	defer packs.RUnlock()
	var names []string
	for _, file := range pack.File {
		names = append(names, file.Name)
	}
	slices.Sort(names)
	all := sha256.New()
	for _, name := range names {
		data, err := read(&pack.Reader, name)
		if err != nil {
			return ""
		}
		fmt.Fprintf(all, "%x  %s\n", sha256.Sum256(data), name)
	}
	return fmt.Sprintf("%x", all.Sum(nil))
}

func get(url string, most int64, progress func(int)) ([]byte, error) {
	ask, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	ask.Header.Set("User-Agent", "Infall")
	said, err := (&http.Client{Timeout: 10 * time.Minute}).Do(ask)
	if err != nil {
		return nil, err
	}
	defer said.Body.Close()
	if said.StatusCode != 200 {
		return nil, errors.New(said.Status)
	}
	var data bytes.Buffer
	part := make([]byte, 64<<10)
	for {
		n, err := said.Body.Read(part)
		data.Write(part[:n])
		if progress != nil {
			progress(data.Len())
		}
		if int64(data.Len()) > most {
			return nil, errors.New("the answer is too long")
		}
		if err == io.EOF {
			return data.Bytes(), nil
		}
		if err != nil {
			return nil, err
		}
	}
}

// The Update button.
func download() {
	u := &update
	u.Lock()
	defer u.Unlock()
	if u.state != "ready" && u.state != "failed" {
		return
	}
	u.state, u.part = "loading", 0
	go func(from string, one asset) {
		data, err := get(from, one.Size, func(n int) {
			u.Lock()
			u.part = float64(n) / float64(one.Size)
			u.Unlock()
		})
		if err == nil && fmt.Sprintf("sha256:%x", sha256.Sum256(data)) != one.Digest {
			err = errors.New("the download is damaged")
		}
		var program []byte
		if err == nil {
			program, err = unpack(data)
		}
		u.Lock()
		defer u.Unlock()
		u.state, u.program = "loaded", program
		if err != nil {
			fmt.Fprintln(os.Stderr, "Infall: no update:", err)
			u.state = "failed"
		}
	}(u.asset.Address, u.asset)
}

// Play Infall, out of the download.
func unpack(data []byte) ([]byte, error) {
	if windows {
		all, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
		if err != nil {
			return nil, err
		}
		return read(all, "Play Infall.exe")
	}
	plain, err := gzip.NewReader(bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	for all := tar.NewReader(plain); ; {
		file, err := all.Next()
		if err != nil {
			return nil, err
		}
		if file.Typeflag == tar.TypeReg && path.Base(file.Name) == "Play Infall" {
			return io.ReadAll(all)
		}
	}
}

// Puts the new program in the place of this one. The game reloads after it and
// is the new one at once; this program itself is the new one from the next start.
func apply() error {
	u := &update
	u.Lock()
	defer u.Unlock()
	if u.state != "loaded" {
		return nil
	}
	err := replace(u.program)
	u.state, u.program = "done", nil
	if err != nil {
		u.state = "failed"
		return err
	}
	if self == installed() { // the menu entry may have changed too
		again := exec.Command(self, "install")
		hide(again)
		again.Run()
	}
	return nil
}

func previous() string { return self + ".old" }

func replace(program []byte) error {
	draft := self + ".new"
	defer os.Remove(draft)
	if err := os.WriteFile(draft, program, 0o755); err != nil {
		return err
	}
	if !isGame(draft) {
		return errors.New("the download is not Infall")
	}
	packs.Lock()
	defer packs.Unlock()
	pack.Close() // Windows moves no file that is open
	var err error
	if windows { // nor replaces a program that runs, but that one can step aside
		os.Remove(previous())
		if err = os.Rename(self, previous()); err == nil {
			if err = os.Rename(draft, self); err != nil {
				os.Rename(previous(), self)
			}
		}
	} else {
		err = os.Rename(draft, self)
	}
	fresh, broken := zip.OpenReader(self)
	if broken != nil {
		return firstError(err, broken)
	}
	pack = fresh
	return err
}

// What an update on Windows left behind.
func tidy() {
	if filepath.Ext(self) == ".exe" {
		os.Remove(previous())
	}
	if self == installed() {
		leaveOldName()
	}
}
