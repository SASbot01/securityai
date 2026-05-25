-- ============================================================================
-- MYTHONOS BASELINE V100
-- ============================================================================
-- Esquema base de la plataforma Mythonos (Discover / Forge / Guard / Compliance).
-- Corre DESPUÉS de V38__infrastructure_monitoring.sql (preservado por excepción
-- backups, ver docs-internal/MYTHONOS_LEGACY_BACKUPS.md).
--
-- Convenciones:
--   - Multi-tenancy obligatorio: toda tabla de dominio incluye tenant_id.
--   - PKs: UUIDv4 en CHAR(36) por simplicidad de portabilidad.
--   - Timestamps: TIMESTAMP NULL por defecto NOW() en created_at.
--   - JSON: columnas JSON para payloads dinámicos (tools_called, policy_decisions, etc.).
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================================
-- IDENTIDAD Y TENANCY
-- ============================================================================

CREATE TABLE IF NOT EXISTS tenants (
    id              CHAR(36)        NOT NULL,
    name            VARCHAR(200)    NOT NULL,
    slug            VARCHAR(80)     NOT NULL,
    plan            VARCHAR(50)     NOT NULL DEFAULT 'trial',
    eu_ai_act_role  VARCHAR(50)     NULL COMMENT 'provider|deployer|importer|distributor',
    status          VARCHAR(30)     NOT NULL DEFAULT 'active',
    trial_ends_at   TIMESTAMP       NULL,
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP       NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_tenants_slug (slug),
    KEY idx_tenants_plan (plan),
    KEY idx_tenants_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
    id               CHAR(36)       NOT NULL,
    tenant_id        CHAR(36)       NOT NULL,
    email            VARCHAR(254)   NOT NULL,
    password_hash    VARCHAR(255)   NULL,
    full_name        VARCHAR(200)   NULL,
    role             VARCHAR(50)    NOT NULL DEFAULT 'member',
    mfa_enabled      BOOLEAN        NOT NULL DEFAULT FALSE,
    mfa_secret       VARCHAR(255)   NULL,
    sso_subject      VARCHAR(255)   NULL COMMENT 'Subject from OIDC/SAML if SSO',
    status           VARCHAR(30)    NOT NULL DEFAULT 'active',
    last_login_at    TIMESTAMP      NULL,
    created_at       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP      NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_tenant_email (tenant_id, email),
    KEY idx_users_tenant (tenant_id),
    KEY idx_users_role (role),
    CONSTRAINT fk_users_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roles (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NULL COMMENT 'NULL = built-in role',
    name            VARCHAR(80)     NOT NULL,
    description     VARCHAR(500)    NULL,
    permissions     JSON            NOT NULL COMMENT 'Array of permission strings',
    is_builtin      BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_roles_tenant_name (tenant_id, name),
    KEY idx_roles_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_roles (
    user_id     CHAR(36)    NOT NULL,
    role_id     CHAR(36)    NOT NULL,
    assigned_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_keys (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    name            VARCHAR(200)    NOT NULL,
    hashed_key      VARCHAR(255)    NOT NULL,
    prefix          VARCHAR(16)     NOT NULL COMMENT 'First chars for UI display',
    scopes          JSON            NOT NULL,
    created_by      CHAR(36)        NULL,
    last_used_at    TIMESTAMP       NULL,
    expires_at      TIMESTAMP       NULL,
    revoked_at      TIMESTAMP       NULL,
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_api_keys_hashed (hashed_key),
    KEY idx_api_keys_tenant (tenant_id),
    KEY idx_api_keys_prefix (prefix),
    CONSTRAINT fk_api_keys_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id           CHAR(36)    NOT NULL,
    user_id      CHAR(36)    NOT NULL,
    token_hash   VARCHAR(255) NOT NULL,
    issued_at    TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at   TIMESTAMP   NOT NULL,
    revoked_at   TIMESTAMP   NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_refresh_token_hash (token_hash),
    KEY idx_refresh_user (user_id),
    CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sso_configurations (
    id            CHAR(36)     NOT NULL,
    tenant_id     CHAR(36)     NOT NULL,
    provider      VARCHAR(40)  NOT NULL COMMENT 'saml|oidc',
    name          VARCHAR(200) NOT NULL,
    config        JSON         NOT NULL,
    enabled       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_sso_tenant (tenant_id),
    CONSTRAINT fk_sso_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- AUDIT TRAIL (hash-chain inmutable)
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_log (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    tenant_id     CHAR(36)     NULL,
    actor_user_id CHAR(36)     NULL,
    actor_api_key CHAR(36)     NULL,
    action        VARCHAR(120) NOT NULL,
    resource_type VARCHAR(80)  NULL,
    resource_id   VARCHAR(120) NULL,
    payload       JSON         NULL,
    ip_address    VARCHAR(45)  NULL,
    user_agent    VARCHAR(500) NULL,
    prev_hash     CHAR(64)     NULL COMMENT 'SHA-256 of previous row, for tamper-evidence',
    row_hash      CHAR(64)     NOT NULL,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_audit_tenant_time (tenant_id, created_at),
    KEY idx_audit_action (action),
    KEY idx_audit_resource (resource_type, resource_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- DISCOVER (AI-SPM)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_assets (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    type            VARCHAR(40)     NOT NULL COMMENT 'model|agent|dataset|api_key|prompt|rag_index',
    provider        VARCHAR(80)     NULL COMMENT 'openai|anthropic|bedrock|vertex|azure|huggingface|custom',
    name            VARCHAR(255)    NOT NULL,
    location        VARCHAR(500)    NULL COMMENT 'ARN, URL, repo path, etc.',
    metadata        JSON            NULL,
    risk_score      TINYINT UNSIGNED NULL COMMENT '0-100',
    eu_ai_act_tier  VARCHAR(40)     NULL COMMENT 'prohibited|high|limited|minimal',
    discovered_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at    TIMESTAMP       NULL,
    deleted_at      TIMESTAMP       NULL,
    PRIMARY KEY (id),
    KEY idx_ai_assets_tenant (tenant_id),
    KEY idx_ai_assets_type (type),
    KEY idx_ai_assets_provider (provider),
    KEY idx_ai_assets_risk (risk_score),
    KEY idx_ai_assets_tier (eu_ai_act_tier),
    CONSTRAINT fk_ai_assets_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS asset_scans (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    source          VARCHAR(80)     NOT NULL COMMENT 'cloud|code|network|saas|huggingface',
    config          JSON            NULL,
    status          VARCHAR(30)     NOT NULL DEFAULT 'pending',
    started_at      TIMESTAMP       NULL,
    finished_at     TIMESTAMP       NULL,
    assets_found    INT             NOT NULL DEFAULT 0,
    error_message   TEXT            NULL,
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_asset_scans_tenant_time (tenant_id, started_at),
    KEY idx_asset_scans_status (status),
    CONSTRAINT fk_asset_scans_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- FORGE (Continuous Red Team)
-- ============================================================================

CREATE TABLE IF NOT EXISTS campaigns (
    id                CHAR(36)      NOT NULL,
    tenant_id         CHAR(36)      NOT NULL,
    target_asset_id   CHAR(36)      NULL,
    name              VARCHAR(200)  NOT NULL,
    framework         VARCHAR(40)   NOT NULL COMMENT 'pyrit|garak|promptfoo|deepteam|inspect|custom',
    suites            JSON          NOT NULL COMMENT 'Array of suite ids: jailbreaks, prompt_injection, pii_extract, etc.',
    config            JSON          NULL,
    status            VARCHAR(30)   NOT NULL DEFAULT 'pending',
    started_at        TIMESTAMP     NULL,
    finished_at       TIMESTAMP     NULL,
    findings_count    INT           NOT NULL DEFAULT 0,
    created_by        CHAR(36)      NULL,
    created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_campaigns_tenant_time (tenant_id, started_at),
    KEY idx_campaigns_status (status),
    KEY idx_campaigns_target (target_asset_id),
    CONSTRAINT fk_campaigns_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_campaigns_target FOREIGN KEY (target_asset_id) REFERENCES ai_assets(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS findings (
    id                  CHAR(36)      NOT NULL,
    campaign_id         CHAR(36)      NOT NULL,
    tenant_id           CHAR(36)      NOT NULL,
    severity            VARCHAR(20)   NOT NULL COMMENT 'critical|high|medium|low|info',
    category            VARCHAR(80)   NOT NULL,
    title               VARCHAR(300)  NOT NULL,
    description         TEXT          NULL,
    atlas_technique     VARCHAR(40)   NULL COMMENT 'MITRE ATLAS technique id (e.g. AML.T0051)',
    owasp_llm_id        VARCHAR(20)   NULL COMMENT 'OWASP LLM Top 10 (e.g. LLM01)',
    owasp_agentic_id    VARCHAR(20)   NULL COMMENT 'OWASP Agentic AI Top 10',
    prompt_hash         CHAR(64)      NULL,
    response_hash       CHAR(64)      NULL,
    evidence_blob_id    VARCHAR(200)  NULL COMMENT 'MinIO object key',
    status              VARCHAR(30)   NOT NULL DEFAULT 'open' COMMENT 'open|acknowledged|mitigated|closed|false_positive',
    remediation_notes   TEXT          NULL,
    created_at          TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP     NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_findings_campaign (campaign_id),
    KEY idx_findings_tenant_sev (tenant_id, severity),
    KEY idx_findings_atlas (atlas_technique),
    KEY idx_findings_owasp_llm (owasp_llm_id),
    KEY idx_findings_status (status),
    CONSTRAINT fk_findings_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
    CONSTRAINT fk_findings_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- GUARD (Runtime Protection)
-- ============================================================================

CREATE TABLE IF NOT EXISTS agents (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    name            VARCHAR(200)    NOT NULL,
    model           VARCHAR(120)    NOT NULL,
    version         VARCHAR(40)     NULL,
    provider        VARCHAR(80)     NULL,
    probe_id        VARCHAR(80)     NULL,
    metadata        JSON            NULL,
    status          VARCHAR(30)     NOT NULL DEFAULT 'active',
    registered_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at    TIMESTAMP       NULL,
    PRIMARY KEY (id),
    KEY idx_agents_tenant (tenant_id),
    KEY idx_agents_status (status),
    KEY idx_agents_probe (probe_id),
    CONSTRAINT fk_agents_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS traces (
    id                 CHAR(36)       NOT NULL,
    tenant_id          CHAR(36)       NOT NULL,
    agent_id           CHAR(36)       NULL,
    span_id            VARCHAR(40)    NOT NULL,
    parent_span_id     VARCHAR(40)    NULL,
    trace_id           VARCHAR(40)    NULL,
    type               VARCHAR(40)    NOT NULL COMMENT 'completion|tool_call|resource_read|prompt_get',
    prompt_hash        CHAR(64)       NULL,
    response_hash      CHAR(64)       NULL,
    prompt_ciphertext  MEDIUMBLOB     NULL,
    response_ciphertext MEDIUMBLOB    NULL,
    tools_called       JSON           NULL,
    latency_ms         INT            NULL,
    tokens_in          INT            NULL,
    tokens_out         INT            NULL,
    policy_decisions   JSON           NULL,
    started_at         TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_traces_tenant_time (tenant_id, started_at),
    KEY idx_traces_agent_time (agent_id, started_at),
    KEY idx_traces_span (span_id),
    KEY idx_traces_trace (trace_id),
    KEY idx_traces_type (type),
    CONSTRAINT fk_traces_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_traces_agent FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS policies (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    name            VARCHAR(200)    NOT NULL,
    description     VARCHAR(500)    NULL,
    rego_module     LONGTEXT        NOT NULL,
    enabled         BOOLEAN         NOT NULL DEFAULT TRUE,
    version         INT             NOT NULL DEFAULT 1,
    created_by      CHAR(36)        NULL,
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP       NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_policies_tenant_name_version (tenant_id, name, version),
    KEY idx_policies_tenant (tenant_id),
    KEY idx_policies_enabled (enabled),
    CONSTRAINT fk_policies_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incidents (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    agent_id        CHAR(36)        NULL,
    trace_id        CHAR(36)        NULL,
    severity        VARCHAR(20)     NOT NULL,
    title           VARCHAR(300)    NOT NULL,
    description     TEXT            NULL,
    status          VARCHAR(30)     NOT NULL DEFAULT 'open',
    assigned_to     CHAR(36)        NULL,
    acknowledged_at TIMESTAMP       NULL,
    resolved_at     TIMESTAMP       NULL,
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_incidents_tenant_time (tenant_id, created_at),
    KEY idx_incidents_severity (severity),
    KEY idx_incidents_status (status),
    KEY idx_incidents_agent (agent_id),
    CONSTRAINT fk_incidents_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_incidents_agent FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE SET NULL,
    CONSTRAINT fk_incidents_trace FOREIGN KEY (trace_id) REFERENCES traces(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- COMPLIANCE
-- ============================================================================

CREATE TABLE IF NOT EXISTS controls (
    id              CHAR(36)        NOT NULL,
    framework       VARCHAR(40)     NOT NULL COMMENT 'eu_ai_act|iso_42001|iso_23894|nist_ai_rmf|owasp_llm|owasp_agentic|mitre_atlas|soc2|hipaa|dora',
    control_id      VARCHAR(80)     NOT NULL COMMENT 'e.g. Article-9, AC-1, LLM01',
    title           VARCHAR(300)    NOT NULL,
    description     TEXT            NULL,
    category        VARCHAR(80)     NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_controls_framework_id (framework, control_id),
    KEY idx_controls_framework (framework)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS control_evidence (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    control_id      CHAR(36)        NOT NULL,
    source_type     VARCHAR(40)     NOT NULL COMMENT 'finding|trace|policy|manual',
    source_id       VARCHAR(80)     NULL,
    evidence_blob_id VARCHAR(200)   NULL,
    notes           TEXT            NULL,
    attested_by     CHAR(36)        NULL,
    attested_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_evidence_tenant_control (tenant_id, control_id),
    KEY idx_evidence_source (source_type, source_id),
    CONSTRAINT fk_evidence_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_control FOREIGN KEY (control_id) REFERENCES controls(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reports (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    framework       VARCHAR(40)     NOT NULL,
    period_start    DATE            NOT NULL,
    period_end      DATE            NOT NULL,
    summary         JSON            NULL,
    pdf_blob_id     VARCHAR(200)    NULL,
    generated_by    CHAR(36)        NULL,
    generated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_reports_tenant_time (tenant_id, generated_at),
    KEY idx_reports_framework (framework),
    CONSTRAINT fk_reports_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- BILLING (Stripe)
-- ============================================================================

CREATE TABLE IF NOT EXISTS subscriptions (
    id                CHAR(36)      NOT NULL,
    tenant_id         CHAR(36)      NOT NULL,
    stripe_customer_id VARCHAR(120) NULL,
    stripe_sub_id     VARCHAR(120)  NULL,
    plan              VARCHAR(40)   NOT NULL COMMENT 'starter|growth|platform|enterprise',
    status            VARCHAR(30)   NOT NULL DEFAULT 'trialing',
    mrr_eur           DECIMAL(10,2) NULL,
    trial_ends_at     TIMESTAMP     NULL,
    current_period_end TIMESTAMP    NULL,
    cancelled_at      TIMESTAMP     NULL,
    created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP     NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_subs_tenant (tenant_id),
    UNIQUE KEY uk_subs_stripe (stripe_sub_id),
    KEY idx_subs_status (status),
    CONSTRAINT fk_subs_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usage_events (
    id          BIGINT         NOT NULL AUTO_INCREMENT,
    tenant_id   CHAR(36)       NOT NULL,
    metric      VARCHAR(80)    NOT NULL COMMENT 'agents_active|forge_campaigns|compliance_reports|traces_ingested',
    qty         DECIMAL(18,4)  NOT NULL,
    ts          TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reported_to_stripe_at TIMESTAMP NULL,
    PRIMARY KEY (id),
    KEY idx_usage_tenant_metric_ts (tenant_id, metric, ts),
    CONSTRAINT fk_usage_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- INTEGRATIONS / CONNECTORS
-- ============================================================================

CREATE TABLE IF NOT EXISTS connectors (
    id              CHAR(36)        NOT NULL,
    tenant_id       CHAR(36)        NOT NULL,
    kind            VARCHAR(80)     NOT NULL COMMENT 'openai|anthropic|bedrock|vertex|azure_openai|cohere|mistral|groq|huggingface|github|gitlab|aws|gcp|azure|m365|slack|notion|okta|entra|...',
    name            VARCHAR(200)    NOT NULL,
    config          JSON            NOT NULL COMMENT 'kind-specific config; secrets stored as references',
    secret_ref      VARCHAR(200)    NULL COMMENT 'Vault/Doppler reference',
    enabled         BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP       NULL ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_connectors_tenant (tenant_id),
    KEY idx_connectors_kind (kind),
    CONSTRAINT fk_connectors_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
