package com.blackwolf.backend.service;

import com.blackwolf.backend.dto.AlertDTOs.*;
import com.blackwolf.backend.model.AlertConfiguration;
import com.blackwolf.backend.model.AlertHistory;
import com.blackwolf.backend.model.BackupStatus;
import com.blackwolf.backend.model.Company;
import com.blackwolf.backend.repository.AlertConfigurationRepository;
import com.blackwolf.backend.repository.AlertHistoryRepository;
import com.blackwolf.backend.repository.CompanyRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * AlertService trimmed for Mythonos: SOC-specific paths removed.
 * Critical contract preserved: {@link #sendBackupFailureAlert(BackupStatus)} is
 * used by the backups module (see docs-internal/MYTHONOS_LEGACY_BACKUPS.md).
 */
@Service
public class AlertService {

    private static final Logger log = LoggerFactory.getLogger(AlertService.class);

    @Autowired
    private AlertConfigurationRepository configRepository;

    @Autowired
    private AlertHistoryRepository historyRepository;

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Autowired
    private CompanyRepository companyRepository;

    @Value("${alerts.from-email:alerts@mythonos.io}")
    private String fromEmail;

    @Value("${alerts.global-slack-webhook:}")
    private String globalSlackWebhook;

    @Value("${alerts.global-slack-enabled:false}")
    private boolean globalSlackEnabled;

    private final RestTemplate restTemplate = new RestTemplate();

    public List<AlertConfiguration> listByCompany(String companyId) {
        return configRepository.findByCompanyId(companyId);
    }

    public List<AlertHistory> getHistory(String companyId) {
        return historyRepository.findByCompanyIdOrderBySentAtDesc(companyId);
    }

    public AlertConfiguration createConfig(String companyId, CreateAlertConfigRequest request) {
        AlertConfiguration config = new AlertConfiguration();
        config.setId(UUID.randomUUID().toString());
        config.setCompanyId(companyId);
        config.setAlertType(request.getAlertType());
        config.setDestination(request.getDestination());
        config.setMinSeverity(request.getMinSeverity() != null ? request.getMinSeverity() : 7);
        config.setActive(true);
        config.setCreatedAt(LocalDateTime.now());
        return configRepository.save(config);
    }

    public AlertConfiguration updateConfig(String id, UpdateAlertConfigRequest request) {
        AlertConfiguration config = configRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Alert config not found"));
        if (request.getDestination() != null) config.setDestination(request.getDestination());
        if (request.getMinSeverity() != null) config.setMinSeverity(request.getMinSeverity());
        if (request.getIsActive() != null) config.setActive(request.getIsActive());
        return configRepository.save(config);
    }

    public void deleteConfig(String id) {
        configRepository.deleteById(id);
    }

    private void sendEmail(String to, String subject, String body) {
        if (mailSender == null) {
            log.warn("Mail sender not configured, skipping email to {}", to);
            return;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromEmail, "Mythonos");
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(renderHtml(subject, body), true);
            mailSender.send(message);
            log.info("Email alert sent to {}", to);
        } catch (Exception e) {
            log.error("Failed to send email to {}: {}", to, e.getMessage());
            throw new RuntimeException("Email send failed", e);
        }
    }

    private void sendSlack(String webhookUrl, String subject, String message) {
        try {
            Map<String, String> payload = Map.of("text", "*" + subject + "*\n" + message);
            restTemplate.postForEntity(webhookUrl, payload, String.class);
            log.info("Slack alert sent");
        } catch (Exception e) {
            log.error("Slack webhook failed: {}", e.getMessage());
            throw e;
        }
    }

    /**
     * BACKUP MODULE CONTRACT — DO NOT BREAK.
     * Called by {@link BackupMonitorService} on FAILED or STALE backup status.
     * See docs-internal/MYTHONOS_LEGACY_BACKUPS.md §4.1.
     */
    public void sendBackupFailureAlert(BackupStatus backup) {
        String companyName = getCompanyName(backup.getCompanyId());

        String subject = "[Mythonos] BACKUP " + backup.getStatus() + ": " + backup.getJobName() + " on " + backup.getClientHost();
        String message = String.format("""
                Backup Alert
                ─────────────────────────
                Host: %s
                Job: %s
                Status: %s
                Type: %s
                Target: %s
                Error: %s
                Time: %s
                ─────────────────────────
                Mythonos - Backup Monitor
                """,
                backup.getClientHost(), backup.getJobName(), backup.getStatus(),
                backup.getBackupType(), backup.getTarget(),
                backup.getErrorMessage() != null ? backup.getErrorMessage() : "N/A",
                backup.getReportedAt());

        // Per-company alerts (severity 9 for backup failures)
        List<AlertConfiguration> configs = configRepository.findByCompanyIdAndIsActiveTrue(backup.getCompanyId());
        for (AlertConfiguration config : configs) {
            if (9 >= config.getMinSeverity()) {
                try {
                    switch (config.getAlertType()) {
                        case "email" -> sendEmail(config.getDestination(), subject, message);
                        case "slack" -> sendSlack(config.getDestination(), subject, message);
                    }
                    saveHistory(backup.getCompanyId(), config, null, null, subject, message, "sent");
                } catch (Exception e) {
                    log.error("Failed to send backup alert: {}", e.getMessage());
                    saveHistory(backup.getCompanyId(), config, null, null, subject, message, "failed");
                }
            }
        }

        // Global Slack
        if (globalSlackEnabled && globalSlackWebhook != null && !globalSlackWebhook.isBlank()) {
            String emoji = "FAILED".equals(backup.getStatus()) ? ":red_circle:" : ":warning:";
            String text = String.format("""
                    %s *BACKUP %s*
                    *Company:* %s
                    *Host:* `%s`
                    *Job:* %s
                    *Error:* %s""",
                    emoji, backup.getStatus(), companyName,
                    backup.getClientHost(), backup.getJobName(),
                    backup.getErrorMessage() != null ? backup.getErrorMessage() : "N/A");
            try {
                Map<String, String> payload = Map.of("text", text);
                restTemplate.postForEntity(globalSlackWebhook, payload, String.class);
            } catch (Exception e) {
                log.error("Global Slack backup alert failed: {}", e.getMessage());
            }
        }
    }

    private String getCompanyName(String companyId) {
        return companyRepository.findById(companyId)
                .map(Company::getCompanyName)
                .orElse("Unknown Company");
    }

    private void saveHistory(String companyId, AlertConfiguration config, String threatId, String incidentId, String subject, String message, String status) {
        AlertHistory h = new AlertHistory();
        h.setId(UUID.randomUUID().toString());
        h.setCompanyId(companyId);
        h.setAlertConfigId(config.getId());
        h.setThreatEventId(threatId);
        h.setIncidentId(incidentId);
        h.setAlertType(config.getAlertType());
        h.setDestination(config.getDestination());
        h.setSubject(subject);
        h.setMessage(message);
        h.setStatus(status);
        h.setSentAt(LocalDateTime.now());
        historyRepository.save(h);
    }

    private String renderHtml(String subject, String body) {
        String safeBody = body == null ? "" : body
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\n", "<br/>");
        return """
                <!doctype html><html><body style="font-family:Inter,Arial,sans-serif;background:#0f0a1a;color:#eee;padding:24px;">
                <div style="max-width:600px;margin:0 auto;background:#1a1230;border-radius:12px;padding:24px;border-left:4px solid #6B46C1;">
                <h2 style="color:#A78BFA;margin:0 0 16px 0;">%s</h2>
                <div style="font-family:'JetBrains Mono',monospace;font-size:13px;line-height:1.6;">%s</div>
                <hr style="border:0;border-top:1px solid #2d1f4a;margin:24px 0;"/>
                <p style="font-size:11px;color:#888;margin:0;">Mythonos — AI Security Platform</p>
                </div></body></html>
                """.formatted(subject, safeBody);
    }
}
