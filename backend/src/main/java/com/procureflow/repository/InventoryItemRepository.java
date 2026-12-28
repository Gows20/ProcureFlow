package com.procureflow.repository;
import com.procureflow.model.InventoryItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface InventoryItemRepository extends JpaRepository<InventoryItem, Long> {
    boolean existsBySkuIgnoreCase(String sku);
    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);
    Optional<InventoryItem> findBySkuIgnoreCase(String sku);
}
