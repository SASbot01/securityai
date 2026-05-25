# Mythonos — Go-to-Market

> Objetivo: primeras facturas en mes 4-6 desde el rebranding.
> Producto inicial vendido: **Guard** (más diferenciado, demo en 30 min).

## ICPs (Ideal Customer Profiles)

| ID | Producto | Cargos | Señales empresa | Geo |
|---|---|---|---|---|
| `agent_guard_techlead` | Guard | VP Engineering, Head of AI, Director ML, Platform Lead | "deployed copilot last 90d", hiring AI/ML, anuncio MCP, RAG en prod | ES, UK, DE, NL, FR, IE |
| `forge_appsec` | Forge | AppSec, Head of Security Eng, AI Platform Lead | bug bounty activo, public AI product launch | ES, UK, US-NE |
| `discover_ciso` | Discover | CISO, CSO, Head of Compliance, DPO, Head of Risk | EU >250 empleados, sector regulado | ES, EU |

## Canales

1. **LinkedIn outbound** (primary, sprint 11-12): `marketing/linkedin-prospector/` reapuntado a los 3 ICPs.
2. **Contenido técnico** (1 pieza/semana en Substack + LinkedIn).
3. **Mini-research mensual** (PDF + post): "State of MCP Security", "Top 10 Prompt Injection Patterns 2026".
4. **OSS giveaway** (mes 2): CLI mini que escanea MCP públicos buscando misconfig → leads inbound.
5. **Webinars** (2/trimestre): co-marketing con HuggingFace, LangChain, comunidad MCP, Anchore, Snyk.
6. **Conferencias**: Botconf, Black Hat Europe, OWASP Global, AI Village @ DEF CON, AI Engineer Summit (empezar con charlas, no stand).

## Cadencia LinkedIn (por prospect)

```
Día 0   → connect con nota personalizada
Día 3   → value message 1 (research piece o stat)
Día 8   → value message 2 (case study o research propio)
Día 15  → soft CTA (ofrece 30-min free assessment)
Día 25  → breakup message
```

Personalización IA: Claude Sonnet 4.6, prompt en `marketing/linkedin-prospector/config/` (a refactorizar). <600 chars, idioma según prospect.

## Guardrails outbound

- Max 80 mensajes/día por cuenta LinkedIn.
- Rotar 3 cuentas premium.
- Skip si prospect publicó "no AI vendors" en últimos 30 días.
- Skip competidores (lista negra mantenida en `config/blocklist.yml`).

## Métricas objetivo (mes 3)

- 600 conexiones/semana enviadas.
- 35% acceptance rate → 210/semana aceptadas.
- 10% reply rate → 21 conversaciones/semana.
- 2.5% demo-booked rate → 5 demos/semana.
- 25 demos/mes con SDR humano que cierra (tú o comercial junior).

## Funnel de cierre

```
Demo (30 min)      → 100%
Trial (14 días)    → 60% de demos
Piloto pagado      → 25% de trials
Anual recurring    → 70% de pilotos
```

→ A 25 demos/mes: ~2.6 pilotos/mes a partir de mes 4-5.

## Pipeline numérico mes 4 (target conservador)

- 10 trials activos (varios pendientes de iniciar).
- 3-4 pilotos pagados (Starter o Growth).
- ARR run-rate: €130k.

## Producto-mercado fit signals que perseguimos

- Tres pilotos consecutivos que renuevan sin negociación.
- Un cliente que pide acceso al SDK para escribir sus propios connectors.
- Un cliente que mete Mythonos en su RFP como requisito mandatory para proveedores aguas abajo.

## Riesgos GTM

| Riesgo | Mitigación |
|---|---|
| Mercado AI Security se consolida rápido en 2026 | Foco en el ciclo completo + MCP-native + EU compliance — nichos donde los incumbentes no llegan |
| LinkedIn account bans | Rotación de cuentas, rate limits estrictos, mensajes humanos no spam |
| Pipeline demasiado dependiente de outbound | Mes 2: lanzar OSS giveaway para activar inbound |
| Pricing percibido como caro | Trial de 14 días sin tarjeta + Starter a €1.500/mes accesible |
