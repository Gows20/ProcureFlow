package com.procureflow.repository;
import com.procureflow.model.WorkflowHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface WorkflowHistoryRepository extends JpaRepository<WorkflowHistory,Long> {
 List<WorkflowHistory> findAllByOrderByCreatedAtDesc();
 List<WorkflowHistory> findByRequisitionIdOrderByCreatedAtAsc(Long requisitionId);
}
