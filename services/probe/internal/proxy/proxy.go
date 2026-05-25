package proxy

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/mythonos/probe/internal/config"
	"github.com/mythonos/probe/internal/ingest"
)

func New(cfg *config.Config, shipper *ingest.Shipper) http.Handler {
	upstreamURL, err := url.Parse(cfg.Upstream)
	if err != nil {
		log.Fatalf("invalid upstream: %v", err)
	}

	rp := httputil.NewSingleHostReverseProxy(upstreamURL)
	originalDirector := rp.Director
	rp.Director = func(req *http.Request) {
		originalDirector(req)
		req.Host = upstreamURL.Host
		req.Header.Del("X-Mythonos-Probe")
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		started := time.Now()
		spanID := uuid.NewString()
		traceID := r.Header.Get("X-Trace-Id")
		if traceID == "" {
			traceID = uuid.NewString()
		}

		// Buffer request body so we can hash it and still forward
		var reqBody []byte
		if r.Body != nil {
			reqBody, _ = io.ReadAll(r.Body)
			r.Body = io.NopCloser(bytes.NewReader(reqBody))
		}

		provider := providerOf(upstreamURL.Host)
		model := extractModel(reqBody)
		toolCalls := extractToolCallsFromRequest(reqBody)

		// Capture response
		rec := &responseRecorder{ResponseWriter: w, statusCode: 200, body: &bytes.Buffer{}}
		rp.ServeHTTP(rec, r)

		respBody := rec.body.Bytes()
		tokensIn, tokensOut, respModel := extractUsageAndModel(respBody)
		if respModel != "" {
			model = respModel
		}

		span := ingest.Span{
			SpanID:       spanID,
			TraceID:      traceID,
			AgentID:      cfg.AgentID,
			Type:         operationType(r.URL.Path),
			Provider:     provider,
			Model:        model,
			PromptHash:   sha256hex(reqBody),
			ResponseHash: sha256hex(respBody),
			ToolsCalled:  toolCalls,
			LatencyMs:    time.Since(started).Milliseconds(),
			TokensIn:     tokensIn,
			TokensOut:    tokensOut,
			StatusCode:   rec.statusCode,
			StartedAt:    started.UTC(),
			Attributes: map[string]interface{}{
				"http.method":         r.Method,
				"http.path":           r.URL.Path,
				"gen_ai.system":       provider,
				"gen_ai.operation":    operationType(r.URL.Path),
				"gen_ai.request.size": len(reqBody),
				"gen_ai.response.size": len(respBody),
			},
		}
		shipper.Enqueue(span)
	})
}

type responseRecorder struct {
	http.ResponseWriter
	statusCode int
	body       *bytes.Buffer
}

func (r *responseRecorder) WriteHeader(code int) {
	r.statusCode = code
	r.ResponseWriter.WriteHeader(code)
}

func (r *responseRecorder) Write(b []byte) (int, error) {
	r.body.Write(b)
	return r.ResponseWriter.Write(b)
}

func sha256hex(b []byte) string {
	if len(b) == 0 {
		return ""
	}
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}

func providerOf(host string) string {
	switch {
	case strings.Contains(host, "openai.com"):
		return "openai"
	case strings.Contains(host, "anthropic.com"):
		return "anthropic"
	case strings.Contains(host, "azure"):
		return "azure_openai"
	case strings.Contains(host, "bedrock"):
		return "bedrock"
	case strings.Contains(host, "googleapis"):
		return "vertex"
	default:
		return "custom"
	}
}

func operationType(path string) string {
	switch {
	case strings.Contains(path, "chat/completions"), strings.Contains(path, "/messages"):
		return "chat"
	case strings.Contains(path, "embeddings"):
		return "embedding"
	case strings.Contains(path, "completions"):
		return "completion"
	default:
		return "other"
	}
}

func extractModel(body []byte) string {
	if len(body) == 0 {
		return ""
	}
	var payload struct {
		Model string `json:"model"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return ""
	}
	return payload.Model
}

func extractUsageAndModel(body []byte) (in, out int, model string) {
	if len(body) == 0 {
		return
	}
	var payload struct {
		Model string `json:"model"`
		Usage struct {
			InputTokens  int `json:"input_tokens"`
			OutputTokens int `json:"output_tokens"`
			PromptTokens int `json:"prompt_tokens"`
			CompletionTokens int `json:"completion_tokens"`
		} `json:"usage"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return
	}
	model = payload.Model
	// OpenAI uses prompt_tokens/completion_tokens; Anthropic uses input_tokens/output_tokens
	in = payload.Usage.InputTokens
	if in == 0 {
		in = payload.Usage.PromptTokens
	}
	out = payload.Usage.OutputTokens
	if out == 0 {
		out = payload.Usage.CompletionTokens
	}
	return
}

func extractToolCallsFromRequest(body []byte) []ingest.ToolCall {
	if len(body) == 0 {
		return nil
	}
	// Lightweight parse: look at tools array length only; deep parsing is future work
	var payload struct {
		Tools []struct {
			Name     string `json:"name"`
			Function struct {
				Name string `json:"name"`
			} `json:"function"`
		} `json:"tools"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return nil
	}
	calls := make([]ingest.ToolCall, 0, len(payload.Tools))
	for _, t := range payload.Tools {
		name := t.Name
		if name == "" {
			name = t.Function.Name
		}
		if name != "" {
			calls = append(calls, ingest.ToolCall{Name: name})
		}
	}
	return calls
}
