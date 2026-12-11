package main

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWorkspace(t *testing.T) {
	p := filepath.Join(t.TempDir(), "workspace.json")
	request := func(method, body, tag string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "/api/workspace", strings.NewReader(body))
		r.Header.Set("If-Match", tag)
		w := httptest.NewRecorder()
		s := workspace{path: p}
		s.ServeHTTP(w, r)
		return w
	}
	fresh := request("GET", "", "")
	tag := fresh.Header().Get("ETag")
	if fresh.Code != 200 || fresh.Body.String() != "{}" || tag == "" {
		t.Fatal(fresh)
	}
	for _, bad := range []string{"null", "[]", "{", "{\"myBoards\":{}}", "{\"unknown\":[]}"} {
		if request("PUT", bad, tag).Code != 400 {
			t.Fatal(bad)
		}
	}
	const body = `{"myBoards":[{"id":"A"}],"hydra-board-document:A":{"document":{"store":{}}}}`
	saved := request("PUT", body, tag)
	if saved.Code != 204 {
		t.Fatal(saved)
	}
	if request("PUT", "{}", tag).Code != 412 {
		t.Fatal("stale overwrite")
	}
	reopened := request("GET", "", "")
	if reopened.Body.String() != body || reopened.Header().Get("ETag") != saved.Header().Get("ETag") {
		t.Fatal(reopened)
	}
	if err := os.WriteFile(p, []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if request("GET", "", "").Code != 500 || request("PUT", "{}", tag).Code != 500 {
		t.Fatal("damaged file accepted")
	}
}
