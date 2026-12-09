
package com.procureflow.repository;

import com.procureflow.model.ApprovalRule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ApprovalRuleRepository
        extends JpaRepository<ApprovalRule, Long> {

    List<ApprovalRule> findByDepartmentId(Long departmentId);

    List<ApprovalRule> findByStatus(String status);

    List<ApprovalRule> findByDepartmentIdAndStatus(
        Long departmentId,
        String status
    );

    List<ApprovalRule> findByDepartmentIdAndStatusOrderByApprovalLevelAsc(
        Long departmentId,
        String status
    );
}
