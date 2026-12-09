
package com.procureflow.service;

import com.procureflow.model.ApprovalRule;
import com.procureflow.model.Department;
import com.procureflow.model.Requisition;
import com.procureflow.repository.ApprovalRuleRepository;
import com.procureflow.repository.DepartmentRepository;

import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.List;

@Service
public class WorkflowService {

    private final ApprovalRuleRepository approvalRuleRepository;
    private final DepartmentRepository departmentRepository;

    public WorkflowService(
        ApprovalRuleRepository approvalRuleRepository,
        DepartmentRepository departmentRepository
    ) {
        this.approvalRuleRepository = approvalRuleRepository;
        this.departmentRepository = departmentRepository;
    }

    public void startWorkflow(Requisition requisition) {

        Department department = departmentRepository
            .findByNameIgnoreCase(requisition.getDepartmentName())
            .orElse(null);

        if (department == null) {
            setException(requisition, "DEPARTMENT_NOT_FOUND");
            return;
        }

        List<ApprovalRule> rules =
            approvalRuleRepository
                .findByDepartmentIdAndStatusOrderByApprovalLevelAsc(
                    department.getId(),
                    "ACTIVE"
                );

        BigDecimal amount = requisition.getAmount();

        if (amount == null || amount.compareTo(BigDecimal.ZERO) < 0) {
            setException(requisition, "INVALID_AMOUNT");
            return;
        }

        rules = rules.stream()
            .filter(rule ->
                (rule.getMinimumAmount() == null ||
                    amount.compareTo(rule.getMinimumAmount()) >= 0)
                &&
                (rule.getMaximumAmount() == null ||
                    amount.compareTo(rule.getMaximumAmount()) <= 0)
            )
            .toList();

        if (rules.isEmpty()) {
            setException(requisition, "NO_APPROVAL_RULE");
            return;
        }

        ApprovalRule firstRule = rules.get(0);

        requisition.setCurrentApprovalLevel(
            firstRule.getApprovalLevel()
        );

        requisition.setCurrentApprover(
            firstRule.getApprover().getUsername()
        );

        requisition.setWorkflowStatus("PENDING");

        requisition.setStatus("PENDING");
    }

    private void setException(
        Requisition requisition,
        String reason
    ) {
        requisition.setStatus("EXCEPTION");
        requisition.setWorkflowStatus(reason);
        requisition.setCurrentApprover(null);
    }

    public void moveToNextLevel(Requisition requisition) {

        Department department = departmentRepository
            .findByNameIgnoreCase(requisition.getDepartmentName())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Department not found"
            ));

        List<ApprovalRule> rules =
            approvalRuleRepository
                .findByDepartmentIdAndStatusOrderByApprovalLevelAsc(
                    department.getId(),
                    "ACTIVE"
                );

        BigDecimal amount = requisition.getAmount();

        rules = rules.stream()
            .filter(rule ->
                (rule.getMinimumAmount() == null ||
                    amount.compareTo(rule.getMinimumAmount()) >= 0)
                &&
                (rule.getMaximumAmount() == null ||
                    amount.compareTo(rule.getMaximumAmount()) <= 0)
            )
            .toList();

        for (ApprovalRule rule : rules) {

            if (rule.getApprovalLevel() >
                requisition.getCurrentApprovalLevel()) {

                requisition.setCurrentApprovalLevel(
                    rule.getApprovalLevel()
                );

                requisition.setCurrentApprover(
                    rule.getApprover().getUsername()
                );

                requisition.setWorkflowStatus("PENDING");
                return;
            }
        }

        requisition.setStatus("APPROVED");
        requisition.setWorkflowStatus("COMPLETED");
        requisition.setProcessedBy(requisition.getCurrentApprover());
        requisition.setCurrentApprover(null);
    }
}
