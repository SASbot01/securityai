# MYTHONOS — Mapa del Módulo Legacy de Backups (PRESERVADO)

> **Estado**: PRODUCCIÓN INTERNA. No tocar lógica.
> **Última actualización**: 2026-05-25
> **Owner del refactor**: ingeniería plataforma
> **Owner funcional**: equipo interno que usa los backups día a día

Este documento es la **fuente de verdad** sobre qué piezas componen el módulo de backups del repositorio BlackWolf SOC → Mythonos. Existe para que cualquier refactor general (renombrado de paquetes, reorganización de carpetas, nuevo baseline Flyway, rebrand) **no rompa** este módulo, que ya está desplegado y en uso interno.

Toda modificación que toque cualquier fichero listado aquí debe:
1. Justificarse explícitamente en el commit message.
2. Ir acompañada de un smoke test de backup + restore end-to-end contra una base limpia.
3. Mantener el comportamiento externo (URLs API, payloads, schema de tablas, agente Python) **bit-a-bit idéntico** salvo que el equipo interno valide lo contrario.

---

## 1. Resumen ejecutivo

El módulo se compone de **3 piezas independientes** que se comunican vía HTTP:

| Pieza | Tecnología | Rol |
|---|---|---|
| **Agente** (`deploy/backup-monitor/`) | Python 3.12 + `requests` | Corre en cada host con backups, escanea carpetas, envía status al backend |
| **Backend** (Spring Boot) | Java 21 | Recibe reports, persiste, detecta backups stale, envía alertas, expone dashboard |
| **Frontend** (React) | TypeScript | Pestaña "Backups" dentro de la página Infrastructure |

Cero dependencias hacia entidades del SOC viejo (Incident, Threat, Alert, etc.) salvo dos puntos de integración compartidos:
- `AlertService.sendBackupFailureAlert()` — envío de email/Slack en fallo.
- `ApiKeyService.validateKey()` — autenticación del agente.

Esto significa que el módulo es **extractable a un sub-paquete o sub-módulo Maven** sin grandes contorsiones.

---

## 2. Inventario exhaustivo de ficheros

### 2.1 Backend (Java / Spring Boot)

| Tipo | Ruta absoluta | Función |
|---|---|---|
| Controller | `backend/src/main/java/com/blackwolf/backend/controller/BackupMonitorController.java` | 3 endpoints REST |
| Service | `backend/src/main/java/com/blackwolf/backend/service/BackupMonitorService.java` | Lógica + scheduled job |
| Entity | `backend/src/main/java/com/blackwolf/backend/model/BackupStatus.java` | JPA entity tabla `backup_statuses` |
| Repository | `backend/src/main/java/com/blackwolf/backend/repository/BackupStatusRepository.java` | Spring Data JPA |
| DTOs | `backend/src/main/java/com/blackwolf/backend/dto/InfrastructureDTOs.java` (líneas 10-62) | `BackupReportRequest`, `BackupDashboard`, `BackupJobSummary`, `BackupHostSummary` |
| Alert hook | `backend/src/main/java/com/blackwolf/backend/service/AlertService.java` (`sendBackupFailureAlert`, líneas 287-345) | Email + Slack en fallo |
| Auth helper (compartido) | `backend/src/main/java/com/blackwolf/backend/service/ApiKeyService.java` | Valida API key del agente |
| Security config | `backend/src/main/java/com/blackwolf/backend/config/SecurityConfig.java` (línea 94) | `permitAll` para `/api/v1/backups/report` |

> ⚠️ Si renombramos el paquete `com.blackwolf.backend` → `io.mythonos.api`, hay que **migrar también este árbol** o dejar puentes (`@RequestMapping` mantiene la URL, pero los imports en `AlertService` y `ApiKeyService` cambian). Ver §6.

### 2.2 Migraciones Flyway

| Migración | Contenido relevante |
|---|---|
| `backend/src/main/resources/db/migration/V38__infrastructure_monitoring.sql` | Crea `backup_statuses` (+ índices) **y además** `health_check_targets`, `health_check_results`, `ldap_sync_logs` |

