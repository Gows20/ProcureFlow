
package com.procureflow.repository;

import com.procureflow.model.PurchaseOrderEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PurchaseOrderEventRepository
        extends JpaRepository<PurchaseOrderEvent, Long> {

    List<PurchaseOrderEvent>
    findByPurchaseOrderIdOrderByCreatedAtDesc(Long purchaseOrderId);
}
