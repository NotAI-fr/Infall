package main

import (
	"fmt"
	"net"
	"net/http"
	"os"
	"strings"
)

const page = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Swing</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;padding:24px;background:#101010;color:#f2f2f2;font:18px/1.5 system-ui}a{padding:14px 24px;border:2px solid;border-radius:10px;color:inherit;text-align:center;text-decoration:none}a:first-of-type{background:#ff6a33;border-color:#ff6a33;color:#101010}p{max-width:34ch;margin:0}</style>
<a href="/swing.apk">Download the app</a><a href="/play/">Play in the browser</a>
<p>Open the download to install it. Android asks once whether this browser may install apps.</p>`

// Offers the game, and the app if there is one, to the devices on this Wi-Fi.
func share(app string) error {
	files := http.NewServeMux()
	game := func(w http.ResponseWriter, r *http.Request) { // the game files and nothing else in the folder
		name := strings.TrimPrefix(r.URL.Path, "/")
		if app != "" {
			name = strings.TrimPrefix(name, "play/")
		}
		if name == "" {
			name = "index.html"
		}
		found := false
		each(func(n string) error { found = found || n == name; return nil })
		if !found {
			http.NotFound(w, r)
			return
		}
		if strings.HasSuffix(name, ".js") { // Windows sometimes says it is plain text
			w.Header().Set("Content-Type", "text/javascript")
		}
		w.Header().Set("Cache-Control", "no-cache")
		if name == "index.html" { // ServeFile would send this name away
			data, _ := os.ReadFile(name)
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Write(data)
			return
		}
		http.ServeFile(w, r, name)
	}
	if app == "" {
		files.HandleFunc("/", game)
	} else {
		files.HandleFunc("/play/", game)
		files.HandleFunc("/swing.apk", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/vnd.android.package-archive")
			http.ServeFile(w, r, app)
		})
		files.HandleFunc("/{$}", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			fmt.Fprint(w, page)
		})
	}

	var line net.Listener
	var err error
	for port := 8000; port < 8010; port++ {
		if line, err = net.Listen("tcp4", fmt.Sprintf(":%d", port)); err == nil {
			break
		}
	}
	if err != nil {
		return err
	}
	go http.Serve(line, files)
	port := line.Addr().(*net.TCPAddr).Port
	fmt.Printf("\nOpen this in the browser of any device on the same Wi-Fi:\n  http://%s:%d\n", ownAddress(), port)
	if app == "" {
		fmt.Printf("On this computer:\n  http://localhost:%d\n", port)
	}
	fmt.Println("If it does not load, this computer's firewall is probably blocking it.")
	if app != "" {
		fmt.Println("\nIf the phone refuses to update the app: " + strings.ReplaceAll(otherKey, "\n", " "))
	}
	ask("\nKeep this open while you use it. Press Enter to stop.")
	return nil
}

// This computer's address in the network it reaches others through. Nothing is sent.
func ownAddress() string {
	if c, err := net.Dial("udp4", "192.0.2.1:9"); err == nil {
		defer c.Close()
		return c.LocalAddr().(*net.UDPAddr).IP.String()
	}
	return "<this computer's IP address>"
}
