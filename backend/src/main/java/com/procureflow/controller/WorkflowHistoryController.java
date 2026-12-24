package com.procureflow.controller;
import com.procureflow.model.WorkflowHistory;
import com.procureflow.repository.WorkflowHistoryRepository;
import org.springframework.web.bind.annotation.*;
import java.util.List;
@RestController @RequestMapping("/api/workflow-history")
public class WorkflowHistoryController {
 private final WorkflowHistoryRepository repo;
 public WorkflowHistoryController(WorkflowHistoryRepository repo){this.repo=repo;}
 @GetMapping public List<WorkflowHistory> all(){return repo.findAllByOrderByCreatedAtDesc();}
 @GetMapping("/requisition/{id}") public List<WorkflowHistory> byRequisition(@PathVariable Long id){return repo.findByRequisitionIdOrderByCreatedAtAsc(id);}
}
