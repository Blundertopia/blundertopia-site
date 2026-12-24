//go:build !windows

package main

import "os"

func runTray(local string) { select {} }

func alert(msg string) {}

func shutdown() { os.Exit(0) }
