package main

// Copias automáticas de data/db.json: una por día en data/copias, se guardan las últimas 14.
// La del día se hace antes del primer cambio, así siempre hay una versión anterior a lo de hoy.

import (
	"encoding/json"
	"errors"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"time"
)

const keepCopies = 14

var copyName = regexp.MustCompile(`^(db-\d{4}-\d{2}-\d{2}|antes-de-restaurar-\d{8}-\d{6})\.json$`)

type store = map[string]map[string]json.RawMessage

func copiesDir() string { return filepath.Join(dataDir, "copias") }

func countDocs(s store) int {
	n := 0
	for _, m := range s {
		n += len(m)
	}
	return n
}

func readStore(p string) (store, error) {
	b, err := os.ReadFile(p)
	if err != nil {
		return nil, err
	}
	s := store{}
	if err := json.Unmarshal(b, &s); err != nil {
		return nil, err
	}
	if s == nil {
		return nil, errors.New("vacío")
	}
	return s, nil
}

type copyInfo struct {
	Name string `json:"name"`
	At   string `json:"at"`
	Docs int    `json:"docs"`
}

// listCopies devuelve las copias que se pueden leer, la más nueva primero.
func listCopies() []copyInfo {
	out := []copyInfo{}
	ents, _ := os.ReadDir(copiesDir())
	for _, e := range ents {
		if !copyName.MatchString(e.Name()) {
			continue
		}
		st, err := e.Info()
		if err != nil {
			continue
		}
		s, err := readStore(filepath.Join(copiesDir(), e.Name()))
		if err != nil {
			continue
		}
		out = append(out, copyInfo{e.Name(), st.ModTime().Format(time.RFC3339), countDocs(s)})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].At > out[j].At })
	return out
}

// dailyCopy guarda el archivo tal como está en disco, si hoy todavía no se copió. Se llama con dbMu tomado.
func dailyCopy(now time.Time) {
	p := filepath.Join(copiesDir(), "db-"+now.Format("2006-01-02")+".json")
	if _, err := os.Stat(p); err == nil {
		return
	}
	s, err := readStore(dbFile())
	if err != nil || countDocs(s) == 0 {
		return
	}
	b, err := json.Marshal(s)
	if err != nil || os.MkdirAll(copiesDir(), 0o755) != nil || writeAtomic(p, b) != nil {
		return
	}
	old, _ := filepath.Glob(filepath.Join(copiesDir(), "db-????-??-??.json"))
	sort.Strings(old)
	for len(old) > keepCopies {
		os.Remove(old[0])
		old = old[1:]
	}
}

// openStore lee la base. Un archivo tomado por OneDrive o el antivirus se reintenta; nunca se sigue con
// una base vacía si había datos, porque el primer guardado los pisaría.
func openStore() (store, error) {
	var b []byte
	var err error
	for i := 0; i < 20; i++ {
		b, err = os.ReadFile(dbFile())
		if err == nil || errors.Is(err, fs.ErrNotExist) {
			break
		}
		time.Sleep(150 * time.Millisecond)
	}
	if errors.Is(err, fs.ErrNotExist) {
		return store{}, nil
	}
	if err != nil {
		return nil, err
	}
	s := store{}
	if err := json.Unmarshal(b, &s); err == nil && s != nil {
		return s, nil
	}
	if err := os.WriteFile(dbFile()+".broken-"+time.Now().Format("20060102-150405"), b, 0o644); err != nil {
		return nil, err
	}
	for _, c := range listCopies() {
		if s, err := readStore(filepath.Join(copiesDir(), c.Name)); err == nil {
			return s, nil
		}
	}
	return store{}, nil
}

// GET /api/copias -> lista. POST /api/copias?name=<archivo> -> vuelve a esa copia (antes guarda lo actual).
func handleCopies(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	dbMu.Lock()
	defer dbMu.Unlock()
	switch r.Method {
	case http.MethodGet:
		json.NewEncoder(w).Encode(listCopies())
	case http.MethodPost:
		name := r.URL.Query().Get("name")
		if !copyName.MatchString(name) {
			http.Error(w, "nombre", 400)
			return
		}
		s, err := readStore(filepath.Join(copiesDir(), name))
		if err != nil {
			http.Error(w, "no se pudo leer la copia", 404)
			return
		}
		now, _ := json.Marshal(db)
		if err := writeAtomic(filepath.Join(copiesDir(), "antes-de-restaurar-"+time.Now().Format("20060102-150405")+".json"), now); err != nil {
			http.Error(w, "no se pudo guardar lo actual: "+err.Error(), 500)
			return
		}
		prev := db
		db = s
		if err := saveDB(); err != nil {
			db = prev
			http.Error(w, err.Error(), 500)
			return
		}
		json.NewEncoder(w).Encode(map[string]int{"docs": countDocs(db)})
	default:
		http.Error(w, "method", 405)
	}
}
