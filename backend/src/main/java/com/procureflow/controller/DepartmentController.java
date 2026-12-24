package com.procureflow.controller;

import com.procureflow.model.Department;
import com.procureflow.repository.DepartmentRepository;
import com.procureflow.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/departments")
public class DepartmentController {
    private final DepartmentRepository repo;
    private final AuditLogService auditLogService;

    public DepartmentController(DepartmentRepository repo, AuditLogService auditLogService) {
        this.repo = repo;
        this.auditLogService = auditLogService;
    }

    @GetMapping public List<Department> all() { return repo.findAll(); }

    @PostMapping
    public Department create(@Valid @RequestBody Department d, HttpServletRequest request) {
        Department saved = repo.save(d);
        auditLogService.logCurrentUser("CREATE", "DEPARTMENT", saved.getId(), "Created department: " + saved.getName(), request.getRemoteAddr());
        return saved;
    }

    @PutMapping("/{id}")
    public Department update(@PathVariable Long id, @Valid @RequestBody Department d, HttpServletRequest request) {
        Department x = repo.findById(id).orElseThrow();
        x.setName(d.getName());
        x.setDescription(d.getDescription());
        Department saved = repo.save(x);
        auditLogService.logCurrentUser("UPDATE", "DEPARTMENT", saved.getId(), "Updated department: " + saved.getName(), request.getRemoteAddr());
        return saved;
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id, HttpServletRequest request) {
        Department existing = repo.findById(id).orElseThrow();
        repo.deleteById(id);
        auditLogService.logCurrentUser("DELETE", "DEPARTMENT", id, "Deleted department: " + existing.getName(), request.getRemoteAddr());
    }
}
