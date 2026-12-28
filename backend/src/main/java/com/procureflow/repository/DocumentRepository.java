
package com.procureflow.repository;

import com.procureflow.model.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DocumentRepository extends JpaRepository<Document, Long> {

    List<Document> findByPurchaseOrderIdOrderByUploadedAtDesc(Long purchaseOrderId);
}
