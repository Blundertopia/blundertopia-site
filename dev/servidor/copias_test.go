package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func put(t *testing.T, ns, p, v string) {
	t.Helper()
	if db[ns] == nil {
		db[ns] = map[string]json.RawMessage{}
	}
	db[ns][p] = json.RawMessage(v)
	if err := saveDB(); err != nil {
		t.Fatal(err)
	}
}

func TestCopies(t *testing.T) {
	dataDir = t.TempDir()
	loadDB()
	put(t, "a", "x", `{"d":1,"t":1}`)
	put(t, "a", "y", `{"d":2,"t":2}`)
	day := time.Now()
	if l := listCopies(); len(l) != 1 || l[0].Docs != 1 {
		t.Fatalf("la copia del día es anterior al último guardado: %+v", l)
	}
	for i := 1; i <= 20; i++ {
		dailyCopy(day.AddDate(0, 0, i))
	}
	l := listCopies()
	if len(l) != keepCopies || l[0].Docs != 2 {
		t.Fatalf("copias: %d %+v", len(l), l[0])
	}
	// Restaurar vuelve atrás y deja a salvo lo actual.
	put(t, "a", "z", `{"d":3,"t":3}`)
	name := "db-" + day.AddDate(0, 0, 20).Format("2006-01-02") + ".json"
	w := httptest.NewRecorder()
	handleCopies(w, httptest.NewRequest("POST", "/api/copias?name="+name, nil))
	if w.Code != 200 || len(db["a"]) != 2 {
		t.Fatal(w.Code, w.Body.String(), db)
	}
	saved, _ := filepath.Glob(filepath.Join(copiesDir(), "antes-de-restaurar-*.json"))
	if len(saved) != 1 {
		t.Fatal("falta la copia previa")
	}
	w = httptest.NewRecorder()
	handleCopies(w, httptest.NewRequest("POST", "/api/copias?name=..%2Fconfig.json", nil))
	if w.Code != 400 {
		t.Fatal("nombre inválido", w.Code)
	}
}

func TestBrokenDBUsesCopy(t *testing.T) {
	dataDir = t.TempDir()
	loadDB()
	put(t, "a", "x", `{"d":1,"t":1}`)
	put(t, "a", "x", `{"d":2,"t":2}`)
	os.WriteFile(dbFile(), []byte(`{"a":{"x":`), 0o644)
	loadDB()
	if string(db["a"]["x"]) != `{"d":1,"t":1}` {
		t.Fatal("no usó la copia", db)
	}
	broken, _ := filepath.Glob(dbFile() + ".broken-*")
	if len(broken) != 1 {
		t.Fatal("no guardó el archivo dañado")
	}
}

func TestUnreadableDBIsNotEmpty(t *testing.T) {
	dataDir = t.TempDir()
	os.Mkdir(dbFile(), 0o755) // un directorio en su lugar: existe, pero no se puede leer
	if s, err := openStore(); err == nil {
		t.Fatal("debería fallar, devolvió", s)
	}
}
