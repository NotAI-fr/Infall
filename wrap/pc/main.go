// Swing on Windows and Linux. The setup puts the game files at the end of this
// program. It serves them to this computer only, and opens them in a window
// of a browser that is already here. Build: wrap/build.sh
package main

import (
	"archive/zip"
	"bufio"
	"fmt"
	"io"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const address = "127.0.0.1:47811" // never change it: the best score is saved under it

var types = map[string]string{".html": "text/html", ".js": "text/javascript", ".json": "application/json"}

func main() {
	self, err := os.Executable()
	check(err)
	pack, err := zip.OpenReader(self)
	check(err)
	server, err := net.Listen("tcp", address)
	for i := 0; err != nil && i < 24; i++ { // one that was just closed takes a moment to leave
		time.Sleep(500 * time.Millisecond)
		server, err = net.Listen("tcp", address)
	}
	check(err)
	go func() {
		for {
			if c, err := server.Accept(); err == nil {
				go answer(c, &pack.Reader)
			}
		}
	}()

	started := time.Now()
	window := open("http://" + address + "/")
	if window == nil {
		fmt.Println("Swing is at http://" + address + "/ for as long as this runs. Ctrl+C stops it.")
		select {}
	}
	window.Args = append(window.Args, os.Args[1:]...) // the automatic check asks for a way in
	window.Run()
	time.Sleep(10*time.Second - time.Since(started)) // some browsers hand the window over and return at once
}

func check(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "Swing could not start:", err)
		os.Exit(1)
	}
}

func answer(c net.Conn, pack *zip.Reader) {
	defer c.Close()
	c.SetDeadline(time.Now().Add(30 * time.Second))
	in := bufio.NewReader(c)
	first, err := in.ReadString('\n')
	for line := first; err == nil && strings.TrimSpace(line) != ""; {
		line, err = in.ReadString('\n')
	}
	words := strings.Fields(first)
	if err != nil || len(words) < 2 || words[0] != "GET" {
		return
	}
	name := strings.TrimPrefix(strings.SplitN(words[1], "?", 2)[0], "/")
	if name == "" {
		name = "index.html"
	}
	file, err := pack.Open(name)
	if err != nil {
		io.WriteString(c, "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
		return
	}
	defer file.Close()
	info, _ := file.Stat()
	fmt.Fprintf(c, "HTTP/1.1 200 OK\r\nContent-Type: %s\r\nContent-Length: %d\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n", types[filepath.Ext(name)], info.Size())
	io.Copy(c, file)
}

// Chromium and what is built on it. Only these can show a page as a plain window.
func browsers() []string {
	var all []string
	if runtime.GOOS == "windows" {
		for _, app := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
			for _, base := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
				all = append(all, filepath.Join(os.Getenv(base), app))
			}
		}
		return all
	}
	kinds := []string{"helium", "chromium", "chrome", "brave", "vivaldi", "microsoft-edge", "thorium"}
	if name := defaultBrowser(); name != "" { // wherever it is installed
		for _, kind := range kinds {
			if strings.Contains(strings.ToLower(filepath.Base(name)), kind) {
				all = append(all, name)
			}
		}
	}
	all = append(all, "helium-browser", "helium", "chromium", "chromium-browser", "google-chrome-stable", "google-chrome",
		"brave", "brave-browser", "vivaldi-stable", "vivaldi", "microsoft-edge-stable", "microsoft-edge", "/opt/helium-browser-bin/helium-wrapper")
	home, _ := os.UserHomeDir()
	for _, folder := range []string{"Applications", "AppImages", ".local/bin", "bin", "Downloads", "Desktop", "."} {
		found, _ := filepath.Glob(filepath.Join(home, folder, "[Hh]elium*.[Aa]pp[Ii]mage"))
		all = append(all, found...)
	}
	return all
}

// Helium comes with an ad blocker that takes more memory than the game. This turns
// it off in the game's own profile only, before the first start.
func withoutBlocker(profile string) {
	file := filepath.Join(profile, "Preferences")
	if _, err := os.Stat(file); err != nil && os.MkdirAll(profile, 0o700) == nil {
		os.WriteFile(file, []byte(`{"extensions":{"settings":{"blockjmkbacgjkknlgpkjjiijinjdanf":{"disable_reasons":[1]}}}}`), 0o600)
	}
}

// The program behind the browser that links open in.
func defaultBrowser() string {
	id, err := exec.Command("xdg-settings", "get", "default-web-browser").Output()
	if err != nil {
		return ""
	}
	home, _ := os.UserHomeDir()
	folders := []string{os.Getenv("XDG_DATA_HOME"), filepath.Join(home, ".local/share")}
	folders = append(folders, filepath.SplitList(os.Getenv("XDG_DATA_DIRS"))...)
	for _, folder := range append(folders, "/usr/local/share", "/usr/share") {
		text, err := os.ReadFile(filepath.Join(folder, "applications", strings.TrimSpace(string(id))))
		if err != nil {
			continue
		}
		for _, line := range strings.Split(string(text), "\n") {
			if command, ok := strings.CutPrefix(line, "Exec="); ok {
				if strings.HasPrefix(command, `"`) {
					return strings.SplitN(command, `"`, 3)[1]
				}
				for _, word := range strings.Fields(command) {
					if word != "env" && !strings.Contains(word, "=") {
						return word
					}
				}
			}
		}
	}
	return ""
}

// A window without tabs or an address bar, with saves of its own, so it never
// touches the browser's tabs or settings, whether that is running or not.
func open(url string) *exec.Cmd {
	saves, err := os.UserConfigDir()
	check(err)
	saves = filepath.Join(saves, "swing-game")
	check(os.MkdirAll(saves, 0o700))
	for _, name := range browsers() {
		if path, err := exec.LookPath(name); err == nil {
			withoutBlocker(filepath.Join(saves, "chromium", "Default"))
			return exec.Command(path, "--app="+url, "--user-data-dir="+filepath.Join(saves, "chromium"), "--class=Swing", "--window-size=1280,720",
				"--no-first-run", "--no-default-browser-check", "--disable-background-mode",
				"--disable-extensions", "--disable-sync", "--disable-component-update", "--disable-background-networking")
		}
	}
	if path, err := exec.LookPath("firefox"); err == nil { // it has no such window, only full screen
		profile := filepath.Join(saves, "firefox")
		check(os.MkdirAll(profile, 0o700))
		return exec.Command(path, "--no-remote", "--profile", profile, "--kiosk", url)
	}
	if runtime.GOOS == "windows" {
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	} else {
		exec.Command("xdg-open", url).Start()
	}
	return nil
}
