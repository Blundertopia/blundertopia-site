// Blundertopia local server.
// Serves the tools in ./app, keeps their saved progress in ./data, and
// downloads your games from Lichess and Chess.com. By default it only
// listens on this computer (127.0.0.1). Use -lan to let your phone in over
// home wifi (it then asks for an access key), or Tailscale (see LEEME).
package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"

	qrcode "github.com/skip2/go-qrcode"
)

const version = "2.1"

var (
	root    string // folder that holds app/ and data/
	appDir  string
	dataDir string
	port    = flag.Int("port", ownPort, "port")
	lan     = flag.Bool("lan", false, "also listen on the home network (phone over wifi); needs the access key")
	handler http.Handler
	noOpen  = flag.Bool("no-browser", false, "don't open the browser")
	cfg     config
	dbMu    sync.Mutex
	db      map[string]map[string]json.RawMessage // ns -> path -> {"d":...,"t":ms}
	usageMu sync.Mutex
	updMu   sync.Mutex
	updLog  []string
	updBusy bool
)

type config struct {
	Key      string `json:"key"`
	Lichess  string `json:"lichess"`
	Lichess2 string `json:"lichess_old"`
	ChessCom string `json:"chesscom"`
	Moved    bool   `json:"moved,omitempty"` // ya se trajeron los ajustes del puerto anterior
}

func main() {
	flag.Parse()
	exe, _ := os.Executable()
	root = filepath.Dir(exe)
	if _, err := os.Stat(filepath.Join(root, "app")); err != nil {
		wd, _ := os.Getwd()
		root = wd
	}
	appDir = filepath.Join(root, "app")
	dataDir = filepath.Join(root, "data")
	os.MkdirAll(filepath.Join(dataDir, "games"), 0o755)

	ports := candidates()
	// Ya está abierta: alcanza con mostrarla.
	if p := running(ports); p != 0 {
		show(p)
		return
	}
	if err := closeOld(); err != nil {
		alert(err.Error())
		return
	}
	ln, already, err := listen(ports)
	if already != 0 {
		show(already)
		return
	}
	if err != nil {
		msg := fmt.Sprintf("No pude abrir Blundertopia: %v", err)
		fmt.Println(msg)
		alert(msg)
		return
	}
	local := localURL(*port)

	loadConfig()
	loadDB()

	mux := http.NewServeMux()
	mux.HandleFunc("/mudanza", handleMovePage)
	mux.HandleFunc("/api/mudanza", handleMove)
	mux.HandleFunc("/api/wifi", handleWifi)
	mux.HandleFunc("/api/ping", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) })
	mux.HandleFunc("/api/info", handleInfo)
	mux.HandleFunc("/api/db/", handleDB)
	mux.HandleFunc("/api/usage", handleUsage)
	mux.HandleFunc("/api/export", handleExport)
	mux.HandleFunc("/api/import", handleImport)
	mux.HandleFunc("/api/copias", handleCopies)
	mux.HandleFunc("/api/update-archive", handleUpdate)
	mux.HandleFunc("/api/qr", handleQR)
	mux.HandleFunc("/api/fetch", handleFetch)
	mux.HandleFunc("/api/quit", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || !isLoopback(r) {
			http.Error(w, "no", 403)
			return
		}
		w.Write([]byte("bye"))
		go func() { time.Sleep(300 * time.Millisecond); shutdown() }()
	})
	mux.HandleFunc("/", handleStatic)
	handler = guard(mux)
	go func() { log.Fatal(http.Serve(ln, handler)) }()
	fmt.Println("Blundertopia", version, "en", local)
	if *lan && startWifi() {
		for _, ip := range lanIPs() {
			fmt.Printf("  Celular (misma wifi): http://%s:%d/?k=%s\n", ip, *port, cfg.Key)
		}
	}
	if !*noOpen {
		openBrowser(startMove(local))
	}
	// En Windows queda un ícono en la bandeja (abrir, datos, apagar). En otros sistemas, sigue en la consola.
	runTray(local)
}

