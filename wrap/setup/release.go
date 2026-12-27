package main

import (
	"crypto/x509"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"regexp"
)

const repo = "NotAI-fr/Swing"

// GitHub makes a draft release with the folder and the Windows and Linux games.
// Only the Android app is missing, because the key to sign it never leaves this
// computer. This makes it, adds it and publishes the release.
func release() error {
	log, err := os.ReadFile("CHANGELOG.md")
	if err != nil {
		return err
	}
	found := regexp.MustCompile(`(?m)^## (\d+\.\d+\.\d+) `).FindSubmatch(log)
	if found == nil {
		return errors.New("CHANGELOG.md names no version")
	}
	version := string(found[1])
	app, k, err := makeApp("Swing-" + version + ".apk")
	if err != nil {
		return err
	}
	fmt.Printf("\nThis is all that would be uploaded:\n  %s\nto version %s at https://github.com/%s/releases, which is then published there.\n", app, version, repo)
	if own, err := x509.ParseCertificate(k.chain[0]); err == nil {
		fmt.Println("Whoever has the app can read the name in your key:", own.Subject)
	}
	gh, _ := exec.LookPath("gh")
	if gh == "" || exec.Command(gh, "release", "view", "v"+version, "--repo", repo).Run() != nil {
		fmt.Printf("\nThis computer is not signed in to GitHub with gh, or that release is not there. To do it by hand:\n"+
			"  1. Open https://github.com/%s/releases and choose Edit at version %s.\n"+
			"  2. Drag the file above into the box for files.\n  3. Choose Publish release.\n", repo, version)
		return nil
	}
	if !yes("Upload and publish it?") {
		return nil
	}
	for _, args := range [][]string{{"upload", "v" + version, app, "--clobber"}, {"edit", "v" + version, "--draft=false"}} {
		if said, err := exec.Command(gh, append([]string{"release", args[0], args[1], "--repo", repo}, args[2:]...)...).CombinedOutput(); err != nil {
			return fmt.Errorf("GitHub said: %s", said)
		}
	}
	fmt.Println("Done. The release is published.")
	return nil
}
