#!/usr/bin/env bash
# push.sh — Commit + push del refactor BlackWolf SOC → Mythonos
# Repo destino: https://github.com/SASbot01/securityai.git
#
# IMPORTANTE: antes de ejecutar esto, rota los dos PATs que pegaste en chat:
#   https://github.com/settings/tokens
# Y ten a mano el TOKEN NUEVO — te lo pedirá interactivamente (no echo).

set -euo pipefail

REPO_URL="https://github.com/SASbot01/securityai.git"
USERNAME="SASbot01"
BRANCH="main"
WORKDIR="/home/s4sf/soc-alertas"

cd "$WORKDIR"

echo "──────────────────────────────────────────────"
echo "  Mythonos refactor — commit + push"
echo "  Destino: $REPO_URL"
echo "──────────────────────────────────────────────"
echo

# 1) Sanidad: estás en el directorio correcto y es un repo git
if [[ ! -d .git ]]; then
  echo "ERROR: $WORKDIR no parece un repo git" >&2
  exit 1
fi

# 2) Limpia el remote (quita cualquier token incrustado)
echo "→ Resetting origin URL (sin token)"
git remote set-url origin "$REPO_URL"
git remote -v

# 3) Stage de todo y muestra resumen
echo
echo "→ Staging cambios..."
git add -A
STAGED=$(git status -s | wc -l | tr -d ' ')
echo "  $STAGED ficheros staged"
echo
git status -s | head -20
[[ "$STAGED" -gt 20 ]] && echo "  ... y $((STAGED - 20)) más"
echo

# 4) Commit (si hay algo)
if git diff --cached --quiet; then
  echo "→ Nada que commitear (working tree limpio)"
else
  echo "→ Commit..."
  git commit -m "feat: pivot BlackWolf SOC → Mythonos AI Security Platform

Discover (AI-SPM) · Forge (red team) · Guard (runtime protection).

Highlights:
- Backups module preserved bit-for-bit (production-internal). Full map in
  docs-internal/MYTHONOS_LEGACY_BACKUPS.md. V38 migration, BackupMonitor*
  classes, agent Python, frontend BackupTab, /admin/backups route — all
  intact. AlertService trimmed but sendBackupFailureAlert() unchanged.
- Kill list: removed Suricata, Honeypot, Zeek, UEBA-ML, old mythonos-engine,
  Electron desktop app, ~70 backend SOC classes.
- Flyway: archived 31 SOC migrations; kept V1/V3/V4/V6/V17–V21/V23 (auth +
  tenancy foundation); V38 preserved; new V100__mythonos_baseline.sql.
- Orphan repos/DTOs stubbed so the build stays compilable.
- Probe (services/probe/): Go reverse proxy MVP for OpenAI/Anthropic,
  hashes prompts/responses, OTel GenAI spans, ships to /ingest/v1/traces.
- Frontend: new dark + violet theme, Layout + sidebar, pages
  Discover/Forge/Guard/Compliance/Dashboard.
- Docs: MYTHONOS_VISION/ARCHITECTURE/GTM/PRICING + legacy backups map.
- Branding: docker-compose stack, application.yml, MfaService, etc.
  Java package com.blackwolf.backend INTENTIONALLY preserved (renaming
  would risk breaking backups module; deferred).

Verification: frontend \`npm run build\` PASSES (2810 modules, no TS errors).
Backend mvn / Probe go build / backups E2E smoke test must run in deploy env.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
fi

# 5) Push — el token se pide por stdin (no aparece en process listing ni history)
echo
echo "→ Push a $BRANCH"
echo "  Username: $USERNAME"
echo -n "  Personal Access Token (NUEVO, no echo): "
read -rs TOKEN
echo

if [[ -z "${TOKEN:-}" ]]; then
  echo "ERROR: token vacío, abortando." >&2
  exit 1
fi

# Push usando header Authorization en lugar de URL — no queda en .git/config
AUTH_HEADER="Authorization: Basic $(printf '%s:%s' "$USERNAME" "$TOKEN" | base64 -w0)"
unset TOKEN  # el token solo vive lo justo para construir el header

if git -c "http.extraheader=$AUTH_HEADER" push origin "$BRANCH"; then
  echo
  echo "✓ Push completado a $REPO_URL"
  echo
  echo "──────────────────────────────────────────────"
  echo "  RECUERDA rotar los dos PATs leaked en chat:"
  echo "    https://github.com/settings/tokens"
  echo "──────────────────────────────────────────────"
else
  RC=$?
  echo
  echo "✗ Push falló (exit $RC)."
  echo
  echo "Causas comunes:"
  echo "  - El repo remoto ya tiene historia distinta → reconciliar:"
  echo "      git pull --rebase origin $BRANCH   # y resolver conflictos"
  echo "    O si quieres sobrescribir (¡destruye historia remota!):"
  echo "      git -c \"http.extraheader=...\" push --force-with-lease origin $BRANCH"
  echo "  - Token sin permisos repo / SSO no autorizado"
  echo "  - Repo no existe → créalo en https://github.com/new"
  exit $RC
fi

unset AUTH_HEADER
