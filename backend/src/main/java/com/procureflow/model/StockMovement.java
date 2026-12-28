package com.procureflow.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "stock_movements")
public class StockMovement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "inventory_item_id", nullable = false)
    private InventoryItem item;
    @NotNull @Column(nullable = false, length = 10)
    private String movementType;
    @NotNull @DecimalMin(value = "0.001") @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal quantity;
    @Column(length = 120) private String reference;
    @Column(length = 500) private String notes;
    @Column(nullable = false, updatable = false) private LocalDateTime createdAt = LocalDateTime.now();
    public Long getId(){return id;}
    public InventoryItem getItem(){return item;} public void setItem(InventoryItem v){item=v;}
    public String getMovementType(){return movementType;} public void setMovementType(String v){movementType=v == null ? null : v.trim().toUpperCase();}
    public BigDecimal getQuantity(){return quantity;} public void setQuantity(BigDecimal v){quantity=v;}
    public String getReference(){return reference;} public void setReference(String v){reference=v;}
    public String getNotes(){return notes;} public void setNotes(String v){notes=v;}
    public LocalDateTime getCreatedAt(){return createdAt;}
}
