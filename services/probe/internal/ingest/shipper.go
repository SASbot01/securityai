package ingest

import (
	"bytes"
	"context"
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/mythonos/probe/internal/config"
)

type Span struct {
	SpanID         string                 `json:"span_id"`
	ParentSpanID   string                 `json:"parent_span_id,omitempty"`
	TraceID        string                 `json:"trace_id,omitempty"`
	AgentID        string                 `json:"agent_id"`
	Type           string                 `json:"type"`
	Provider       string                 `json:"provider"`
	Model          string                 `json:"model,omitempty"`
	PromptHash     string                 `json:"prompt_hash,omitempty"`
	ResponseHash   string                 `json:"response_hash,omitempty"`
	ToolsCalled    []ToolCall             `json:"tools_called,omitempty"`
	LatencyMs      int64                  `json:"latency_ms"`
	TokensIn       int                    `json:"tokens_in,omitempty"`
	TokensOut      int                    `json:"tokens_out,omitempty"`
	StatusCode     int                    `json:"status_code"`
	StartedAt      time.Time              `json:"started_at"`
	Attributes     map[string]interface{} `json:"attributes,omitempty"`
}

type ToolCall struct {
	Name string                 `json:"name"`
	Args map[string]interface{} `json:"args,omitempty"`
}

type Shipper struct {
	cfg    *config.Config
	buf    []Span
	mu     sync.Mutex
	ch     chan Span
	client *http.Client
}

func NewShipper(cfg *config.Config) *Shipper {
	return &Shipper{
		cfg: cfg,
		buf: make([]Span, 0, cfg.BatchSize),
		ch:  make(chan Span, 1024),
		client: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

func (s *Shipper) Enqueue(span Span) {
	select {
	case s.ch <- span:
	default:
		log.Printf("ingest: span queue full, dropping span %s", span.SpanID)
	}
}

func (s *Shipper) Run() {
	tick := time.NewTicker(s.cfg.BatchInterval)
	defer tick.Stop()

	for {
		select {
		case span, ok := <-s.ch:
			if !ok {
				return
			}
			s.mu.Lock()
			s.buf = append(s.buf, span)
			ready := len(s.buf) >= s.cfg.BatchSize
			s.mu.Unlock()
			if ready {
				s.Flush(context.Background())
			}
		case <-tick.C:
			s.Flush(context.Background())
		}
	}
}

func (s *Shipper) Flush(ctx context.Context) {
	s.mu.Lock()
	if len(s.buf) == 0 {
		s.mu.Unlock()
		return
	}
	batch := s.buf
	s.buf = make([]Span, 0, s.cfg.BatchSize)
	s.mu.Unlock()

	body, err := json.Marshal(map[string]interface{}{"spans": batch})
	if err != nil {
		log.Printf("ingest: marshal failed: %v", err)
		return
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		s.cfg.APIURL+"/ingest/v1/traces",
		bytes.NewReader(body))
	if err != nil {
		log.Printf("ingest: new request: %v", err)
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-API-Key", s.cfg.APIKey)

	resp, err := s.client.Do(req)
	if err != nil {
		log.Printf("ingest: ship failed (%d spans): %v", len(batch), err)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		log.Printf("ingest: bad status %d (%d spans)", resp.StatusCode, len(batch))
		return
	}
	log.Printf("ingest: shipped %d spans", len(batch))
}
