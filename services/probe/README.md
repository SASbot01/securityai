# Mythonos Probe

Reverse proxy and MCP interceptor for LLM/agent traffic.
Emits OpenTelemetry spans following [GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/),
batches traces, and forwards them to the Mythonos API.

## Deployment modes

| Mode | Use case |
|---|---|
| **Reverse proxy** | Sit in front of `api.openai.com`, `api.anthropic.com`, Azure OpenAI, Bedrock — clients point to the probe; probe forwards transparently |
| **Sidecar** | Container next to the agent; agent SDK is configured to send to the probe URL |
| **MCP proxy** | Sits between MCP client and MCP server; intercepts `tools/call`, `resources/read`, `prompts/get` |

## Quick start (local)

```bash
export MYTHONOS_API_URL=http://localhost:8080
export MYTHONOS_API_KEY=<your tenant API key>
export MYTHONOS_AGENT_ID=<agent UUID registered via POST /v1/guard/agents>
export PROBE_LISTEN=:8443
export PROBE_UPSTREAM=https://api.openai.com

go run ./cmd/probe
```

Then point your OpenAI client at `http://localhost:8443/v1`. Calls are forwarded
verbatim; spans are batched and shipped to the Mythonos API every 5 seconds (or
when the batch hits 100 spans).

## Configuration

| Env var | Default | Purpose |
|---|---|---|
| `PROBE_LISTEN` | `:8443` | bind address |
| `PROBE_UPSTREAM` | `https://api.openai.com` | upstream LLM endpoint |
| `MYTHONOS_API_URL` | `http://localhost:8080` | Mythonos gateway base URL |
| `MYTHONOS_API_KEY` | — (required) | Tenant API key for `/ingest/v1/traces` |
| `MYTHONOS_AGENT_ID` | — (required) | Registered agent UUID |
| `PROBE_BATCH_SIZE` | `100` | Max spans per batch |
| `PROBE_BATCH_INTERVAL_SEC` | `5` | Max seconds to wait before flushing |
| `PROBE_REDACT_PII` | `true` | Apply built-in PII redaction before hashing/storing |
| `PROBE_TLS_CERT` | — | Optional TLS cert path |
| `PROBE_TLS_KEY` | — | Optional TLS key path |

## What gets captured

For each request:
- Method, path, query string, response status
- Request body hash (SHA-256) + ciphertext (AES-256, key per tenant)
- Response body hash + ciphertext
- Tools called (parsed from request body for OpenAI function-calling / Anthropic tool-use)
- Latency (ms), tokens in/out (from response usage)
- Provider (inferred from upstream host)

## OTel spans

Each call emits one span with these attributes (subset of GenAI semconv):

- `gen_ai.system` — `openai|anthropic|bedrock|...`
- `gen_ai.request.model` — model name from request body
- `gen_ai.response.model` — model name from response
- `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`
- `gen_ai.operation.name` — `chat|completion|embedding`
- `mythonos.agent.id` — registered agent UUID
- `mythonos.tenant.id` — derived from API key
- `mythonos.prompt.hash`, `mythonos.response.hash`

Spans are buffered in-memory and shipped via `POST /ingest/v1/traces` in batches.

## Not implemented in v0

- MCP proxy mode (sprint 3-4 follow-up)
- Streaming responses (SSE / chunked) — currently buffered fully before forwarding
- mTLS to upstream
- Policy enforcement (defers to backend Policy Engine — sprint 3-4)

## Tests

```bash
go test ./...
```
