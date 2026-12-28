// "Install Infall", the small program next to "Play Infall". It has that one
// install itself, so that the game is not in the download twice.
package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func main() {
	self, err := os.Executable()
	if err == nil {
		game := filepath.Join(filepath.Dir(self), "Play Infall"+strings.ToLower(filepath.Ext(self)))
		err = exec.Command(game, append([]string{"install", "--show"}, os.Args[1:]...)...).Run()
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "Play Infall has to be in the same folder:", err)
		os.Exit(1)
	}
}
