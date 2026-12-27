package main

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

// Makes the signed app in the folder dist.
func makeApp(name string) (string, *key, error) {
	k, err := findKey()
	if err != nil {
		return "", nil, err
	}
	app, _ := filepath.Abs(filepath.Join("dist", name))
	if err := fill("shell-android", "assets/", app); err != nil {
		return "", nil, err
	}
	return app, k, sign(app, k)
}

func android() error {
	app, _, err := makeApp("swing.apk")
	if err != nil {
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
		if err := exec.Command(adb, "uninstall", "fr.notai.swing").Run(); err != nil {
			return errors.New("the old Swing could not be removed. Remove it on the phone, then start again")
		}
		said, err = exec.Command(adb, "install", app).CombinedOutput()
	}
	if err != nil {
		return errors.New(strings.TrimSpace(string(said)))
	}
	fmt.Println("Done. Swing is on the phone.")
	return nil
}

const otherKey = `A Swing signed with another key is on the phone. Android wants that one removed
first, once. Its best score goes with it.`

// The key file: the one from last time, or one the person points to. Only its
// place is remembered, never the password.
func findKey() (*key, error) {
	base, err := dataFolder()
	if err != nil {
		return nil, err
	}
	note := filepath.Join(base, "key-path")
	saved, _ := os.ReadFile(note)
	path := strings.TrimSpace(string(saved))
	if _, err := os.Stat(path); err != nil {
		path = ""
	}
	if path != "" {
		fmt.Println("\nSigning with your key:", path)
		if !yes("Use this one?") {
			path = ""
		}
	}
	if path == "" {
		if path, err = pickKey(); err != nil {
			return nil, err
		}
	}
	k, err := openKey(path)
	if err != nil {
		return nil, err
	}
	return k, errors.Join(os.MkdirAll(base, 0o700), os.WriteFile(note, []byte(path+"\n"), 0o600))
}

// A key for people who have none. It has no password, and stays on this computer.
func makeKey() (string, error) {
	base, err := dataFolder()
	if err != nil {
		return "", err
	}
	path := filepath.Join(base, "android-key.p12")
	if _, err := os.Stat(path); err == nil {
		return path, nil // made before
	}
	data, err := newPKCS12()
	if err != nil {
		return "", err
	}
	if err := errors.Join(os.MkdirAll(base, 0o700), os.WriteFile(path, data, 0o600)); err != nil {
		return "", err
	}
	fmt.Println("Made your key:", path+"\nKeep that file and don't share it.")
	return path, nil
}

func pickKey() (string, error) {
	fmt.Println("\nAndroid only installs signed apps, and an update only with the same key as before.")
	if choose("Do you have a key you sign apps with?", "Yes, use that one", "No, make one for me") == 1 {
		return makeKey()
	}
	home, _ := os.UserHomeDir()
	found := keysIn(filepath.Join(home, "Projects"), filepath.Join(home, "projects"))
	if len(found) > 0 {
		if n := choose("Which key file?", append(found, "Another one")...); n < len(found) {
			return found[n], nil
		}
	}
	for {
		path := strings.Trim(ask("Path of the key file (.jks, .keystore, .p12 or .pfx):"), `"'`)
		if rest, ok := strings.CutPrefix(path, "~"); ok {
			path = filepath.Join(home, rest)
		}
		if info, err := os.Stat(path); err == nil && !info.IsDir() {
			return filepath.Abs(path)
		}
		fmt.Println("There is no file there.")
	}
}

// Looks for key files by name only. Nothing is opened.
func keysIn(folders ...string) []string {
	var found []string
	var seen []fs.FileInfo
	for _, folder := range folders {
		info, err := os.Stat(folder)
		if err != nil || len(seen) > 0 && os.SameFile(seen[0], info) { // Projects and projects can be one folder
			continue
		}
		seen = append(seen, info)
		folder, _ = filepath.EvalSymlinks(folder)
		filepath.WalkDir(folder, func(path string, entry fs.DirEntry, err error) error {
			if err != nil {
				return nil
			}
			name := strings.ToLower(entry.Name())
			if entry.IsDir() {
				deep := strings.Count(strings.TrimPrefix(path, folder), string(filepath.Separator)) > 5
				if deep || path != folder && (name == "node_modules" || name == ".git" || name == "build") {
					return filepath.SkipDir
				}
				return nil
			}
			switch filepath.Ext(name) {
			case ".jks", ".keystore", ".p12", ".pfx":
				if name != "debug.keystore" && len(found) < 20 {
					found = append(found, path)
				}
			}
			return nil
		})
	}
	return found
}
