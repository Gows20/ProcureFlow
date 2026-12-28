package com.procureflow.service;

import com.procureflow.dto.SupplierRiskAssessment;
import com.procureflow.model.Supplier;
import com.procureflow.model.SupplierCompliance;
import com.procureflow.model.SupplierPerformance;
import com.procureflow.repository.SupplierComplianceRepository;
import com.procureflow.repository.SupplierPerformanceRepository;
import com.procureflow.repository.SupplierRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class SupplierRiskService {

    private final SupplierRepository supplierRepository;
    private final SupplierPerformanceRepository performanceRepository;
    private final SupplierComplianceRepository complianceRepository;

    public SupplierRiskService(
            SupplierRepository supplierRepository,
            SupplierPerformanceRepository performanceRepository,
            SupplierComplianceRepository complianceRepository) {
        this.supplierRepository = supplierRepository;
        this.performanceRepository = performanceRepository;
        this.complianceRepository = complianceRepository;
    }

    public List<SupplierRiskAssessment> getAllAssessments() {
        return supplierRepository.findAll().stream().map(this::assess).toList();
    }

    public SupplierRiskAssessment getAssessment(Long supplierId) {
        Supplier supplier = supplierRepository.findById(supplierId)
                .orElseThrow(() -> new IllegalArgumentException("Supplier not found: " + supplierId));
        return assess(supplier);
    }

    private SupplierRiskAssessment assess(Supplier supplier) {
        List<String> factors = new ArrayList<>();
        List<String> recommendations = new ArrayList<>();
        int score = 0;

        SupplierPerformance performance = performanceRepository
                .findBySupplierId(supplier.getId()).orElse(null);

        Integer deliveryScore = performance == null ? null : performance.getDeliveryScore();
        Integer qualityScore = performance == null ? null : performance.getQualityScore();

        if (performance == null) {
            score += 20;
            factors.add("Supplier performance data is missing.");
            recommendations.add("Record delivery and quality performance scores for this supplier.");
        } else {
            score += addPerformanceRisk(deliveryScore, "delivery", factors, recommendations);
            score += addPerformanceRisk(qualityScore, "quality", factors, recommendations);
        }

        List<SupplierCompliance> documents =
                complianceRepository.findBySupplierId(supplier.getId());

        int pending = 0;
        int rejected = 0;
        int expired = 0;
        LocalDate today = LocalDate.now();

        for (SupplierCompliance document : documents) {
            String status = document.getVerificationStatus() == null
                    ? "PENDING"
                    : document.getVerificationStatus().trim().toUpperCase(Locale.ROOT);

            if (document.getExpiryDate() != null && document.getExpiryDate().isBefore(today)) {
                expired++;
            }

            if ("REJECTED".equals(status)) {
                rejected++;
            } else if ("PENDING".equals(status)) {
                pending++;
            }
        }

        if (documents.isEmpty()) {
            score += 15;
            factors.add("No compliance documents are registered.");
            recommendations.add("Collect and register the supplier's required compliance documents.");
        } else {
            if (expired > 0) {
                score += Math.min(40, expired * 20);
                factors.add(expired + " compliance document(s) have expired.");
                recommendations.add("Request renewed copies of all expired compliance documents.");
            }
            if (rejected > 0) {
                score += Math.min(30, rejected * 15);
                factors.add(rejected + " compliance document(s) were rejected.");
                recommendations.add("Resolve rejection remarks and resubmit the rejected documents.");
            }
            if (pending > 0) {
                score += Math.min(24, pending * 8);
                factors.add(pending + " compliance document(s) are awaiting verification.");
                recommendations.add("Complete verification of pending compliance documents.");
            }
        }

        String supplierStatus = supplier.getStatus();
        if (supplierStatus != null && "INACTIVE".equalsIgnoreCase(supplierStatus.trim())) {
            score += 15;
            factors.add("Supplier status is INACTIVE.");
            recommendations.add("Review the inactive supplier before creating new purchase commitments.");
        }

        score = Math.min(100, score);
        String riskLevel = score >= 60 ? "HIGH" : score >= 30 ? "MEDIUM" : "LOW";

        if (factors.isEmpty()) {
            factors.add("No significant risk indicators were found in the available records.");
        }
        if (recommendations.isEmpty()) {
            recommendations.add("Continue routine supplier performance and compliance monitoring.");
        }

        return new SupplierRiskAssessment(
                supplier.getId(),
                supplier.getSupplierName(),
                supplier.getCompanyName(),
                supplier.getEmail(),
                supplierStatus,
                deliveryScore,
                qualityScore,
                documents.size(),
                pending,
                rejected,
                expired,
                score,
                riskLevel,
                factors,
                recommendations
        );
    }

    private int addPerformanceRisk(
            Integer value,
            String label,
            List<String> factors,
            List<String> recommendations) {

        if (value == null) {
            factors.add("Supplier " + label + " score is missing.");
            recommendations.add("Update the supplier " + label + " score.");
            return 10;
        }
        if (value < 60) {
            factors.add("Supplier " + label + " score is low (" + value + "/100).");
            recommendations.add("Create a corrective action plan to improve " + label + " performance.");
            return 25;
        }
        if (value < 75) {
            factors.add("Supplier " + label + " score needs improvement (" + value + "/100).");
            recommendations.add("Monitor " + label + " performance and agree improvement targets.");
            return 15;
        }
        if (value < 90) {
            factors.add("Supplier " + label + " score is below the preferred target (" + value + "/100).");
            recommendations.add("Continue monitoring " + label + " performance against agreed targets.");
            return 8;
        }
        return 0;
    }
}
