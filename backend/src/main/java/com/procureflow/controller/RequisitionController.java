
package com.procureflow.controller;

import com.procureflow.model.Requisition;
import com.procureflow.repository.RequisitionRepository;
import com.procureflow.service.WorkflowService;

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

    public RequisitionController(
        RequisitionRepository repo,
        WorkflowService workflowService
    ) {
        this.repo = repo;
        this.workflowService = workflowService;
    }

    @GetMapping
    public List<Requisition> all() {
        return repo.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Requisition create(
        @Valid @RequestBody Requisition r,
        Authentication authentication
    ) {
        r.setStatus("PENDING");
        r.setRequestedBy(authentication.getName());

        workflowService.startWorkflow(r);

        return repo.save(r);
    }

    @PutMapping("/{id}/approve")
    public Requisition approve(
        @PathVariable Long id,
        Authentication authentication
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

        workflowService.moveToNextLevel(r);

        if ("APPROVED".equals(r.getStatus())) {
            r.setProcessedBy(approver);
        }

        return repo.save(r);
    }

    @PutMapping("/{id}/reject")
    public Requisition reject(
        @PathVariable Long id,
        Authentication authentication
    ) {
        Requisition r = getRequisition(id);

        checkAssignedApprover(r, authentication);

        if (!"PENDING".equals(r.getStatus())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "This requisition is not awaiting approval"
            );
        }

        r.setStatus("REJECTED");
        r.setWorkflowStatus("REJECTED");
        r.setProcessedBy(authentication.getName());
        r.setCurrentApprover(null);

        return repo.save(r);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        if (!repo.existsById(id)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Requisition not found"
            );
        }

        repo.deleteById(id);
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