func show(p int) {
	fmt.Println("Blundertopia ya estaba abierto en", localURL(p))
	if !*noOpen {
		openBrowser(localURL(p))
	}
}

// ---------- access ----------

func isLoopback(r *http.Request) bool {
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

// Requests from this computer (including Tailscale Serve, which proxies from
// localhost) pass. Anything from the network needs the access key, given once
// as ?k= and then kept in a cookie.
func guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if !sameSite(r) {
			http.Error(w, "origen no permitido", 403)
			return
		}
		if isLoopback(r) {
			next.ServeHTTP(w, r)
			return
		}
		if k := r.URL.Query().Get("k"); k != "" && k == cfg.Key {
			http.SetCookie(w, &http.Cookie{Name: "cjk", Value: cfg.Key, Path: "/", MaxAge: 400 * 24 * 3600, HttpOnly: true, SameSite: http.SameSiteLaxMode})
			q := r.URL.Query()
			q.Del("k")
			r.URL.RawQuery = q.Encode()
			http.Redirect(w, r, r.URL.String(), http.StatusFound)
			return
		}
		if c, err := r.Cookie("cjk"); err == nil && c.Value == cfg.Key {
			next.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(403)
		w.Write([]byte(`<meta name="viewport" content="width=device-width"><body style="font:18px system-ui;padding:24px">Falta la clave de acceso. Abrí la página <b>Datos → Celular</b> en la computadora y escaneá el código QR.</body>`))
	})
}

// sameSite corta los pedidos que otra página web intente hacer contra este servidor.
func sameSite(r *http.Request) bool {
	if o := r.Header.Get("Origin"); o != "" {
		u, err := url.Parse(o)
		if err != nil || u.Host != r.Host {
			return false
		}
	}
	host := r.Host
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	// Nombres propios: esta compu, una IP de la red de casa o Tailscale.
	return host == "localhost" || net.ParseIP(strings.Trim(host, "[]")) != nil || strings.HasSuffix(host, ".ts.net")
}

func lanIPs() []string {
	var out []string
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			if n, ok := a.(*net.IPNet); ok {
				ip := n.IP.To4()
				if ip != nil && ip.IsPrivate() {
					out = append(out, ip.String())
				}
			}
		}
	}
	return out
}

// ---------- config ----------

func loadConfig() {
	p := filepath.Join(dataDir, "config.json")
	b, err := os.ReadFile(p)
	if err == nil {
		json.Unmarshal(b, &cfg)
	}
	if cfg.Key == "" {
		x := make([]byte, 6)
		rand.Read(x)
		cfg.Key = hex.EncodeToString(x)
	}
	saveConfig()
}

func saveConfig() {
	b, _ := json.MarshalIndent(cfg, "", "  ")
	writeAtomic(filepath.Join(dataDir, "config.json"), b)
}

func writeAtomic(p string, b []byte) error {
	tmp := p + ".tmp"
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return err
	}
	// OneDrive or antivirus can hold the file for a moment on Windows: retry.
	var err error
	for i := 0; i < 20; i++ {
		if err = os.Rename(tmp, p); err == nil {
			return nil
		}
		time.Sleep(150 * time.Millisecond)
	}
	return err
}

// ---------- static ----------

var mimes = map[string]string{
	".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8", ".json": "application/json", ".wasm": "application/wasm", ".png": "image/png",
	".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
	".md": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8", ".pgn": "text/plain; charset=utf-8",
	".webmanifest": "application/manifest+json",
}

// El idioma que eligió la persona o, si no eligió, el primero de su navegador: español o, para cualquier otro, inglés.
func idioma(r *http.Request) string {
	if c, err := r.Cookie("cj-idioma"); err == nil && (c.Value == "es" || c.Value == "en") {
		return c.Value
	}
	if a := strings.ToLower(strings.TrimSpace(r.Header.Get("Accept-Language"))); a != "" && !strings.HasPrefix(a, "es") {
		return "en"
	}
	return "es"
}