**Decisión de baseline Mythonos**:
- Las tablas `backup_statuses` y sus índices se preservan **con el mismo nombre y schema** en el nuevo baseline.
- Mantenemos V38 tal cual, sin renumerar (más simple, menor riesgo) — la nueva numeración Mythonos arranca en V100 para evitar colisiones.
- Alternativa rechazada: extraer solo el bloque backup a `V100__mythonos_backups_carryover.sql` — riesgo de re-ejecución sobre bases con Flyway baseline ya aplicado.

### 2.3 Frontend (React)

| Tipo | Ruta absoluta | Función |
|---|---|---|
| Componente | `frontend/src/pages/Infrastructure.tsx` (`BackupTab`, líneas 9-142) | UI de dashboard de backups |
| API client | `frontend/src/lib/services.ts` (`backupService`, líneas 636-641) | `getDashboard()`, `getHistory()` |

**Ruta UI actual**: `/infrastructure` (pestaña "Backups").
**Ruta UI tras refactor (target)**: `/admin/backups` — sigue accesible, mismo comportamiento.

### 2.4 Despliegue

| Tipo | Ruta absoluta | Función |
|---|---|---|
| Agente | `deploy/backup-monitor/monitor.py` | Loop horario que escanea dirs y reporta |
| Dockerfile | `deploy/backup-monitor/Dockerfile` | `python:3.12-slim` + `monitor.py` |
| Requirements | `deploy/backup-monitor/requirements.txt` | `requests>=2.31,<3` |
| Compose entry | `deploy/docker-compose.yml` (líneas 331-347) | servicio `backup-monitor` |
| Env vars | `deploy/.env` | `SOC_API_KEY`, `SOC_COMPANY_ID` (compartidos con otros agentes) |

### 2.5 Tests

No existen tests dedicados para el módulo. **Acción**: añadir al menos un test de integración E2E (POST `/report` → GET `/dashboard`) antes de tocar nada más en el repo — para tener red de seguridad.

---

## 3. Contratos externos que NO se pueden romper

### 3.1 HTTP API

| Método | Ruta | Auth | Cuerpo |
|---|---|---|---|
| `POST` | `/api/v1/backups/report` | API key (en JSON body, campo `api_key`) | `BackupReportRequest` |
| `GET`  | `/api/v1/backups/dashboard` | JWT + permiso `dashboard:read` | — |
| `GET`  | `/api/v1/backups/history`   | JWT + permiso `dashboard:read` | — |

**Schema `BackupReportRequest`** (estable, no modificar):
```json
{
  "company_id": "uuid",
  "api_key": "string",
  "client_host": "string",
  "job_name": "string",
  "status": "SUCCESS|FAILED|RUNNING",
  "backup_type": "full|incremental|database|filesystem|image|redis",
  "target": "string (path o bucket)",
  "size_bytes": 0,
  "duration_seconds": 0,
  "error_message": "string|null",
  "started_at": "ISO-8601",
  "finished_at": "ISO-8601"
}
```

### 3.2 Schema de tablas

`backup_statuses` (no renombrar, no cambiar columnas):
```
id (PK, UUID/string), company_id, client_host, job_name, status,
backup_type, target, size_bytes, duration_seconds, error_message,
started_at, finished_at, reported_at
```
Índices: `idx_backup_company`, `idx_backup_status`, `idx_backup_host_job`, `idx_backup_reported`.

### 3.3 Agente Python

- Variables de entorno (estables): `SOC_API_URL`, `SOC_API_KEY`, `SOC_COMPANY_ID`, `CHECK_INTERVAL`, `BACKUP_DIRS`, `MAX_AGE_HOURS`, `CLIENT_HOST`.
- Default `SOC_API_URL`: `http://backend:8080/api/v1`. Si renombramos el servicio backend en docker-compose, hay que **mantener un alias** o actualizar este default.

### 3.4 Scheduled job

- `BackupMonitorService.detectStaleBackups()` corre cada hora (`@Scheduled(fixedRate = 3600000)`).
- Lógica: backup sin report en > `25h` → estado `STALE` + alerta. **No desactivar.**

---

## 4. Dependencias cruzadas (los únicos 2 puntos de fricción)

### 4.1 `AlertService.sendBackupFailureAlert()`
- Reside en `AlertService.java` (genérico).
- No importa entidades del SOC viejo (Incident, Threat) — usa `AlertConfiguration`, `AlertHistory`, `Company`.
- **Si el SOC viejo se borra**, hay que conservar `AlertService` (o un sucesor más simple) con al menos: envío de email a contactos por company + opcional Slack webhook + persistencia en `alert_history`.
- Plan: extraer un `NotificationService` minimal que solo cubra estos dos canales, manteniendo la firma `sendBackupFailureAlert(BackupStatus)`.

