
package com.procureflow.controller;

import com.procureflow.model.Requisition;
import com.procureflow.model.WorkflowHistory;
import com.procureflow.repository.RequisitionRepository;
import com.procureflow.repository.WorkflowHistoryRepository;
import com.procureflow.service.WorkflowService;
import com.procureflow.service.AuditLogService;
import com.procureflow.service.NotificationService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/requisitions")
public class RequisitionController {

    private final RequisitionRepository repo;
    private final WorkflowService workflowService;
    private final WorkflowHistoryRepository historyRepository;
    private final AuditLogService auditLogService;
    private final NotificationService notificationService;

    public RequisitionController(
        RequisitionRepository repo,
        WorkflowService workflowService,
        WorkflowHistoryRepository historyRepository,
        AuditLogService auditLogService,
        NotificationService notificationService
    ) {
        this.repo = repo;
        this.workflowService = workflowService;
        this.historyRepository = historyRepository;
        this.auditLogService = auditLogService;
        this.notificationService = notificationService;
    }

    @GetMapping
    public List<Requisition> all() {
        return repo.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Requisition create(
        @Valid @RequestBody Requisition r,
        Authentication authentication,
        HttpServletRequest request
    ) {
        String requester = authentication.getName();

        r.setStatus("PENDING");
        r.setRequestedBy(requester);

        workflowService.startWorkflow(r);

        Requisition saved = repo.save(r);

        historyRepository.save(
            new WorkflowHistory(
                saved.getId(),
                saved.getItemName(),
                "SUBMITTED",
                null,
                saved.getStatus(),
                requester,
                saved.getWorkflowStatus()
            )
        );

        auditLogService.logCurrentUser(
            "CREATE",
            "REQUISITION",
            saved.getId(),
            "Submitted requisition: " + saved.getItemName(),
            request.getRemoteAddr()
        );

        // Notify requester
        sendNotification(
            requester,
            "Requisition Submitted",
            "Your requisition for " + saved.getItemName()
                + " has been submitted. Status: "
                + saved.getStatus(),
            "REQUISITION",
            saved.getId()
        );

        // Notify assigned approver
        if ("PENDING".equals(saved.getStatus())) {
            sendNotification(
                saved.getCurrentApprover(),
                "Approval Required",
                "A new requisition requires your approval: "
                    + saved.getItemName(),
                "APPROVAL",
                saved.getId()
            );
        }

        // Notify requester if workflow has an exception
        if ("EXCEPTION".equals(saved.getStatus())) {
            sendNotification(
                requester,
                "Requisition Requires Attention",
                "Your requisition for " + saved.getItemName()
                    + " could not enter the approval workflow. Reason: "
                    + saved.getWorkflowStatus(),
                "WARNING",
                saved.getId()
            );
        }

        return saved;
    }

    @PutMapping("/{id}/approve")
    public Requisition approve(
        @PathVariable Long id,
        Authentication authentication,
        HttpServletRequest request
    ) {
        Requisition r = getRequisition(id);

        checkAssignedApprover(r, authentication);

        if (!"PENDING".equals(r.getStatus())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "This requisition is not awaiting approval"
            );
        }

        String approver = authentication.getName();
        String oldStatus = r.getStatus();
        Integer oldLevel = r.getCurrentApprovalLevel();

        workflowService.moveToNextLevel(r);

        if ("APPROVED".equals(r.getStatus())) {
            r.setProcessedBy(approver);
        }

        Requisition saved = repo.save(r);

        historyRepository.save(
            new WorkflowHistory(
                saved.getId(),
                saved.getItemName(),
                "APPROVED_LEVEL_" + oldLevel,
                oldStatus,
                saved.getStatus(),
                approver,
                "Approval decision recorded"
            )
        );

        auditLogService.logCurrentUser(
            "APPROVE",
            "REQUISITION",
            saved.getId(),
            "Approved level " + oldLevel
                + "; status: " + saved.getStatus(),
            request.getRemoteAddr()
        );

        // Notify requester about the approval
        sendNotification(
            saved.getRequestedBy(),
            "Requisition Approved",
            "Your requisition for " + saved.getItemName()
                + " has been approved at level " + oldLevel
                + ". Current status: " + saved.getStatus(),
            "APPROVAL",
            saved.getId()
        );

        // Notify next approver if another approval level exists
        if ("PENDING".equals(saved.getStatus())) {
            sendNotification(
                saved.getCurrentApprover(),
                "Approval Required",
                "A requisition requires your approval: "
                    + saved.getItemName()
                    + ". Approval level: "
                    + saved.getCurrentApprovalLevel(),
                "APPROVAL",
                saved.getId()
            );
        }

        // Notify requester when the entire workflow is complete
        if ("APPROVED".equals(saved.getStatus())) {
            sendNotification(
                saved.getRequestedBy(),
                "Requisition Fully Approved",
                "Your requisition for " + saved.getItemName()
                    + " has completed all approval levels.",
                "SUCCESS",
                saved.getId()
            );
        }

        return saved;
    }

    @PutMapping("/{id}/reject")
    public Requisition reject(
        @PathVariable Long id,
        Authentication authentication,
        HttpServletRequest request
    ) {
        Requisition r = getRequisition(id);

        checkAssignedApprover(r, authentication);

        if (!"PENDING".equals(r.getStatus())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "This requisition is not awaiting approval"
            );
        }

        String oldStatus = r.getStatus();
        String approver = authentication.getName();

        r.setStatus("REJECTED");
        r.setWorkflowStatus("REJECTED");
        r.setProcessedBy(approver);
        r.setCurrentApprover(null);

        Requisition saved = repo.save(r);

        historyRepository.save(
            new WorkflowHistory(
                saved.getId(),
                saved.getItemName(),
                "REJECTED",
                oldStatus,
                saved.getStatus(),
                approver,
                "Requisition rejected"
            )
        );

        auditLogService.logCurrentUser(
            "REJECT",
            "REQUISITION",
            saved.getId(),
            "Rejected requisition: " + saved.getItemName(),
            request.getRemoteAddr()
        );

        // Notify requester about rejection
        sendNotification(
            saved.getRequestedBy(),
            "Requisition Rejected",
            "Your requisition for " + saved.getItemName()
                + " has been rejected by " + approver + ".",
            "WARNING",
            saved.getId()
        );

        return saved;
    }

    @DeleteMapping("/{id}")
    public void delete(
        @PathVariable Long id,
        HttpServletRequest request
    ) {
        if (!repo.existsById(id)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Requisition not found"
            );
        }

        repo.deleteById(id);

        auditLogService.logCurrentUser(
            "DELETE",
            "REQUISITION",
            id,
            "Deleted requisition",
            request.getRemoteAddr()
        );
    }

    private void sendNotification(
        String username,
        String title,
        String message,
        String type,
        Long referenceId
    ) {
        if (username == null || username.isBlank()) {
            return;
        }

        notificationService.createNotification(
            username,
            title,
            message,
            type,
            "REQUISITION",
            referenceId
        );
    }

    private Requisition getRequisition(Long id) {
        return repo.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Requisition not found"
            ));
    }

    private void checkAssignedApprover(
        Requisition r,
        Authentication authentication
    ) {
        if (authentication == null ||
            r.getCurrentApprover() == null ||
            !r.getCurrentApprover().equals(authentication.getName())) {

            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "You are not the assigned approver for this requisition"
            );
        }
    }
}