func handleStatic(w http.ResponseWriter, r *http.Request) {
	p := path.Clean("/" + r.URL.Path)
	en := idioma(r) == "en"
	f := filepath.Join(appDir, filepath.FromSlash(p))
	st, err := os.Stat(f)
	if err == nil && st.IsDir() {
		if !strings.HasSuffix(r.URL.Path, "/") {
			http.Redirect(w, r, r.URL.Path+"/", http.StatusMovedPermanently)
			return
		}
		f = filepath.Join(f, "index.html")
		st, err = os.Stat(f)
	}
	if err != nil {
		// Big shared files (engine, Maia, chess.js) live once in app/shared.
		parts := strings.Split(strings.TrimPrefix(p, "/"), "/")
		for i := 0; i < len(parts) && parts[0] != "shared"; i++ {
			alt := filepath.Join(appDir, "shared", filepath.FromSlash(strings.Join(parts[i:], "/")))
			if s2, e2 := os.Stat(alt); e2 == nil && !s2.IsDir() {
				f, st, err = alt, s2, nil
				break
			}
		}
	}
	if err != nil {
		http.NotFound(w, r)
		return
	}
	// app-en tiene solo los archivos que cambian en inglés (dev/idiomas/armar.cjs).
	if en {
		if rel, e := filepath.Rel(appDir, f); e == nil {
			alt := filepath.Join(appDir+"-en", rel)
			if s2, e2 := os.Stat(alt); e2 == nil && !s2.IsDir() {
				f, st = alt, s2
			}
		}
	}
	// La misma dirección da una versión u otra: la etiqueta evita que el navegador se quede con la del otro idioma.
	w.Header().Set("Vary", "Cookie, Accept-Language")
	w.Header().Set("ETag", fmt.Sprintf(`"%t-%x-%x"`, en, st.ModTime().UnixNano(), st.Size()))
	if m, ok := mimes[strings.ToLower(filepath.Ext(f))]; ok {
		w.Header().Set("Content-Type", m)
	}
	// El navegador pregunta siempre si cambió (304 si no): al actualizar la app no quedan archivos viejos.
	w.Header().Set("Cache-Control", "no-cache")
	fh, err := os.Open(f)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer fh.Close()
	http.ServeContent(w, r, st.Name(), st.ModTime(), fh)
}

// ---------- db ----------

func dbFile() string { return filepath.Join(dataDir, "db.json") }

func loadDB() {
	s, err := openStore()
	if err != nil {
		msg := "No pude leer tu progreso (" + dbFile() + "): " + err.Error() + "\nNo se cambió nada. Cerrá el programa que lo esté usando y volvé a abrir Blundertopia."
		fmt.Println(msg)
		alert(msg)
		os.Exit(1)
	}
	db = s
}

func saveDB() error {
	b, err := json.Marshal(db)
	if err != nil {
		return err
	}
	dailyCopy(time.Now())
	return writeAtomic(dbFile(), b)
}

var nsOK = func(s string) bool {
	if s == "" || len(s) > 60 {
		return false
	}
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || c == '_') {
			return false
		}
	}
	return true
}

// GET /api/db/<ns> -> {path: {"d":..,"t":..}}
// PUT /api/db/<ns>?p=<path> body {"d":..,"t":..}  (kept only if newer)
// DELETE /api/db/<ns>?p=<path>
func handleDB(w http.ResponseWriter, r *http.Request) {
	ns := strings.TrimPrefix(r.URL.Path, "/api/db/")
	if !nsOK(ns) {
		http.Error(w, "bad ns", 400)
		return
	}
	dbMu.Lock()
	defer dbMu.Unlock()
	switch r.Method {
	case http.MethodGet:
		w.Header().Set("Content-Type", "application/json")
		m := db[ns]
		if m == nil {
			m = map[string]json.RawMessage{}
		}
		json.NewEncoder(w).Encode(m)
	case http.MethodPut:
		p := r.URL.Query().Get("p")
		if p == "" || len(p) > 300 {
			http.Error(w, "bad path", 400)
			return
		}
		body, err := io.ReadAll(io.LimitReader(r.Body, 8<<20))
		if err != nil {
			http.Error(w, "read", 400)
			return
		}
		var in struct {
			T int64 `json:"t"`
		}
		if json.Unmarshal(body, &in) != nil {
			http.Error(w, "json", 400)
			return
		}
		if db[ns] == nil {
			db[ns] = map[string]json.RawMessage{}
		}
		if old, ok := db[ns][p]; ok {
			var o struct {
				T int64 `json:"t"`
			}
			json.Unmarshal(old, &o)
			if o.T > in.T {
				w.Write([]byte(`{"kept":"newer"}`))
				return
			}
		}
		db[ns][p] = json.RawMessage(body)
		if err := saveDB(); err != nil {
			http.Error(w, "save: "+err.Error(), 500)
			return
		}
		w.Write([]byte(`{"ok":true}`))
	case http.MethodDelete:
		delete(db[ns], r.URL.Query().Get("p"))
		saveDB()
		w.Write([]byte(`{"ok":true}`))
	default:
		http.Error(w, "method", 405)
	}
}

