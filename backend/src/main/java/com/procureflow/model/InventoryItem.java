package com.procureflow.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "inventory_items", uniqueConstraints = @UniqueConstraint(name = "uk_inventory_sku", columnNames = "sku"))
public class InventoryItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @NotBlank @Column(nullable = false, length = 100)
    private String sku;
    @NotBlank @Column(nullable = false, length = 180)
    private String itemName;
    @Column(length = 120)
    private String category;
    @Column(length = 40)
    private String unit = "pcs";
    @NotNull @DecimalMin("0.0") @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal quantityOnHand = BigDecimal.ZERO;
    @NotNull @DecimalMin("0.0") @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal minimumStockLevel = BigDecimal.ZERO;
    @NotNull @DecimalMin("0.0") @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal unitCost = BigDecimal.ZERO;
    @Column(length = 500)
    private String description;
    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @PreUpdate public void onUpdate() { updatedAt = LocalDateTime.now(); }
    public Long getId(){return id;}
    public String getSku(){return sku;} public void setSku(String v){sku=v == null ? null : v.trim();}
    public String getItemName(){return itemName;} public void setItemName(String v){itemName=v == null ? null : v.trim();}
    public String getCategory(){return category;} public void setCategory(String v){category=v;}
    public String getUnit(){return unit;} public void setUnit(String v){unit=v == null || v.isBlank() ? "pcs" : v.trim();}
    public BigDecimal getQuantityOnHand(){return quantityOnHand;} public void setQuantityOnHand(BigDecimal v){quantityOnHand=v;}
    public BigDecimal getMinimumStockLevel(){return minimumStockLevel;} public void setMinimumStockLevel(BigDecimal v){minimumStockLevel=v;}
    public BigDecimal getUnitCost(){return unitCost;} public void setUnitCost(BigDecimal v){unitCost=v;}
    public String getDescription(){return description;} public void setDescription(String v){description=v;}
    public String getStatus(){return status;} public void setStatus(String v){status=v == null || v.isBlank() ? "ACTIVE" : v.trim().toUpperCase();}
    public LocalDateTime getCreatedAt(){return createdAt;} public LocalDateTime getUpdatedAt(){return updatedAt;}
}