### 4.2 `ApiKeyService.validateKey()`
- Compartido con sensores y otros agentes.
- Tabla subyacente: `api_keys` (creada en V21).
- Plan: mantener la tabla `api_keys` en el baseline Mythonos — encaja perfectamente con `/v1/api_keys` del nuevo gateway.

---

## 5. Reglas de oro durante el refactor

1. **No renombrar** tablas (`backup_statuses`), endpoints (`/api/v1/backups/*`), env vars del agente (`SOC_API_*`).
2. **No cambiar** el schema de `BackupReportRequest` ni el JSON de respuesta del dashboard.
3. **No desactivar** el `@Scheduled` de stale detection.
4. **No borrar** V38 ni sus tablas en `legacy/`.
5. Si renombramos el paquete Java `com.blackwolf.backend.*`:
   - Opción A (recomendada): renombrar también los 6 ficheros del módulo (controllers/services/model/repo/DTO) al nuevo paquete; los `@RequestMapping` no se tocan, así que la URL pública no cambia.
   - Opción B: dejar el módulo de backups bajo `com.blackwolf.backend.backups.*` como sub-paquete preservado mientras el resto migra a `io.mythonos.api.*`. Spring Boot escanea ambos si se incluyen en `@ComponentScan`.
   - **Elegimos B en Sprint 1-2** para minimizar riesgo. Reevaluar en Sprint 3-4.
6. UI: la pestaña BackupTab puede **moverse** de `Infrastructure.tsx` a una nueva ruta `/admin/backups`, pero el componente en sí se preserva (cambiando solo el theme — tokens de color violetas Mythonos).
7. El servicio `backup-monitor` en docker-compose: si renombramos el servicio `backend` → `mythonos-api`, hay que añadir alias `backend` o actualizar `SOC_API_URL` en el bloque `environment` del agente (no en la imagen).

---

## 6. Checklist de smoke test post-refactor

Antes de mergear cualquier PR que toque el repo después del refactor, ejecutar:

```bash
# 1. Levantar stack limpio
docker compose -f deploy/docker-compose.yml down -v
docker compose -f deploy/docker-compose.yml up -d --build

# 2. Esperar a que backend responda
curl --retry 30 --retry-delay 2 -fsS http://localhost:8080/actuator/health

# 3. Smoke test: POST report con API key válida
curl -X POST http://localhost:8080/api/v1/backups/report \
  -H "Content-Type: application/json" \
  -d @docs-internal/fixtures/backup_report_sample.json

# 4. Verificar lectura
curl -H "Authorization: Bearer $JWT" \
  http://localhost:8080/api/v1/backups/dashboard | jq '.totalJobs'
# Esperado: >= 1

# 5. Smoke test del agente
docker compose -f deploy/docker-compose.yml logs backup-monitor | grep -E "Reported|SUCCESS"
```

Si los 5 pasos pasan verde, el módulo está sano. Si falla cualquiera, **bloquear el merge** hasta resolver.

> 📌 TODO: crear `docs-internal/fixtures/backup_report_sample.json` la primera vez que se haga este smoke test.

---

## 7. Decisiones tomadas y pendientes

- ✅ **Decidido**: V38 se preserva intacto en el nuevo baseline (no se renombra, no se mueve).
- ✅ **Decidido**: paquete Java del módulo se mantiene en `com.blackwolf.backend.*` durante Sprint 1-2 mientras el resto del repo migra a `io.mythonos.api.*`.
- ✅ **Decidido**: UI accesible bajo `/admin/backups` (además del actual `/infrastructure` si conviene mantenerlo temporalmente). Estilo violeta Mythonos sí, flujos no.
- ⏳ **Pendiente**: extraer `NotificationService` minimal cuando se borre el resto de `AlertService` (Sprint 3-4).
- ⏳ **Pendiente**: crear test de integración E2E del módulo (Sprint 1 — bloqueante de cualquier cambio posterior).
- ⏳ **Pendiente**: validar con el equipo interno usuario que la nueva ruta `/admin/backups` les vale.
