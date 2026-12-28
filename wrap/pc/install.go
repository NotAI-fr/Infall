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
		return filepath.Join(dataFolder(), "swing-game", "Swing.exe")
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".local", "bin", "swing")
}

// What install puts next to the program, and what 0.54.0 put there.
func entry() string   { return filepath.Join(dataFolder(), "applications", "swing-game.desktop") }
func picture() string { return filepath.Join(dataFolder(), "swing-game", "swing.png") }
func drawn() string   { return filepath.Join(dataFolder(), "swing-game", "swing.svg") } // up to 0.55.0
func earlier() string { return filepath.Join(dataFolder(), "swing-game", "swing") }

// Whether that file is this game, and not another program with the same name.
func isSwing(path string) bool {
	pack, err := zip.OpenReader(path)
	if err != nil {
		return false
	}
	defer pack.Close()
	_, err = pack.Open("game/main.js")
	return err == nil
}

//go:embed swing.png
var drawing []byte

func install() error {
	to := installed()
	if _, err := os.Stat(to); err == nil && !isSwing(to) {
		return errors.New("there is another program at " + to + ", so nothing was changed")
	}
	if to != self {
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
  $link.TargetPath = $env:SWING_GAME; $link.Arguments = $one[1]; $link.Save()
}
Remove-Item (Join-Path $menu 'Swing.lnk'), (Join-Path $menu 'Swing settings.lnk') -ErrorAction SilentlyContinue # its name up to 0.61.1
$list = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Swing'
New-Item $list -Force | Out-Null
Set-ItemProperty $list DisplayName 'Infall'
Set-ItemProperty $list DisplayIcon $env:SWING_GAME
Set-ItemProperty $list UninstallString ('"' + $env:SWING_GAME + '" uninstall')
Set-ItemProperty $list NoModify 1 -Type DWord
Set-ItemProperty $list NoRepair 1 -Type DWord`, to).Run()
	} else {
		os.Remove(earlier())
		os.Remove(drawn())
		text := "[Desktop Entry]\nType=Application\nName=Infall\nExec=\"" + to + "\"\nIcon=" + picture() + "\nCategories=Game;\nStartupWMClass=Swing\nActions=settings;uninstall;\n\n" +
			"[Desktop Action settings]\nName=Settings\nExec=\"" + to + "\" settings\n\n[Desktop Action uninstall]\nName=Uninstall\nExec=\"" + to + "\" uninstall\n"
		err = firstError(os.MkdirAll(filepath.Dir(entry()), 0o755), os.MkdirAll(filepath.Dir(picture()), 0o755),
			os.WriteFile(picture(), drawing, 0o644), os.WriteFile(entry(), []byte(text), 0o644))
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
	}
	if windows {
		return powershell(`$menu = [Environment]::GetFolderPath('Programs')
Remove-Item (Join-Path $menu 'Infall.lnk'), (Join-Path $menu 'Infall settings.lnk'), (Join-Path $menu 'Swing.lnk'), (Join-Path $menu 'Swing settings.lnk'), 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Swing' -ErrorAction SilentlyContinue
foreach ($file in @($env:SWING_GAME, ($env:SWING_GAME + '.old'))) { # the second one after an update
  for ($i = 0; $i -lt 20 -and (Test-Path -LiteralPath $file); $i++) {
    Start-Sleep -Milliseconds 500 # Windows keeps a program until it has ended
    Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue
  }
}`, installed()).Start()
	}
	for _, path := range []string{entry(), picture(), drawn(), earlier()} {
		os.Remove(path)
	}
	if isSwing(installed()) {
		return os.Remove(installed())
	}
	return nil
}

func powershell(script, game string) *exec.Cmd {
	c := exec.Command("powershell", "-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference = 'Stop'\n"+script)
	c.Env = append(os.Environ(), "SWING_GAME="+game)
	hide(c)
	return c
}
