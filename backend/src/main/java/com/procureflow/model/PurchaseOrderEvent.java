package com.procureflow.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "purchase_order_events")
public class PurchaseOrderEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long purchaseOrderId;

    private String action;

    private String details;

    private String status;

    private LocalDateTime createdAt;

    public PurchaseOrderEvent() {
    }

    public PurchaseOrderEvent(
            Long purchaseOrderId,
            String action,
            String details,
            String status) {

        this.purchaseOrderId = purchaseOrderId;
        this.action = action;
        this.details = details;
        this.status = status;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Long getPurchaseOrderId() {
        return purchaseOrderId;
    }

    public String getAction() {
        return action;
    }

    public String getDetails() {
        return details;
    }

    public String getStatus() {
        return status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}