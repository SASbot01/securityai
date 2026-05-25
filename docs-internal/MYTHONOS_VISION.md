# Mythonos — Visión de Producto

> AI Security para la era de los agentes en producción.
> Descubre · Forja · Protege.

## Tesis

Las empresas están desplegando IA — LLMs, agentes, MCP servers, RAG, copilots — más rápido de lo que sus equipos de seguridad pueden inventariar, testear o monitorizar. Las plataformas SIEM/SOC tradicionales no entienden prompts, no detectan jailbreaks, no auditan llamadas a tools, no mapean a OWASP LLM Top 10 ni a MITRE ATLAS.

**Mythonos** llena ese hueco con un ciclo de tres productos vendibles por separado y diseñados para componerse:

| Producto | Función | Buyer | Pricing |
|---|---|---|---|
| **Mythonos Discover** (AI-SPM) | Inventario de shadow AI: modelos, agentes, API keys, datasets, prompts en uso | CISO + Compliance | €1.000–10.000/mes |
| **Mythonos Forge** (Continuous Red Team) | Testing automatizado de LLMs/agentes con PyRIT, Garak, payloads custom, en CI/CD | AppSec + AI Platform Lead | €2.500–15.000/mes |
| **Mythonos Guard** (Runtime Protection) | Observabilidad y protección runtime de agentes/MCP en producción: proxy interceptor + policy engine | VP Engineering + CISO | €1.500–8.000/mes |
| **Mythonos Platform** (bundle) | Los tres + soporte premium + onboarding | CISO enterprise | €5.000–25.000/mes |

## Por qué ahora

- **Regulación**: EU AI Act entró en aplicación escalonada desde 2025; ISO/IEC 42001 y NIST AI RMF están en RFPs de enterprise EU.
- **Adopción**: cada empresa del Fortune-1000 tiene al menos un proyecto Copilot/agente en producción para 2026.
- **Vacío**: las herramientas existentes son o (a) fragmentos open-source (PyRIT, Garak) sin envoltorio comercial, o (b) plataformas con foco SecOps tradicional que añaden AI como tab secundario. Nadie hace los tres puntos del ciclo Discover→Forge→Guard de forma nativa.

## Diferenciadores

1. **Cobertura del ciclo completo** — desde el descubrimiento de shadow AI hasta la protección runtime.
2. **Compliance-first** — cada finding va mapeado a EU AI Act / ISO 42001 / NIST AI RMF / OWASP LLM / MITRE ATLAS desde el día uno.
3. **MCP native** — interceptor nativo para Model Context Protocol, antes que casi nadie en el mercado.
4. **SDK + Probe** — instrumentación que vive donde vive la IA del cliente, no un escáner externo de logs.
5. **Self-service real** — un VP Engineering puede registrarse, desplegar un Probe y ver traces en 15 minutos sin hablar con ventas.

## Primer producto a vender (north star v1)

**Guard**. Más diferenciado, más fácil de demostrar en 30 minutos, y reaprovecha el sensor-agent existente reconvertido a Probe.

## No-objetivos (v1)

- No somos un SIEM. No ingerimos CloudTrail/Azure Activity en modo correlación clásica.
- No somos un IDS/IPS de red.
- No competimos con Wiz/Orca en CSPM general.
- No hacemos detección de malware tradicional.

## Definición de éxito a 12 meses

- 25 clientes pagando, ARR €600k–1M.
- Reconocido en Gartner Cool Vendor o GigaOm Radar AI Security.
- Charla aceptada en Black Hat Europe + OWASP Global.
- SOC 2 Type I completado, Type II en curso.
