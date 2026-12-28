// Infall on Windows and Linux. The setup puts the game files at the end of this
// program. It serves them to this computer only, and opens them in a window of
// a browser that is already here. It can also install and update itself, for
// this user only. Build: wrap/build.sh
package main

import (
	"archive/zip"
	"bufio"
	"crypto/rand"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
)

const address = "127.0.0.1:47811" // never change it: the best score is saved under it

const help = `infall             play. infall play does the same
infall install     put it in the menu, for this user only. Also for an update
infall settings    browser engine, full screen, best score
infall uninstall   remove it
Add --fullscreen or --window to choose how it opens.`

var types = map[string]string{".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".ico": "image/x-icon"}

//go:embed page.html
var page string

//go:embed infall.ico
var icon []byte

var (
	self   string // this program
	saves  string // the folder with the best score and the settings
	chosen struct {
		Browser    string
		Fullscreen bool
	}
	key    = rand.Text()   // only our own pages know it, so no website can press the buttons
	failed error           // why installing did not work
	pack   *zip.ReadCloser // the game files, at the end of this program
	packs  sync.RWMutex    // an update changes them
	remove string          // what to do once the window is closed: "", "keep" or "all"
)

func main() {
	var err error
	self, err = os.Executable()
	check(err)
	if real, err := filepath.EvalSymlinks(self); err == nil {
		self = real
	}
	config, err := os.UserConfigDir()
	check(err)
	pack, err = zip.OpenReader(self)
	check(err)
	tidy()

	full, show, command, args, extra := "", false, "play", os.Args[1:], []string(nil)
	if i := slices.Index(args, "--"); i >= 0 { // the rest goes to the browser, for the automatic check
		args, extra = args[:i], args[i+1:]
	}
	for _, word := range args {
		switch word = strings.TrimLeft(word, "-"); word {
		case "fullscreen", "window":
			full = word
		case "show": // the result of installing, in a window
			show = true
		case "play", "install", "settings", "uninstall":
			command = word
		default:
			fmt.Println(help)
			return
		}
	}
	place := ""
	if command == "install" {
		failed = install()
		if !show {
			check(failed)
			fmt.Println("Infall is in your menu now. The program is", installed())
			return
		}
		place = "installed"
	}

	server, err := net.Listen("tcp", address)
	for i := 0; err != nil && i < 24; i++ { // one that was just closed takes a moment to leave
		time.Sleep(500 * time.Millisecond)
		server, err = net.Listen("tcp", address)
	}
	check(err)
	saves = savesFolder(config) // no other window of the game is open now
	if data, err := os.ReadFile(filepath.Join(saves, "settings.json")); err == nil {
		json.Unmarshal(data, &chosen)
	}
	if command == "settings" || command == "uninstall" {
		place = command
	}
	go func() {
		for {
			if c, err := server.Accept(); err == nil {
				go answer(c)
			}
		}
	}()

	started := time.Now()
	shown := window("http://"+address+"/"+place, (full == "fullscreen" || full == "" && chosen.Fullscreen) && place == "", extra)
	if shown == nil {
		fmt.Println("Infall is at http://" + address + "/ for as long as this runs. Ctrl+C stops it.")
		select {}
	}
	shown.Run()
	time.Sleep(10*time.Second - time.Since(started)) // some browsers hand the window over and return at once
	if remove != "" {
		pack.Close()
		check(uninstall(remove == "all"))
	}
}

func check(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "Infall:", err)
		os.Exit(1)
	}
}

func keep() error {
	data, _ := json.Marshal(chosen)
	return firstError(os.MkdirAll(saves, 0o700), os.WriteFile(filepath.Join(saves, "settings.json"), data, 0o600))
}

func firstError(all ...error) error {
	for _, err := range all {
		if err != nil {
			return err
		}
	}
	return nil
}

func answer(c net.Conn) {
	defer c.Close()
	c.SetDeadline(time.Now().Add(30 * time.Second))
	in := bufio.NewReader(io.LimitReader(c, 1<<16))
	first, err := in.ReadString('\n')
	host := ""
	for line := first; err == nil && strings.TrimSpace(line) != ""; {
		line, err = in.ReadString('\n')
		if name, value, _ := strings.Cut(line, ":"); strings.EqualFold(name, "host") {
			host = strings.TrimSpace(value)
		}
	}
	words := strings.Fields(first)
	if err != nil || len(words) < 2 || host != address {
		return
	}
	name, query, _ := strings.Cut(strings.TrimPrefix(words[1], "/"), "?")
	say := func(status, kind string, body []byte) {
		fmt.Fprintf(c, "HTTP/1.1 %s\r\nContent-Type: %s\r\nContent-Length: %d\r\nCache-Control: no-cache\r\nX-Frame-Options: DENY\r\nConnection: close\r\n\r\n", status, kind, len(body))
		c.Write(body)
	}
	switch {
	case words[0] == "POST" && strings.HasPrefix(name, key+"/"):
		if err := press(strings.TrimPrefix(name, key+"/"), query); err != nil {
			say("500 Error", "text/plain", []byte(err.Error()))
		} else {
			say("200 OK", "text/plain", nil)
		}
	case words[0] != "GET":
		say("405 Method Not Allowed", "text/plain", nil)
	case name == "installed" || name == "settings" || name == "uninstall":
		why := ""
		if failed != nil {
			why = failed.Error()
		}
		facts, _ := json.Marshal(map[string]any{"key": key, "browsers": browsers(), "chosen": chosen, "installed": isGame(installed()), "failed": why})
		say("200 OK", types[".html"], []byte(strings.Replace(page, "FACTS", string(facts), 1)))
	case name == "update":
		say("200 OK", types[".json"], updateFacts())
	case name == "favicon.ico":
		say("200 OK", types[".ico"], icon)
	default:
		if name == "" {
			name = "index.html"
		}
		packs.RLock()
		body, err := read(&pack.Reader, name)
		packs.RUnlock()
		if err == nil {
			say("200 OK", types[filepath.Ext(name)], body)
		} else {
			say("404 Not Found", "text/plain", nil)
		}
	}
}

func read(pack *zip.Reader, name string) ([]byte, error) {
	file, err := pack.Open(name)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	return io.ReadAll(file)
}

// A button on one of our own pages.
func press(button, value string) error {
	switch button {
	case "browser": // its place in the list, or nothing for automatic
		chosen.Browser = ""
		for i, name := range browsers() {
			if fmt.Sprint(i) == value {
				chosen.Browser = name
			}
		}
	case "fullscreen":
		chosen.Fullscreen = value == "true"
	case "update":
		download()
		return nil
	case "apply":
		return apply()
	case "uninstall":
		remove = map[bool]string{true: "all", false: "keep"}[value == "all"]
		return nil
	}
	return keep()
}
