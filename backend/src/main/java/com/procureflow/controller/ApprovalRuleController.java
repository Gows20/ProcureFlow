

package com.procureflow.controller;

import com.procureflow.model.ApprovalRule;
import com.procureflow.repository.ApprovalRuleRepository;
import com.procureflow.repository.DepartmentRepository;
import com.procureflow.repository.AppUserRepository;
import com.procureflow.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/approval-rules")
public class ApprovalRuleController {

    private final ApprovalRuleRepository repo;
    private final DepartmentRepository departmentRepo;
    private final AppUserRepository userRepo;
    private final AuditLogService auditLogService;

    public ApprovalRuleController(
        ApprovalRuleRepository repo,
        DepartmentRepository departmentRepo,
        AppUserRepository userRepo,
        AuditLogService auditLogService
    ) {
        this.repo = repo;
        this.departmentRepo = departmentRepo;
        this.userRepo = userRepo;
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public List<ApprovalRule> getAll() {
        return repo.findAll();
    }

    @GetMapping("/department/{departmentId}")
    public List<ApprovalRule> getByDepartment(
        @PathVariable Long departmentId
    ) {
        return repo.findByDepartmentId(departmentId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApprovalRule create(@Valid @RequestBody ApprovalRule rule, HttpServletRequest request) {

        if (rule.getDepartment() == null ||
            rule.getDepartment().getId() == null ||
            !departmentRepo.existsById(rule.getDepartment().getId())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Valid department is required"
            );
        }

        if (rule.getApprover() == null ||
            rule.getApprover().getId() == null ||
            !userRepo.existsById(rule.getApprover().getId())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Valid approver is required"
            );
        }

        validateAmounts(rule);

        ApprovalRule saved = repo.save(rule);
        auditLogService.logCurrentUser("CREATE", "APPROVAL_RULE", saved.getId(), "Created approval rule at level " + saved.getApprovalLevel(), request.getRemoteAddr());
        return saved;
    }

    @PutMapping("/{id}")
    public ApprovalRule update(
        @PathVariable Long id,
        @Valid @RequestBody ApprovalRule rule,
        HttpServletRequest request
    ) {
        ApprovalRule existing = repo.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Approval rule not found"
            ));

        if (rule.getDepartment() == null ||
            rule.getDepartment().getId() == null ||
            !departmentRepo.existsById(rule.getDepartment().getId())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Valid department is required"
            );
        }

        if (rule.getApprover() == null ||
            rule.getApprover().getId() == null ||
            !userRepo.existsById(rule.getApprover().getId())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Valid approver is required"
            );
        }

        validateAmounts(rule);

        existing.setDepartment(rule.getDepartment());
        existing.setApprover(rule.getApprover());
        existing.setApprovalLevel(rule.getApprovalLevel());
        existing.setMinimumAmount(rule.getMinimumAmount());
        existing.setMaximumAmount(rule.getMaximumAmount());
        existing.setStatus(rule.getStatus());

        ApprovalRule saved = repo.save(existing);
        auditLogService.logCurrentUser("UPDATE", "APPROVAL_RULE", saved.getId(), "Updated approval rule at level " + saved.getApprovalLevel(), request.getRemoteAddr());
        return saved;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, HttpServletRequest request) {
        if (!repo.existsById(id)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Approval rule not found"
            );
        }

        repo.deleteById(id);
        auditLogService.logCurrentUser("DELETE", "APPROVAL_RULE", id, "Deleted approval rule", request.getRemoteAddr());
    }

    private void validateAmounts(ApprovalRule rule) {
        if (rule.getApprovalLevel() == null ||
            rule.getApprovalLevel() < 1) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Approval level must be at least 1"
            );
        }

        if (rule.getMinimumAmount() != null &&
            rule.getMinimumAmount().signum() < 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Minimum amount cannot be negative"
            );
        }

        if (rule.getMaximumAmount() != null &&
            rule.getMaximumAmount().signum() < 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Maximum amount cannot be negative"
            );
        }

        if (rule.getMinimumAmount() != null &&
            rule.getMaximumAmount() != null &&
            rule.getMinimumAmount().compareTo(
                rule.getMaximumAmount()) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Minimum amount cannot exceed maximum amount"
            );
        }
    }
}
