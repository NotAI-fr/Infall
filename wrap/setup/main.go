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
	fmt.Println("Infall setup")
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

// The game for a PC: a folder with one program to play and one to install.
func pc(system string) (string, error) {
	end := map[bool]string{true: ".exe"}[system == "windows"]
	folder, _ := filepath.Abs(filepath.Join("dist", "Infall-"+system))
	if err := fill("shell-"+system, "", filepath.Join(folder, "Play Infall"+end)); err != nil {
		return "", err
	}
	data, err := os.ReadFile(filepath.Join("tools", "installer-"+system))
	if err != nil {
		return "", err
	}
	return folder, os.WriteFile(filepath.Join(folder, "Install Infall"+end), data, 0o755)
}

func here() error {
	folder, err := pc(runtime.GOOS)
	if err != nil {
		return err
	}
	game := filepath.Join(folder, "Play Infall"+map[bool]string{true: ".exe"}[windows])
	if said, err := exec.Command(game, "install").CombinedOutput(); err != nil { // the game does that itself
		return fmt.Errorf("%s. If Infall is open, close it first", strings.TrimSpace(string(said)))
	}
	fmt.Println("\nDone. Infall is now in your menu, and this folder is no longer needed.")
	if yes("Start it now?") {
		return exec.Command(game).Start()
	}
	return nil
}

func other() error {
	system := []string{"windows", "linux"}[choose("What does that computer run?", "Windows", "Linux")]
	folder, err := pc(system)
	if err != nil {
		return err
	}
	fmt.Printf("\nDone. Copy this folder to that computer. It has one program to play and one to install:\n  %s\n", folder)
	return nil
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
