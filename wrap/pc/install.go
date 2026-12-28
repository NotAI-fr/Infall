package main

import (
	"archive/zip"
	_ "embed"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

const windows = runtime.GOOS == "windows"

func dataFolder() string {
	home, _ := os.UserHomeDir()
	base := os.Getenv("XDG_DATA_HOME")
	if windows {
		base = os.Getenv("LocalAppData")
	}
	if base == "" {
		base = filepath.Join(home, ".local", "share")
	}
	return base
}

func installed() string {
	if windows {
		return filepath.Join(dataFolder(), "infall", "Infall.exe")
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".local", "bin", "infall")
}

// Whether this is the installed program. The same place can be written in two ways on
// Windows, so this asks about the file.
func isInstalled() bool {
	mine, err := os.Stat(self)
	if err != nil {
		return false
	}
	there, err := os.Stat(installed())
	return err == nil && os.SameFile(mine, there)
}

// What install puts next to the program.
func entry() string   { return filepath.Join(dataFolder(), "applications", "infall.desktop") }
func picture() string { return filepath.Join(dataFolder(), "infall", "infall.png") }

// What it put there up to 0.62.0, when the game had another name. The program that is
// still running after an update stays, on Windows, until the next start.
func leaveOldName() {
	folder := filepath.Join(dataFolder(), "swing-game")
	home, _ := os.UserHomeDir()
	program := filepath.Join(home, ".local", "bin", "swing")
	if windows {
		program = filepath.Join(folder, "Swing.exe")
	}
	if isGame(program) {
		os.Remove(program)
	}
	for _, name := range []string{"Swing.exe.old", "swing", "swing.png", "swing.svg"} {
		os.Remove(filepath.Join(folder, name))
	}
	os.Remove(filepath.Join(dataFolder(), "applications", "swing-game.desktop"))
	os.Remove(folder) // only if nothing else is in it
}

// The folder with the best score and the settings. It had the old name up to 0.62.0,
// and keeps it for now if a browser still uses it.
func savesFolder(base string) string {
	folder, old := filepath.Join(base, "infall"), filepath.Join(base, "swing-game")
	if _, err := os.Stat(folder); err == nil {
		return folder
	}
	if _, err := os.Stat(old); err != nil {
		return folder
	}
	for i := 0; i < 6; i++ {
		_, chromium := os.Lstat(filepath.Join(old, "chromium", "SingletonLock"))
		_, firefox := os.Lstat(filepath.Join(old, "firefox", "lock"))
		if chromium != nil && firefox != nil && os.Rename(old, folder) == nil {
			forget("swing-game")
			return folder
		}
		time.Sleep(500 * time.Millisecond)
	}
	return old
}

// On Linux a browser keeps its cache for a folder of saves in another place, by the same name.
func forget(name string) {
	if cache, err := os.UserCacheDir(); err == nil && !windows {
		os.RemoveAll(filepath.Join(cache, name))
	}
}

// Whether that file is this game, and not another program with the same name.
func isGame(path string) bool {
	pack, err := zip.OpenReader(path)
	if err != nil {
		return false
	}
	defer pack.Close()
	_, err = pack.Open("game/main.js")
	return err == nil
}

//go:embed infall.png
var drawing []byte

func install() error {
	to := installed()
	if _, err := os.Stat(to); err == nil && !isGame(to) {
		return errors.New("there is another program at " + to + ", so nothing was changed")
	}
	if !isInstalled() {
		if err := copySelf(to); err != nil {
			return err
		}
	}
	var err error
	if windows {
		// The place goes in through the environment, so that no character in it can break the command.
		err = powershell(`$shell = New-Object -ComObject WScript.Shell
$menu = [Environment]::GetFolderPath('Programs')
foreach ($one in @(@('Infall', ''), @('Infall settings', 'settings'))) {
  $link = $shell.CreateShortcut((Join-Path $menu ($one[0] + '.lnk')))
  $link.TargetPath = $env:INFALL_GAME; $link.Arguments = $one[1]; $link.Save()
}
Remove-Item (Join-Path $menu 'Swing.lnk'), (Join-Path $menu 'Swing settings.lnk'), 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Swing' -ErrorAction SilentlyContinue # its old name
$list = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Infall'
New-Item $list -Force | Out-Null
Set-ItemProperty $list DisplayName 'Infall'
Set-ItemProperty $list DisplayIcon $env:INFALL_GAME
Set-ItemProperty $list UninstallString ('"' + $env:INFALL_GAME + '" uninstall')
Set-ItemProperty $list NoModify 1 -Type DWord
Set-ItemProperty $list NoRepair 1 -Type DWord`, to).Run()
	} else {
		text := "[Desktop Entry]\nType=Application\nName=Infall\nExec=\"" + to + "\"\nIcon=" + picture() + "\nCategories=Game;\nStartupWMClass=Infall\nActions=settings;uninstall;\n\n" +
			"[Desktop Action settings]\nName=Settings\nExec=\"" + to + "\" settings\n\n[Desktop Action uninstall]\nName=Uninstall\nExec=\"" + to + "\" uninstall\n"
		err = firstError(os.MkdirAll(filepath.Dir(entry()), 0o755), os.MkdirAll(filepath.Dir(picture()), 0o755),
			os.WriteFile(picture(), drawing, 0o644), os.WriteFile(entry(), []byte(text), 0o644))
	}
	if err == nil {
		leaveOldName()
	}
	return err
}

func copySelf(to string) error {
	data, err := os.ReadFile(self)
	if err != nil {
		return err
	}
	draft := to + ".new"
	if err := firstError(os.MkdirAll(filepath.Dir(to), 0o755), os.WriteFile(draft, data, 0o755)); err != nil {
		return err
	}
	return os.Rename(draft, to)
}

func uninstall(all bool) error {
	if all {
		for i := 0; i < 20 && os.RemoveAll(saves) != nil; i++ { // the browser may still be closing its files
			time.Sleep(500 * time.Millisecond)
		}
		forget("infall")
	}
	if windows {
		return powershell(`$menu = [Environment]::GetFolderPath('Programs')
Remove-Item (Join-Path $menu 'Infall.lnk'), (Join-Path $menu 'Infall settings.lnk'), 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Infall' -ErrorAction SilentlyContinue
foreach ($file in @($env:INFALL_GAME, ($env:INFALL_GAME + '.old'))) { # the second one after an update
  for ($i = 0; $i -lt 20 -and (Test-Path -LiteralPath $file); $i++) {
    Start-Sleep -Milliseconds 500 # Windows keeps a program until it has ended
    Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue
  }
}`, installed()).Start()
	}
	for _, path := range []string{entry(), picture()} {
		os.Remove(path)
	}
	if isGame(installed()) {
		return os.Remove(installed())
	}
	return nil
}

func powershell(script, game string) *exec.Cmd {
	c := exec.Command("powershell", "-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference = 'Stop'\n"+script)
	c.Env = append(os.Environ(), "INFALL_GAME="+game)
	hide(c)
	return c
}
