
package com.procureflow.repository;

import com.procureflow.model.SupplierPerformance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SupplierPerformanceRepository
        extends JpaRepository<SupplierPerformance, Long> {

    Optional<SupplierPerformance> findBySupplierId(Long supplierId);

    boolean existsBySupplierId(Long supplierId);

    boolean existsBySupplierIdAndIdNot(Long supplierId, Long id);
}
