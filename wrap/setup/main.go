// The guided setup behind install.sh and install.exe. It puts the game files
// into the empty shells in tools. Build: wrap/build.sh
package main

import (
	"archive/zip"
	"bufio"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"

	"golang.org/x/term"
)

var (
	in      = bufio.NewReader(os.Stdin)
	windows = runtime.GOOS == "windows"
)

func main() {
	err := setup()
	if err != nil {
		fmt.Println("\nThat did not work:", err)
	}
	if windows {
		ask("\nPress Enter to close.")
	}
	if err != nil {
		os.Exit(1)
	}
}

func setup() error {
	if len(os.Args) > 1 && (len(os.Args) != 3 || os.Args[1] != "--key") {
		return errors.New("the only option is --key FILE, to sign the Android app with a key you already have")
	}
	if len(os.Args) == 3 { // before leaving the folder it was typed in
		os.Args[2], _ = filepath.Abs(os.Args[2])
	}
	if self, err := os.Executable(); err == nil { // started from any folder
		os.Chdir(filepath.Join(filepath.Dir(self), map[bool]string{true: ".", false: ".."}[windows]))
	}
	if _, err := os.Stat("game/main.js"); err != nil {
		return errors.New("the game files are not here. Unzip the whole folder first, then start this from inside it")
	}
	fmt.Println("Swing setup")
	switch choose("Where do you want to play?", "On this computer", "On an Android phone or tablet, as an app", "On another computer", "In a browser, on any device on this Wi-Fi") {
	case 0:
		return here()
	case 1:
		return android()
	case 2:
		return other()
	default:
		return share("")
	}
}

func ask(question string) string {
	fmt.Print(question + " ")
	line, err := in.ReadString('\n')
	if err != nil && line == "" {
		fmt.Println()
		os.Exit(1) // nobody is there to answer
	}
	return strings.TrimSpace(line)
}

func yes(question string) bool {
	return strings.HasPrefix(strings.ToLower(ask(question+" (y/n)")), "y")
}

func choose(question string, options ...string) int {
	fmt.Println("\n" + question)
	for i, option := range options {
		fmt.Printf("  %d  %s\n", i+1, option)
	}
	for {
		if n, err := strconv.Atoi(ask("Number:")); err == nil && n >= 1 && n <= len(options) {
			return n - 1
		}
	}
}

// Typed without showing it. It is never saved or printed.
func password(question string) string {
	fd := int(os.Stdin.Fd())
	if !term.IsTerminal(fd) {
		return ask(question)
	}
	fmt.Print(question + " ")
	word, _ := term.ReadPassword(fd)
	fmt.Println()
	return string(word)
}

// Adds the game files to the end of a shell: the same ones for every device.
func fill(shell, folder, to string) error {
	program, err := os.ReadFile(filepath.Join("tools", shell))
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(to), 0o755); err != nil {
		return err
	}
	draft := to + ".new"
	out, err := os.OpenFile(draft, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o755)
	if err != nil {
		return err
	}
	defer os.Remove(draft)
	defer out.Close()
	pack := zip.NewWriter(out)
	if folder == "" { // a program, with the pack behind it
		if _, err := out.Write(program); err != nil {
			return err
		}
		pack.SetOffset(int64(len(program)))
	} else if err := copyPack(pack, program); err != nil {
		return err
	}
	if err := each(func(name string) error {
		w, err := pack.Create(folder + name)
		if err != nil {
			return err
		}
		data, err := os.ReadFile(filepath.FromSlash(name))
		if err != nil {
			return err
		}
		_, err = w.Write(data)
		return err
	}); err != nil {
		return err
	}
	if err := errors.Join(pack.Close(), out.Close()); err != nil {
		return err
	}
	os.Remove(to) // Windows does not replace a file by renaming over a read-only one
	return os.Rename(draft, to)
}

// The files of the game, by their names with forward slashes.
func each(do func(string) error) error {
	if err := do("index.html"); err != nil {
		return err
	}
	return filepath.WalkDir("game", func(path string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return err
		}
		return do(filepath.ToSlash(path))
	})
}

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><rect width="72" height="72" rx="16"/><path d="M50 4 31 40" stroke="#fff" stroke-width="3"/><circle cx="31" cy="43" r="12" fill="#ff6a33"/></svg>
`

func here() error {
	base, err := dataFolder()
	if err != nil {
		return err
	}
	game := filepath.Join(base, "swing")
	if windows {
		game = filepath.Join(base, "Swing.exe")
	}
	if err := fill(map[bool]string{true: "shell-windows", false: "shell-linux"}[windows], "", game); err != nil {
		return fmt.Errorf("%w. If Swing is open, close it first", err)
	}
	if windows {
		// The names go in through the environment, so that no character in them can break the command.
		link := exec.Command("powershell", "-NoProfile", "-Command", `$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Programs')) 'Swing.lnk')); $s.TargetPath = $env:SWING_GAME; $s.Save()`)
		link.Env = append(os.Environ(), "SWING_GAME="+game)
		err = link.Run()
	} else {
		menu := filepath.Join(filepath.Dir(base), "applications")
		picture := filepath.Join(base, "swing.svg")
		err = errors.Join(os.MkdirAll(menu, 0o755), os.WriteFile(picture, []byte(icon), 0o644),
			os.WriteFile(filepath.Join(menu, "swing-game.desktop"), []byte("[Desktop Entry]\nType=Application\nName=Swing\nExec=\""+game+"\"\nIcon="+picture+"\nCategories=Game;\nStartupWMClass=Swing\n"), 0o644))
	}
	if err != nil {
		return fmt.Errorf("the game is ready as %s, but could not be added to the menu: %w", game, err)
	}
	fmt.Println("\nDone. Swing is now in the " + map[bool]string{true: "Start menu", false: "app menu"}[windows] + ", and this folder is no longer needed.\nF11 is full screen.")
	if yes("Start it now?") {
		return exec.Command(game).Start()
	}
	return nil
}

func other() error {
	name, shell := "Swing.exe", "shell-windows"
	if choose("What does that computer run?", "Windows", "Linux") == 1 {
		name, shell = "swing", "shell-linux"
	}
	to, _ := filepath.Abs(filepath.Join("dist", name))
	if err := fill(shell, "", to); err != nil {
		return err
	}
	fmt.Printf("\nDone. Copy this one file to that computer and double-click it:\n  %s\n", to)
	return nil
}

// Where installed things and the key are kept.
func dataFolder() (string, error) {
	home, err := os.UserHomeDir()
	base := os.Getenv("XDG_DATA_HOME")
	if windows {
		base = os.Getenv("LocalAppData")
	}
	if base == "" {
		base = filepath.Join(home, ".local", "share")
	}
	return filepath.Join(base, "swing-game"), err
}

// Copies an Android shell without repacking it, on the 4-byte steps Android asks for.
func copyPack(to *zip.Writer, program []byte) error {
	from, err := zip.NewReader(strings.NewReader(string(program)), int64(len(program)))
	if err != nil {
		return err
	}
	at := int64(0)
	for _, file := range from.File {
		head := file.FileHeader
		head.Flags &^= 8 // the sizes stand in front, not behind
		head.Extra = nil
		if file.Method == zip.Store {
			head.Extra = make([]byte, (4-(at+30+int64(len(file.Name)))%4)%4)
		}
		raw, err := file.OpenRaw()
		if err != nil {
			return err
		}
		w, err := to.CreateRaw(&head)
		if err != nil {
			return err
		}
		n, err := io.Copy(w, raw)
		if err != nil {
			return err
		}
		at += 30 + int64(len(file.Name)+len(head.Extra)) + n
	}
	return nil
}
