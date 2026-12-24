package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"net/http"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// El puerto propio queda fuera de los habituales de desarrollo y del rango que Windows reparte solo (49152 en
// adelante). Si otro programa lo ocupa, se usa el siguiente y la próxima vez se vuelve a probar el primero.
const (
	ownPort = 38641
	spares  = 4
	oldPort = 8765 // hasta el 21/12/2026
)

func candidates() []int {
	explicit := false
	flag.Visit(func(f *flag.Flag) { explicit = explicit || f.Name == "port" })
	if explicit {
		return []int{*port}
	}
	var out []int
	for i := 0; i <= spares; i++ {
		out = append(out, ownPort+i)
	}
	return out
}

func localURL(p int) string { return fmt.Sprintf("http://localhost:%d/", p) }

// isOurs dice si en ese puerto responde Blundertopia con esta misma carpeta de datos.
func isOurs(p int) bool {
	c := &http.Client{Timeout: 800 * time.Millisecond}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/info", p))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	var info struct {
		DataDir string `json:"dataDir"`
	}
	if json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&info) != nil || info.DataDir == "" {
		return false
	}
	return strings.EqualFold(filepath.Clean(info.DataDir), filepath.Clean(dataDir))
}

// taken prueba conectarse: en Windows se puede abrir 127.0.0.1 aunque otro programa ya escuche en todas las redes.
func taken(p int) bool {
	for _, h := range []string{"127.0.0.1", "::1"} {
		if c, err := net.DialTimeout("tcp", net.JoinHostPort(h, fmt.Sprint(p)), 400*time.Millisecond); err == nil {
			c.Close()
			return true
		}
	}
	return false
}

// running devuelve el puerto donde la app ya está abierta, o 0.
func running(ports []int) int {
	found := make([]bool, len(ports))
	var wg sync.WaitGroup
	for i, p := range ports {
		wg.Add(1)
		go func() { defer wg.Done(); found[i] = isOurs(p) }()
	}
	wg.Wait()
	for i, p := range ports {
		if found[i] {
			return p
		}
	}
	return 0
}

// closeOld apaga la versión anterior si quedó abierta: dos servidores no pueden escribir la misma base.
func closeOld() error {
	if !isOurs(oldPort) {
		return nil
	}
	c := &http.Client{Timeout: 3 * time.Second}
	if r, err := c.Post(fmt.Sprintf("http://127.0.0.1:%d/api/quit", oldPort), "text/plain", nil); err == nil {
		r.Body.Close()
	}
	for i := 0; i < 25; i++ {
		time.Sleep(200 * time.Millisecond)
		if !taken(oldPort) {
			return nil
		}
	}
	return errors.New("La versión anterior de Blundertopia sigue abierta. Cerrala desde su ícono en la bandeja y volvé a probar.")
}

// listen abre el primer puerto libre. Si mientras tanto se abrió otra copia de la app, devuelve su puerto en already.
func listen(ports []int) (ln net.Listener, already int, err error) {
	for _, p := range ports {
		if !taken(p) {
			if ln, err = net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p)); err == nil {
				*port = p
				return ln, 0, nil
			}
		}
		// Puede ser otro doble clic que todavía está arrancando.
		for i := 0; i < 4; i++ {
			if isOurs(p) {
				return nil, p, nil
			}
			time.Sleep(250 * time.Millisecond)
		}
	}
	if err == nil {
		err = errors.New("los puertos están ocupados")
	}
	return nil, 0, err
}

// ---------- mudanza de puerto ----------

// El navegador guarda aparte los ajustes de cada puerto. La primera vez se abre un momento el puerto anterior,
// su página entrega lo guardado y la app nueva lo suma a lo suyo sin pisar nada.
var move struct {
	sync.Mutex
	data []byte
	ln   net.Listener
}

