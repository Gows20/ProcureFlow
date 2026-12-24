package com.procureflow.controller;

import com.procureflow.model.AuditLog;
import com.procureflow.repository.AuditLogRepository;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/audit-logs")
public class AuditLogController {
    private final AuditLogRepository repository;

    public AuditLogController(AuditLogRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<AuditLog> getAll() {
        return repository.findAllByOrderByCreatedAtDesc();
    }

    @GetMapping("/entity/{entityType}/{entityId}")
    public List<AuditLog> getByEntity(@PathVariable String entityType,
                                      @PathVariable Long entityId) {
        return repository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc(entityType, entityId);
    }
}
