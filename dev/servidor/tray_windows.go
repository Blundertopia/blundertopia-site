//go:build windows

package main

import (
	_ "embed"
	"os"
	"syscall"
	"unsafe"

	"fyne.io/systray"
)

//go:embed icono.ico
var trayIcon []byte

// runTray deja Blundertopia en la bandeja de Windows. Se compila con -H windowsgui: no hay ventana de cmd.
func runTray(local string) {
	systray.Run(func() {
		systray.SetIcon(trayIcon)
		systray.SetTitle("Blundertopia")
		systray.SetTooltip("Blundertopia")
		open := systray.AddMenuItem("Abrir Blundertopia", "Abrir en el navegador")
		datos := systray.AddMenuItem("Datos, copias y celular", "Abrir la página de datos")
		systray.AddSeparator()
		quit := systray.AddMenuItem("Apagar", "Cerrar el servidor local")
		systray.SetOnTapped(func() { openBrowser(local) })
		go func() {
			for {
				select {
				case <-open.ClickedCh:
					openBrowser(local)
				case <-datos.ClickedCh:
					openBrowser(local + "profile/")
				case <-quit.ClickedCh:
					shutdown()
				}
			}
		}()
	}, func() { os.Exit(0) })
}

// alert muestra un aviso de Windows, porque sin consola no se vería el texto.
func alert(msg string) {
	user32 := syscall.NewLazyDLL("user32.dll")
	box := user32.NewProc("MessageBoxW")
	t, _ := syscall.UTF16PtrFromString(msg)
	c, _ := syscall.UTF16PtrFromString("Blundertopia")
	box.Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x30)
}

// shutdown quita el ícono de la bandeja antes de salir.
func shutdown() { systray.Quit() }
