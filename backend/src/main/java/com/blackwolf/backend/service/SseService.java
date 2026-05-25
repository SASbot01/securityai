package com.blackwolf.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Server-Sent Events fan-out. Generic event types; consumers (UI) decide what to render.
 * Trimmed from BlackWolf SOC: removed Threat/Incident-typed helpers in favour of
 * {@link #emit(String, String, Object)} which carries arbitrary payloads (traces,
 * findings, scan progress, backup status, etc.).
 */
@Service
public class SseService {

    private static final Logger log = LoggerFactory.getLogger(SseService.class);
    private static final long SSE_TIMEOUT = 300_000L;

    private final Map<String, CopyOnWriteArrayList<SseEmitter>> companyEmitters = new ConcurrentHashMap<>();
    private final CopyOnWriteArrayList<SseEmitter> globalEmitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe(String companyId) {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT);

        CopyOnWriteArrayList<SseEmitter> emitters = companyEmitters
                .computeIfAbsent(companyId, k -> new CopyOnWriteArrayList<>());
        emitters.add(emitter);

        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("message", "SSE connected", "companyId", companyId)));
        } catch (IOException e) {
            emitters.remove(emitter);
        }

        log.debug("SSE client subscribed for company {}", companyId);
        return emitter;
    }

    public SseEmitter subscribeGlobal() {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT);
        globalEmitters.add(emitter);

        emitter.onCompletion(() -> globalEmitters.remove(emitter));
        emitter.onTimeout(() -> globalEmitters.remove(emitter));
        emitter.onError(e -> globalEmitters.remove(emitter));

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("message", "Global SSE connected")));
        } catch (IOException e) {
            globalEmitters.remove(emitter);
        }
        return emitter;
    }

    /**
     * Generic emit: send an event to a specific tenant + global listeners.
     */
    public void emit(String companyId, String eventName, Object payload) {
        sendToCompany(companyId, eventName, payload);
        sendToGlobal(eventName, payload);
    }

    public void emitAlert(String companyId, String alertType, String message) {
        Map<String, Object> data = Map.of(
                "alertType", alertType,
                "message", message,
                "companyId", companyId
        );
        sendToCompany(companyId, "alert", data);
        sendToGlobal("alert", data);
    }

    public void emitDashboardUpdate(String companyId) {
        sendToCompany(companyId, "dashboard_update", Map.of("companyId", companyId));
    }

    private void sendToCompany(String companyId, String eventName, Object data) {
        CopyOnWriteArrayList<SseEmitter> emitters = companyEmitters.get(companyId);
        if (emitters == null || emitters.isEmpty()) return;

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name(eventName).data(data));
            } catch (IOException e) {
                emitters.remove(emitter);
            }
        }
    }

    private void sendToGlobal(String eventName, Object data) {
        for (SseEmitter emitter : globalEmitters) {
            try {
                emitter.send(SseEmitter.event().name(eventName).data(data));
            } catch (IOException e) {
                globalEmitters.remove(emitter);
            }
        }
    }
}
