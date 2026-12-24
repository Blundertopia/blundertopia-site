package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestGuard(t *testing.T) {
	cfg.Key = "abc123"
	h := guard(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) }))
	do := func(url, remote string, c *http.Cookie) *httptest.ResponseRecorder {
		r := httptest.NewRequest("GET", url, nil)
		r.Host = "localhost:8765"
		r.RemoteAddr = remote
		if c != nil {
			r.AddCookie(c)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	if w := do("/", "127.0.0.1:5000", nil); w.Code != 200 {
		t.Fatal("loopback", w.Code)
	}
	if w := do("/", "192.168.1.20:5000", nil); w.Code != 403 {
		t.Fatal("lan no key", w.Code)
	}
	if w := do("/?k=wrong", "192.168.1.20:5000", nil); w.Code != 403 {
		t.Fatal("lan wrong key", w.Code)
	}
	w := do("/tools/x/?k=abc123", "192.168.1.20:5000", nil)
	if w.Code != 302 || w.Header().Get("Location") != "/tools/x/" {
		t.Fatal("lan key", w.Code, w.Header().Get("Location"))
	}
	if w := do("/", "192.168.1.20:5000", &http.Cookie{Name: "cjk", Value: "abc123"}); w.Code != 200 {
		t.Fatal("cookie", w.Code)
	}
}

func TestSameSite(t *testing.T) {
	for _, c := range []struct {
		host, origin string
		ok           bool
	}{
		{"localhost:8765", "", true}, {"127.0.0.1:8765", "", true}, {"192.168.0.10:8765", "http://192.168.0.10:8765", true},
		{"pc.cola.ts.net", "https://pc.cola.ts.net", true}, {"localhost:8765", "http://localhost:8765", true},
		{"localhost:8765", "https://otra.com", false}, {"localhost:8765", "null", false}, {"otra.com:8765", "", false},
	} {
		r := httptest.NewRequest("POST", "http://"+c.host+"/api/quit", nil)
		if c.origin != "" {
			r.Header.Set("Origin", c.origin)
		}
		if sameSite(r) != c.ok {
			t.Fatal(c)
		}
	}
}
