<div align="center">

# Mythonos

### AI Security para la era de los agentes en producción.

**Discover** — inventario shadow AI. &nbsp;·&nbsp; **Forge** — red team continuo. &nbsp;·&nbsp; **Guard** — protección runtime.

[![Status](https://img.shields.io/badge/status-alpha-7C4DEE)]() [![License](https://img.shields.io/badge/license-proprietary-6B46C1)]() [![Built for](https://img.shields.io/badge/built_for-CISOs_%2B_VPs_Eng-9F70F5)]()

</div>

---

## El problema

Las empresas despliegan IA — LLMs, agentes, MCP servers, RAG, copilots — más rápido de lo que sus equipos de seguridad pueden inventariar, testear o monitorizar.

Los SIEM y SOC tradicionales **no entienden prompts**, no detectan jailbreaks, no auditan llamadas a tools, no mapean a OWASP LLM Top 10 ni a MITRE ATLAS.

## La solución

Tres productos vendibles por separado y diseñados para componerse:

| | Producto | Para quién | Qué hace |
|---|---|---|---|
| 🔎 | **Discover** (AI-SPM) | CISO, Compliance | Inventario de shadow AI: modelos, agentes, datasets, API keys, prompts. Mapeo automático a EU AI Act risk tier. |
| 🔨 | **Forge** (Red Team) | AppSec, AI Platform Lead | Testing continuo con PyRIT, Garak, DeepTeam, Inspect AI. Cada hallazgo va con MITRE ATLAS + OWASP LLM. |
| 🛡 | **Guard** (Runtime) | VP Engineering, CISO | Proxy interceptor en Go + Policy engine OPA. Observabilidad y bloqueo en runtime de agentes y MCP. |

## Compliance-first, desde el día uno

Mapeo bidireccional findings ↔ controles para **EU AI Act**, **ISO/IEC 42001:2023**, **NIST AI RMF**, **OWASP LLM Top 10 (2025)**, **OWASP Agentic AI Top 10**, **MITRE ATLAS**, **SOC 2**, **HIPAA**, **DORA**.

Genera evidencia firmada en PDF / CSV / JSON con audit trail inmutable.

## Por qué Mythonos

- **El único ciclo completo** — Discover → Forge → Guard, no fragmentos.
- **MCP-native** — interceptor nativo para Model Context Protocol antes que nadie.
- **Self-service real** — trial 14 días sin tarjeta, primera trace en 15 minutos.
- **SDK + Probe** — instrumentación donde vive la IA del cliente, no scan externo de logs.

## Quick start

```bash
docker compose -f deploy/docker-compose.yml up -d --build
open http://localhost
```

Probe sidecar contra cualquier endpoint LLM:
```bash
docker run -d \
  -e MYTHONOS_API_KEY=<tu-tenant-key> \
  -e MYTHONOS_AGENT_ID=<uuid> \
  -e PROBE_UPSTREAM=https://api.openai.com \
  -p 8443:8443 \
  ghcr.io/mythonos/probe:latest
```

Apunta tu cliente OpenAI a `http://localhost:8443/v1` — calls pasan transparentes, traces se ingestan.

## Pricing

| Plan | Precio | Productos | Agentes |
|---|---:|---|---:|
| Starter | €1.500/mes | 1 a elegir | 5 |
| Growth | €4.500/mes | 2 a elegir | 25 |
| Platform | €9.500/mes | los 3 | 100 |
| Enterprise | desde €50k/año | custom + self-hosted | ∞ |

Trial de 14 días sin tarjeta · descuento startup −40% · descuento anual −15%.

## Stack

Spring Boot 3.2 · React 19 · Go 1.22 · Python 3.12 · MySQL · Redis · Elasticsearch · MinIO · Qdrant · OPA · OpenTelemetry GenAI semconv

## Documentación

| Documento | Contenido |
|---|---|
| [`docs-internal/MYTHONOS_VISION.md`](docs-internal/MYTHONOS_VISION.md) | Tesis, diferenciadores, no-objetivos |
| [`docs-internal/MYTHONOS_ARCHITECTURE.md`](docs-internal/MYTHONOS_ARCHITECTURE.md) | Diagrama, datastores, comunicación entre servicios |
| [`docs-internal/MYTHONOS_GTM.md`](docs-internal/MYTHONOS_GTM.md) | ICPs, cadencia outbound, métricas objetivo |
| [`docs-internal/MYTHONOS_PRICING.md`](docs-internal/MYTHONOS_PRICING.md) | Catálogo Stripe y add-ons |
| [`docs-internal/MYTHONOS_LEGACY_BACKUPS.md`](docs-internal/MYTHONOS_LEGACY_BACKUPS.md) | ⚠️ Módulo de backups en producción — no tocar |

Docs públicas (próximamente): [docs.mythonos.io](https://docs.mythonos.io)

---

<div align="center">

**Mythonos vence siendo afilado, no completo.**
Un producto que hace 1 cosa al 95% gana a uno que hace 10 al 60%.

Proprietary · © 2026 BlackWolf Sec / Mythonos

</div>
