package com.procureflow.repository;

import com.procureflow.model.SupplierCompliance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SupplierComplianceRepository
        extends JpaRepository<SupplierCompliance, Long> {

    List<SupplierCompliance> findBySupplierId(Long supplierId);

    List<SupplierCompliance> findByVerificationStatus(String verificationStatus);
}