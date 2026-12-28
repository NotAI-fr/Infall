package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
)

// The browsers on this computer that can draw the game, the best one first.
func browsers() []string {
	var all []string
	for _, name := range append(candidates(), "firefox") { // it has no plain window, only full screen
		if path, err := exec.LookPath(name); err == nil && !slices.Contains(all, path) {
			all = append(all, path)
		}
	}
	return all
}

// Chromium and what is built on it. Only these can show a page as a plain window.
func candidates() []string {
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
func window(url string, full bool, extra []string) *exec.Cmd {
	found := browsers()
	if slices.Contains(found, chosen.Browser) {
		found = []string{chosen.Browser}
	}
	if len(found) == 0 {
		if runtime.GOOS == "windows" {
			exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
		} else {
			exec.Command("xdg-open", url).Start()
		}
		return nil
	}
	if filepath.Base(found[0]) == "firefox" {
		profile := filepath.Join(saves, "firefox")
		check(os.MkdirAll(profile, 0o700))
		return exec.Command(found[0], "--no-remote", "--profile", profile, "--kiosk", url)
	}
	withoutBlocker(filepath.Join(saves, "chromium", "Default"))
	args := []string{"--app=" + url, "--user-data-dir=" + filepath.Join(saves, "chromium"), "--class=Infall", "--window-size=1280,720",
		"--no-first-run", "--no-default-browser-check", "--disable-background-mode",
		"--disable-extensions", "--disable-sync", "--disable-component-update", "--disable-background-networking"}
	if full {
		args = append(args, "--start-fullscreen")
	}
	return exec.Command(found[0], append(args, extra...)...)
}
