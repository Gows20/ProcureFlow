
package com.procureflow.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

@Entity
@Table(name = "supplier_performance")
public class SupplierPerformance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne
    @JoinColumn(name = "supplier_id", nullable = false, unique = true)
    private Supplier supplier;

    @NotNull
    @Min(0)
    @Max(100)
    private Integer deliveryScore;

    @NotNull
    @Min(0)
    @Max(100)
    private Integer qualityScore;

    private String remarks;

    public SupplierPerformance() {}

    public Long getId() {
        return id;
    }

    public Supplier getSupplier() {
        return supplier;
    }

    public void setSupplier(Supplier supplier) {
        this.supplier = supplier;
    }

    public Integer getDeliveryScore() {
        return deliveryScore;
    }

    public void setDeliveryScore(Integer deliveryScore) {
        this.deliveryScore = deliveryScore;
    }

    public Integer getQualityScore() {
        return qualityScore;
    }

    public void setQualityScore(Integer qualityScore) {
        this.qualityScore = qualityScore;
    }

    public String getRemarks() {
        return remarks;
    }

    public void setRemarks(String remarks) {
        this.remarks = remarks;
    }

    @Transient
    public double getOverallScore() {
        if (deliveryScore == null || qualityScore == null) {
            return 0;
        }
        return (deliveryScore + qualityScore) / 2.0;
    }
}
