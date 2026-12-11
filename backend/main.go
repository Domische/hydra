// Single-user loopback persistence for the Hydra client.
package main

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

type workspace struct {
	path string
	mu   sync.Mutex
}

func valid(data []byte) bool {
	var records map[string]json.RawMessage
	if json.Unmarshal(data, &records) != nil || records == nil {
		return false
	}
	for key, value := range records {
		array := key == "myBoards" || key == "myProjects" || key == "hydra-widgets" || strings.HasPrefix(key, "hydra-pending-shapes:")
		object := strings.HasPrefix(key, "hydra-widget:") || strings.HasPrefix(key, "hydra-board-document:")
		if !(array && value[0] == '[' || object && value[0] == '{') {
			return false
		}
	}
	return true
}

func (s *workspace) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	w.Header().Set("Cache-Control", "no-store")
	data, err := os.ReadFile(s.path)
	if errors.Is(err, os.ErrNotExist) {
		data = []byte("{}")
	} else if err != nil || !valid(data) {
		http.Error(w, "Cannot read workspace", 500)
		return
	}
	tag := fmt.Sprintf("\"%x\"", sha256.Sum256(data))
	switch r.Method {
	case "GET":
		w.Header().Set("ETag", tag)
		w.Header().Set("Content-Type", "application/json")
		w.Write(data)
	case "PUT":
		if r.Header.Get("If-Match") != tag {
			http.Error(w, "Workspace changed", 412)
			return
		}
		next, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 32<<20))
		if err != nil {
			http.Error(w, "Invalid or oversized body", 413)
			return
		}
		if !valid(next) {
			http.Error(w, "Invalid workspace", 400)
			return
		}
		if err = replaceFile(s.path, next); err != nil {
			http.Error(w, "Cannot save workspace", 500)
			return
		}
		w.Header().Set("ETag", fmt.Sprintf("\"%x\"", sha256.Sum256(next)))
		w.WriteHeader(204)
	default:
		w.Header().Set("Allow", "GET, PUT")
		http.Error(w, "Method not allowed", 405)
	}
}

func replaceFile(path string, data []byte) error {
	f, err := os.CreateTemp(filepath.Dir(path), ".hydra-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), path)
}

func main() {
	file := flag.String("data", "workspace.json", "Workspace file")
	flag.Parse()
	http.Handle("/api/workspace", &workspace{path: *file})
	log.Println("Hydra API: http://127.0.0.1:8080/api/workspace")
	log.Fatal(http.ListenAndServe("127.0.0.1:8080", nil))
}
