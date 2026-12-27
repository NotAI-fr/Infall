package main

import (
	"os/exec"
	"syscall"
)

// No black window flashes up.
func hide(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true} }
