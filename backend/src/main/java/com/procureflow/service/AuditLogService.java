package com.procureflow.service;

import com.procureflow.model.AuditLog;
import com.procureflow.repository.AuditLogRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class AuditLogService {
    private final AuditLogRepository repository;

    public AuditLogService(AuditLogRepository repository) {
        this.repository = repository;
    }

    public void log(String actor, String action, String entityType, Long entityId,
                    String details, String ipAddress) {
        String safeActor = (actor == null || actor.isBlank()) ? "SYSTEM" : actor;
        repository.save(new AuditLog(safeActor, action, entityType, entityId, details, ipAddress));
    }

    public void logCurrentUser(String action, String entityType, Long entityId,
                               String details, String ipAddress) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String actor = authentication != null && authentication.isAuthenticated()
                ? authentication.getName() : "SYSTEM";
        log(actor, action, entityType, entityId, details, ipAddress);
    }
}
