package com.procureflow.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name="workflow_history")
public class WorkflowHistory {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long requisitionId;
 private String itemName;
 private String action;
 private String fromStatus;
 private String toStatus;
 private String actor;
 @Column(length=1000) private String comments;
 private LocalDateTime createdAt=LocalDateTime.now();
 public WorkflowHistory(){}
 public WorkflowHistory(Long requisitionId,String itemName,String action,String fromStatus,String toStatus,String actor,String comments){this.requisitionId=requisitionId;this.itemName=itemName;this.action=action;this.fromStatus=fromStatus;this.toStatus=toStatus;this.actor=actor;this.comments=comments;this.createdAt=LocalDateTime.now();}
 public Long getId(){return id;} public Long getRequisitionId(){return requisitionId;} public String getItemName(){return itemName;} public String getAction(){return action;} public String getFromStatus(){return fromStatus;} public String getToStatus(){return toStatus;} public String getActor(){return actor;} public String getComments(){return comments;} public LocalDateTime getCreatedAt(){return createdAt;}
}
