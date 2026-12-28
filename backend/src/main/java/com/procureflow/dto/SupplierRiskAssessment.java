package com.procureflow.dto;

import java.util.List;

public class SupplierRiskAssessment {
    private Long supplierId;
    private String supplierName;
    private String companyName;
    private String email;
    private String supplierStatus;
    private Integer deliveryScore;
    private Integer qualityScore;
    private int complianceDocuments;
    private int pendingDocuments;
    private int rejectedDocuments;
    private int expiredDocuments;
    private int riskScore;
    private String riskLevel;
    private List<String> riskFactors;
    private List<String> recommendations;

    public SupplierRiskAssessment(
            Long supplierId, String supplierName, String companyName,
            String email, String supplierStatus, Integer deliveryScore,
            Integer qualityScore, int complianceDocuments,
            int pendingDocuments, int rejectedDocuments, int expiredDocuments,
            int riskScore, String riskLevel, List<String> riskFactors,
            List<String> recommendations) {
        this.supplierId = supplierId;
        this.supplierName = supplierName;
        this.companyName = companyName;
        this.email = email;
        this.supplierStatus = supplierStatus;
        this.deliveryScore = deliveryScore;
        this.qualityScore = qualityScore;
        this.complianceDocuments = complianceDocuments;
        this.pendingDocuments = pendingDocuments;
        this.rejectedDocuments = rejectedDocuments;
        this.expiredDocuments = expiredDocuments;
        this.riskScore = riskScore;
        this.riskLevel = riskLevel;
        this.riskFactors = riskFactors;
        this.recommendations = recommendations;
    }

    public Long getSupplierId() { return supplierId; }
    public String getSupplierName() { return supplierName; }
    public String getCompanyName() { return companyName; }
    public String getEmail() { return email; }
    public String getSupplierStatus() { return supplierStatus; }
    public Integer getDeliveryScore() { return deliveryScore; }
    public Integer getQualityScore() { return qualityScore; }
    public int getComplianceDocuments() { return complianceDocuments; }
    public int getPendingDocuments() { return pendingDocuments; }
    public int getRejectedDocuments() { return rejectedDocuments; }
    public int getExpiredDocuments() { return expiredDocuments; }
    public int getRiskScore() { return riskScore; }
    public String getRiskLevel() { return riskLevel; }
    public List<String> getRiskFactors() { return riskFactors; }
    public List<String> getRecommendations() { return recommendations; }
}
