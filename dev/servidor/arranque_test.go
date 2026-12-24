package main

import (
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func occupy(t *testing.T) (net.Listener, int) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	return ln, ln.Addr().(*net.TCPAddr).Port
}

// Con el primer puerto ocupado por otro programa, abre el siguiente libre.
func TestListenSkipsForeign(t *testing.T) {
	dataDir = t.TempDir()
	other, p := occupy(t)
	go http.Serve(other, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, `{"dataDir":"/otra/carpeta"}`) }))
	spare, q := occupy(t)
	spare.Close()
	ln, already, err := listen([]int{p, q})
	if err != nil || already != 0 {
		t.Fatal(already, err)
	}
	defer ln.Close()
	if *port != q {
		t.Fatalf("puerto %d, esperaba %d", *port, q)
	}
}

// Un segundo doble clic encuentra la app abierta y no levanta otro servidor.
func TestListenFindsOurs(t *testing.T) {
	dataDir = t.TempDir()
	ln, p := occupy(t)
	go http.Serve(ln, http.HandlerFunc(handleInfo))
	if running([]int{p}) != p {
		t.Fatal("no reconoció la app")
	}
	if l, already, _ := listen([]int{p}); l != nil || already != p {
		t.Fatal(already)
	}
}

func TestMove(t *testing.T) {
	dataDir = t.TempDir()
	cfg = config{Key: "k"}
	defer func() { cfg, move.data = config{}, nil }()
	call := func(method string) int {
		r := httptest.NewRequest(method, "/api/mudanza", nil)
		r.RemoteAddr = "127.0.0.1:1"
		w := httptest.NewRecorder()
		handleMove(w, r)
		return w.Code
	}
	if call("POST") != 404 || cfg.Moved {
		t.Fatal("sin datos no hay mudanza")
	}
	move.data = []byte(`{"c20":"{}"}`)
	if call("GET") != 200 || call("POST") != 200 || !cfg.Moved {
		t.Fatal("no terminó")
	}
	b, _ := os.ReadFile(dataDir + "/config.json")
	if !strings.Contains(string(b), `"moved": true`) {
		t.Fatal(string(b))
	}
}