// ---------- usage ----------

func handleUsage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method", 405)
		return
	}
	body, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	var evs []map[string]any
	if json.Unmarshal(body, &evs) != nil {
		http.Error(w, "json", 400)
		return
	}
	usageMu.Lock()
	defer usageMu.Unlock()
	f, err := os.OpenFile(filepath.Join(dataDir, "usage.jsonl"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	defer f.Close()
	for _, e := range evs {
		b, _ := json.Marshal(e)
		f.Write(append(b, '\n'))
	}
	w.Write([]byte(`{"ok":true}`))
}

func readUsage() []json.RawMessage {
	usageMu.Lock()
	defer usageMu.Unlock()
	b, _ := os.ReadFile(filepath.Join(dataDir, "usage.jsonl"))
	var out []json.RawMessage
	for _, l := range bytes.Split(b, []byte("\n")) {
		if len(bytes.TrimSpace(l)) > 0 && json.Valid(l) {
			out = append(out, json.RawMessage(append([]byte(nil), l...)))
		}
	}
	return out
}

// ---------- export / import ----------

func handleExport(w http.ResponseWriter, r *http.Request) {
	dbMu.Lock()
	dbb, _ := json.Marshal(db)
	dbMu.Unlock()
	out := map[string]any{
		"format":   "chess-journey-local-export",
		"version":  1,
		"exported": time.Now().Format(time.RFC3339),
		"db":       json.RawMessage(dbb),
		"usage":    readUsage(),
	}
	w.Header().Set("Content-Type", "application/json")
	if r.URL.Query().Get("download") != "" {
		w.Header().Set("Content-Disposition", `attachment; filename="chess-journey-datos-`+time.Now().Format("2006-01-02")+`.json"`)
	}
	enc := json.NewEncoder(w)
	enc.SetIndent("", " ")
	enc.Encode(out)
}

// POST /api/import body: an export file. Docs merge by newest "t".
func handleImport(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method", 405)
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, 200<<20))
	if err != nil {
		http.Error(w, "read", 400)
		return
	}
	var in struct {
		DB    map[string]map[string]json.RawMessage `json:"db"`
		Usage []json.RawMessage                     `json:"usage"`
	}
	if err := json.Unmarshal(body, &in); err != nil || in.DB == nil {
		http.Error(w, "Ese archivo no es una exportación de Blundertopia.", 400)
		return
	}
	dbMu.Lock()
	os.WriteFile(dbFile()+".antes-de-importar", mustJSON(db), 0o644)
	n := 0
	for ns, docs := range in.DB {
		if !nsOK(ns) {
			continue
		}
		if db[ns] == nil {
			db[ns] = map[string]json.RawMessage{}
		}
		for p, d := range docs {
			var a, b struct {
				T int64 `json:"t"`
			}
			json.Unmarshal(d, &a)
			if old, ok := db[ns][p]; ok {
				json.Unmarshal(old, &b)
				if b.T >= a.T {
					continue
				}
			}
			db[ns][p] = d
			n++
		}
	}
	saveDB()
	dbMu.Unlock()
	// usage: append lines we don't have yet
	have := map[string]bool{}
	canon := func(b []byte) string {
		var m map[string]any
		if json.Unmarshal(b, &m) != nil {
			return string(b)
		}
		c, _ := json.Marshal(m) // map keys come out sorted
		return string(c)
	}
	for _, u := range readUsage() {
		have[canon(u)] = true
	}
	var add []map[string]any
	for _, u := range in.Usage {
		if k := canon(u); !have[k] {
			have[k] = true
			var m map[string]any
			if json.Unmarshal(u, &m) == nil {
				add = append(add, m)
			}
		}
	}
	if len(add) > 0 {
		usageMu.Lock()
		f, _ := os.OpenFile(filepath.Join(dataDir, "usage.jsonl"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
		for _, m := range add {
			b, _ := json.Marshal(m)
			f.Write(append(b, '\n'))
		}
		f.Close()
		usageMu.Unlock()
	}
	json.NewEncoder(w).Encode(map[string]int{"docs": n, "usage": len(add)})
}

func mustJSON(v any) []byte { b, _ := json.Marshal(v); return b }

// ---------- info / qr ----------

func handleInfo(w http.ResponseWriter, r *http.Request) {
	info := map[string]any{"version": version, "lan": wifiOn(), "port": *port, "accounts": cfg}
	if isLoopback(r) {
		var urls []string
		if wifiOn() {
			for _, ip := range lanIPs() {
				urls = append(urls, fmt.Sprintf("http://%s:%d/?k=%s", ip, *port, cfg.Key))
			}
		}
		info["lanUrls"] = urls
		info["dataDir"] = dataDir
		files := map[string]any{}
		ents, _ := os.ReadDir(filepath.Join(dataDir, "games"))
		for _, e := range ents {
			if fi, err := e.Info(); err == nil {
				files[e.Name()] = map[string]any{"bytes": fi.Size(), "updated": fi.ModTime().Format(time.RFC3339)}
			}
		}
		info["archive"] = files
	} else {
		info["accounts"] = nil
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(info)
}

func handleQR(w http.ResponseWriter, r *http.Request) {
	if !isLoopback(r) {
		http.Error(w, "no", 403)
		return
	}
	t := r.URL.Query().Get("text")
	if t == "" || len(t) > 500 {
		http.Error(w, "text", 400)
		return
	}
	png, err := qrcode.Encode(t, qrcode.Medium, 320)
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	w.Header().Set("Content-Type", "image/png")
	w.Write(png)
}

// ---------- update game archive ----------

var client = &http.Client{Timeout: 5 * time.Minute}

const ua = "chess-journey-local/1.0"

func get(u, accept string) ([]byte, error) {
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("User-Agent", ua)
	if accept != "" {
		req.Header.Set("Accept", accept)
	}
	for try := 0; try < 3; try++ {
		resp, err := client.Do(req)
		if err != nil {
			if try == 2 {
				return nil, err
			}
			time.Sleep(2 * time.Second)
			continue
		}
		b, err := io.ReadAll(resp.Body)
		resp.Body.Close()
		if resp.StatusCode == 429 {
			time.Sleep(60 * time.Second)
			continue
		}
		if resp.StatusCode != 200 {
			return nil, fmt.Errorf("%s respondió %d", u, resp.StatusCode)
		}
		return b, err
	}
	return nil, errors.New("demasiados intentos")
}

func say(f string, a ...any) {
	updMu.Lock()
	updLog = append(updLog, fmt.Sprintf(f, a...))
	updMu.Unlock()
}

// POST starts it; GET returns progress.
func handleUpdate(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	updMu.Lock()
	defer updMu.Unlock()
	if r.Method == http.MethodPost && !updBusy {
		updBusy = true
		updLog = nil
		go runUpdate()
	}
	json.NewEncoder(w).Encode(map[string]any{"busy": updBusy, "log": updLog})
}

func splitPGN(s string) []string {
	s = strings.ReplaceAll(s, "\r\n", "\n")
	var out []string
	cur := []string{}
	inMoves := false
	for _, l := range strings.Split(s, "\n") {
		if strings.HasPrefix(l, "[Event ") && inMoves {
			out = append(out, strings.TrimSpace(strings.Join(cur, "\n")))
			cur = nil
			inMoves = false
		}
		if l != "" && !strings.HasPrefix(l, "[") {
			inMoves = true
		}
		cur = append(cur, l)
	}
	if t := strings.TrimSpace(strings.Join(cur, "\n")); t != "" {
		out = append(out, t)
	}
	return out
}

func writePGN(name string, games []string) {
	writeAtomic(filepath.Join(dataDir, "games", name), []byte(strings.Join(games, "\n\n\n")+"\n"))
}

func runUpdate() {
	defer func() {
		updMu.Lock()
		updBusy = false
		updMu.Unlock()
	}()
	q := "?evals=true&opening=true&accuracy=true&clocks=true"
	for _, acc := range []struct{ user, file string }{{cfg.Lichess, "lichess_focus.pgn"}, {cfg.Lichess2, "lichess_all.pgn"}} {
		if acc.user == "" {
			continue
		}
		say("Lichess %s: descargando…", acc.user)
		b, err := get("https://lichess.org/api/games/user/"+url.PathEscape(acc.user)+q, "application/x-chess-pgn")
		if err != nil {
			say("Lichess %s: error: %v", acc.user, err)
			continue
		}
		g := splitPGN(string(b))
		writePGN(acc.file, g)
		say("Lichess %s: %d partidas guardadas en data/games/%s", acc.user, len(g), acc.file)
	}
	if cfg.ChessCom == "" {
		say("Listo.")
		return
	}
	say("Chess.com %s: buscando meses…", cfg.ChessCom)
	b, err := get("https://api.chess.com/pub/player/"+url.PathEscape(strings.ToLower(cfg.ChessCom))+"/games/archives", "")
	if err != nil {
		say("Chess.com: error: %v", err)
	} else {
		var a struct{ Archives []string }
		json.Unmarshal(b, &a)
		sort.Strings(a.Archives)
		var all []string
		for i, u := range a.Archives {
			if i%6 == 0 {
				say("Chess.com: mes %d de %d…", i+1, len(a.Archives))
			}
			mb, err := get(u, "")
			if err != nil {
				say("Chess.com: %v", err)
				continue
			}
			var m struct {
				Games []struct {
					PGN string `json:"pgn"`
				}
			}
			json.Unmarshal(mb, &m)
			for _, g := range m.Games {
				if strings.TrimSpace(g.PGN) != "" {
					all = append(all, strings.TrimSpace(strings.ReplaceAll(g.PGN, "\r\n", "\n")))
				}
			}
			time.Sleep(300 * time.Millisecond)
		}
		writePGN("chesscom_all.pgn", all)
		say("Chess.com: %d partidas guardadas en data/games/chesscom_all.pgn", len(all))
	}
	say("Listo.")
}

// GET /api/fetch?url=...  Lichess / Chess.com API calls made by the tools, sent from here
// with a proper User-Agent (Lichess refuses some browser and headless agents).
func handleFetch(w http.ResponseWriter, r *http.Request) {
	u, err := url.Parse(r.URL.Query().Get("url"))
	if err != nil || u.Scheme != "https" || !(u.Host == "lichess.org" && strings.HasPrefix(u.Path, "/api/") || u.Host == "api.chess.com" && strings.HasPrefix(u.Path, "/pub/")) {
		http.Error(w, "only Lichess and Chess.com API addresses", 400)
		return
	}
	req, _ := http.NewRequestWithContext(r.Context(), "GET", u.String(), nil)
	req.Header.Set("User-Agent", ua)
	if a := r.URL.Query().Get("accept"); a != "" {
		req.Header.Set("Accept", a)
	}
	resp, err := client.Do(req)
	if err != nil {
		http.Error(w, err.Error(), 502)
		return
	}
	defer resp.Body.Close()
	if ct := resp.Header.Get("Content-Type"); ct != "" {
		w.Header().Set("Content-Type", ct)
	}
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, resp.Body)
}

// ---------- browser ----------

func openBrowser(u string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", u)
	case "darwin":
		cmd = exec.Command("open", u)
	default:
		cmd = exec.Command("xdg-open", u)
	}
	cmd.Start()
}
