# Mythonos — Arquitectura

> Documento técnico vivo. Última actualización: 2026-05-25.

## Visión 10.000 pies

```
┌─────────────────────────────────────────────────────────────────┐
│                   MYTHONOS WEB APP (React 19)                   │
│  Discover  │  Forge  │  Guard  │  Compliance  │  Admin/Billing  │
└────────────┬────────────┬─────────┬─────────────┬───────────────┘
             │ REST + SSE │ WS      │             │
             ▼            ▼         ▼             ▼
┌─────────────────────────────────────────────────────────────────┐
│           MYTHONOS API GATEWAY (Spring Boot 3.2 / Java 21)      │
│  Auth · Tenancy · RBAC · Billing · Audit · Orchestration        │
└──┬─────────┬──────────┬──────────┬─────────────┬────────────────┘
   │         │          │          │             │
   ▼         ▼          ▼          ▼             ▼
┌─────┐ ┌────────┐ ┌────────┐ ┌──────────┐ ┌──────────────┐
│Probe│ │ Forge  │ │Discover│ │  Policy  │ │  Compliance  │
│ Go  │ │Python  │ │ Python │ │  OPA     │ │   Python     │
└──┬──┘ └───┬────┘ └───┬────┘ └────┬─────┘ └──────────────┘
   │        │          │           │
   ▼        ▼          ▼           ▼
┌─────────────────────────────────────────────────────────────────┐
│  MySQL · Redis · Elasticsearch · MinIO · Qdrant · Kafka (opt)   │
└─────────────────────────────────────────────────────────────────┘
```

## Componentes

### Frontend (`apps/web/`)
- React 19 + TypeScript + Vite + Tailwind 4 + shadcn/ui + Radix.
- Tema oscuro por defecto, primary `#6B46C1` (violeta Mythonos).
- Recharts + visx para grafos de agentes.
- Empty states con CTAs ("Run your first scan", "Deploy a Probe", "Generate first report").

### API Gateway (`apps/api/` — Spring Boot)
- Autenticación: JWT + MFA TOTP + SSO (SAML/OIDC).
- RBAC granular (heredado, refactorizado a nuevos recursos: ai_assets, campaigns, agents, traces, policies, etc.).
- Tenancy multi-org vía `tenant_id` en cada tabla + `CrossTenantPattern` enforcement.
- Billing: Stripe Checkout + Customer Portal + Meters para usage-based.
- Audit trail inmutable (hash chain).
- Orquestación de microservicios vía REST interno + Redis pub/sub.

### Servicios

| Servicio | Lenguaje | Propósito |
|---|---|---|
| `services/probe/` | Go | Reverse proxy + MCP interceptor; emite spans OTel GenAI |
| `services/forge/` | Python (FastAPI + Celery) | PyRIT, Garak, Promptfoo, DeepTeam, Inspect AI, TextAttack, ART |
| `services/discover/` | Python | Scanners cloud (Bedrock/Azure OpenAI/Vertex), code (GH/GL/BB), SaaS (M365/Slack/Notion) |
| `services/policy/` | OPA bundles + Rego | Decisiones runtime para Guard |
| `services/compliance/` | Python | Mapping bidireccional findings ↔ controles (EU AI Act, ISO 42001, NIST AI RMF, OWASP, MITRE ATLAS) |

### Datastores

- **MySQL**: source of truth (multi-tenant con `tenant_id`).
- **Redis**: sessions, rate limit, caching de evals, broker Celery.
- **Elasticsearch**: prompts/responses indexados para búsqueda full-text.
- **MinIO**: datasets adversariales, evidencia de findings, exports compliance.
- **Qdrant**: embeddings de prompts/responses para drift detection + clustering.
- **Kafka** (opcional): si crece el volumen de traces, sustituye a Redis pub/sub.

## Modelo de datos (core)

Ver `apps/api/src/main/resources/db/migration/V100__mythonos_baseline.sql`. Entidades principales:

- `tenants`, `users`, `api_keys`
- **Discover**: `ai_assets`, `asset_scans`
- **Forge**: `campaigns`, `findings`
- **Guard**: `agents`, `traces`, `policies`, `incidents`
- **Compliance**: `controls`, `control_evidence`, `reports`
- **Billing**: `subscriptions`, `usage_events`
- **Legacy backups (preservado)**: `backup_statuses` (ver `MYTHONOS_LEGACY_BACKUPS.md`)

## Comunicación entre servicios

- REST interno con mTLS (Istio sidecar en producción, Compose plain en dev).
- Redis pub/sub para eventos asíncronos (campaign-finished, trace-batch, scan-finished).
- Migración futura a Kafka cuando los volúmenes lo justifiquen (estimado >10M traces/día por tenant).

## Despliegue

- **Dev**: `make dev` levanta docker-compose con todos los servicios.
- **SaaS multi-tenant**: Terraform sobre AWS (EKS), MySQL Aurora, Redis Elasticache, OpenSearch, MinIO sobre S3.
- **Self-hosted enterprise**: Helm charts para Kubernetes; soporta single-tenant y on-prem (incluye air-gap mode).

## Telemetría y observabilidad

- Probes emiten spans OpenTelemetry siguiendo [GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/).
- Backend expone Prometheus metrics + traces OTel propios.
- Logs estructurados JSON, agregados en Loki (saas) o Elasticsearch (self-hosted).

## Seguridad interna

- TLS 1.3 obligatorio en todas las comunicaciones externas.
- AES-256 at-rest; KMS por tenant en SaaS (AWS KMS).
- Secrets en Vault (self-hosted) o Doppler (SaaS).
- SBOM en cada release (Syft + Grype).
- Pentest externo trimestral; bug bounty privado desde mes 6.

## Excepciones documentadas

- **Módulo de backups**: ver `MYTHONOS_LEGACY_BACKUPS.md`. Preservado bit-a-bit, paquete Java actual conservado.
