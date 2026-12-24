package com.procureflow.repository;
import com.procureflow.model.PurchaseOrder;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, Long> {
 boolean existsByRequisitionId(Long requisitionId);

}