const oldPage = `<!DOCTYPE html><html lang="es"><meta charset="utf-8"><title>Blundertopia</title><body style="background:#141b19;color:#f4f1e6;font:18px system-ui;padding:40px">Abriendo Blundertopia…<script>
(async()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!/^(ldb:|hub-|blunder-replay|c20|defend|eg-|tilt|vision-|cj-|rc-|pz-|rep-trainer|warmup|scoresheet|snd:)/.test(k))continue;if(!k.startsWith('ldb:'))o[k]=localStorage.getItem(k);else if(k.endsWith(':dirty')){const b=k.slice(0,-6);o[k]=localStorage.getItem(k);if(localStorage.getItem(b)!==null)o[b]=localStorage.getItem(b)}}
try{await fetch('/mudanza',{method:'POST',body:JSON.stringify(o)})}catch(e){}location.replace('NUEVO'+'mudanza')})()
</script></body></html>`

const newPage = `<!DOCTYPE html><html lang="es"><meta charset="utf-8"><title>Blundertopia</title><body style="background:#141b19;color:#f4f1e6;font:18px system-ui;padding:40px">Abriendo Blundertopia…<script>
(async()=>{try{const r=await fetch('/api/mudanza');if(r.ok){const o=await r.json();let full=false;for(const [k,v] of Object.entries(o))if(localStorage.getItem(k)===null)try{localStorage.setItem(k,v)}catch(e){full=true}
if(!full)await fetch('/api/mudanza',{method:'POST'})}}catch(e){}location.replace('/')})()
</script></body></html>`

// startMove devuelve la dirección que hay que abrir: la del puerto anterior si falta traer los ajustes.
func startMove(local string) string {
	if cfg.Moved || *port != ownPort || taken(oldPort) {
		return local
	}
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", oldPort))
	if err != nil {
		return local
	}
	move.ln = ln
	mux := http.NewServeMux()
	mux.HandleFunc("/mudanza", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			b, err := io.ReadAll(io.LimitReader(r.Body, 32<<20))
			if err != nil || !json.Valid(b) {
				http.Error(w, "datos", 400)
				return
			}
			move.Lock()
			move.data = b
			move.Unlock()
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		io.WriteString(w, strings.Replace(oldPage, "NUEVO", local, 1))
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, local, http.StatusFound) })
	go http.Serve(ln, guard(mux))
	// Si nadie termina la mudanza, el puerto se suelta igual y se vuelve a intentar la próxima vez.
	time.AfterFunc(2*time.Minute, func() { ln.Close() })
	return localURL(oldPort) + "mudanza"
}

func handleMovePage(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	io.WriteString(w, newPage)
}

func handleMove(w http.ResponseWriter, r *http.Request) {
	if !isLoopback(r) {
		http.Error(w, "no", 403)
		return
	}
	move.Lock()
	defer move.Unlock()
	if move.data == nil {
		http.Error(w, "nada", 404)
		return
	}
	if r.Method != http.MethodPost {
		w.Header().Set("Content-Type", "application/json")
		w.Write(move.data)
		return
	}
	move.data = nil
	cfg.Moved = true
	saveConfig()
	if move.ln != nil {
		move.ln.Close()
	}
}

// ---------- celular en la wifi de casa ----------

var wifi struct {
	sync.Mutex
	on bool
}

func wifiOn() bool {
	wifi.Lock()
	defer wifi.Unlock()
	return wifi.on
}

// startWifi escucha también en la red de casa. Queda hasta apagar la app.
func startWifi() bool {
	wifi.Lock()
	defer wifi.Unlock()
	if wifi.on {
		return true
	}
	for _, ip := range lanIPs() {
		ln, err := net.Listen("tcp", fmt.Sprintf("%s:%d", ip, *port))
		if err != nil {
			fmt.Println("  (no pude escuchar en", ip, err, ")")
			continue
		}
		go http.Serve(ln, handler)
		wifi.on = true
	}
	return wifi.on
}

func handleWifi(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost || !isLoopback(r) {
		http.Error(w, "no", 403)
		return
	}
	if !startWifi() {
		http.Error(w, "No encontré una red de casa conectada.", 503)
	}
}
