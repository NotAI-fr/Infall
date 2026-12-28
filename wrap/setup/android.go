package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func android() error {
	k, err := findKey()
	if err != nil {
		return err
	}
	app, _ := filepath.Abs(filepath.Join("dist", "infall.apk"))
	if err := fill("shell-android", "assets/", app); err != nil {
		return err
	}
	if err := sign(app, k); err != nil {
		return err
	}
	fmt.Println("\nThe app is ready:\n  " + app)
	adb, _ := exec.LookPath("adb")
	if adb == "" {
		return share(app)
	}
	switch choose("How should it get onto the phone or tablet?", "By USB cable (USB debugging has to be on)", "Over Wi-Fi", "I'll copy the file myself") {
	case 0:
		return usb(adb, app)
	case 1:
		return share(app)
	}
	return nil
}

func usb(adb, app string) error {
	for {
		list, _ := exec.Command(adb, "devices").Output()
		if strings.Contains(string(list), "\tdevice") {
			break
		}
		if strings.Contains(string(list), "\tunauthorized") {
			fmt.Println("\nThe phone asks whether to allow USB debugging. Allow it.")
		} else {
			fmt.Println("\nNo phone found. Plug it in and turn on USB debugging in its developer options.")
		}
		if !yes("Try again?") {
			fmt.Println("The app is still at", app)
			return nil
		}
	}
	fmt.Println("Installing...")
	said, err := exec.Command(adb, "install", "-r", app).CombinedOutput()
	if strings.Contains(string(said), "UPDATE_INCOMPATIBLE") {
		fmt.Println("\n" + otherKey)
		if !yes("Remove the old one now?") {
			return nil
		}
		if err := exec.Command(adb, "uninstall", "fr.notai.infall").Run(); err != nil {
			return errors.New("the old Infall could not be removed. Remove it on the phone, then start again")
		}
		said, err = exec.Command(adb, "install", app).CombinedOutput()
	}
	if err != nil {
		return errors.New(strings.TrimSpace(string(said)))
	}
	fmt.Println("Done. Infall is on the phone.")
	return nil
}

const otherKey = `The app you make here is signed with a key of your own. It cannot update an Infall
that came from somewhere else, such as the official release: remove that one from
the phone first. Its best score goes with it.`

// Android only installs signed apps, and updates one only with the same key. So
// this makes a key the first time and uses it from then on. Whoever has a key
// already can use that instead: ./install.sh --key FILE
func findKey() (*key, error) {
	if len(os.Args) == 3 && os.Args[1] == "--key" {
		return openKey(os.Args[2])
	}
	base, err := dataFolder()
	if err != nil {
		return nil, err
	}
	path := filepath.Join(base, "android-key.p12")
	old := filepath.Join(filepath.Dir(base), "swing-game", "android-key.p12") // up to 0.62.0
	if _, err := os.Stat(path); err != nil && os.MkdirAll(base, 0o700) == nil && os.Rename(old, path) == nil {
		os.Remove(filepath.Dir(old)) // only if nothing else is in it
	}
	if _, err := os.Stat(path); err != nil {
		data, err := newPKCS12()
		if err != nil {
			return nil, err
		}
		if err := errors.Join(os.MkdirAll(base, 0o700), os.WriteFile(path, data, 0o600)); err != nil {
			return nil, err
		}
	}
	return openKey(path)
}

// Where the key is kept.
func dataFolder() (string, error) {
	home, err := os.UserHomeDir()
	base := os.Getenv("XDG_DATA_HOME")
	if windows {
		base = os.Getenv("LocalAppData")
	}
	if base == "" {
		base = filepath.Join(home, ".local", "share")
	}
	return filepath.Join(base, "infall"), err
}
