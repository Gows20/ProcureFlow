package com.procureflow.controller;

import com.procureflow.model.PurchaseOrder;
import com.procureflow.model.PurchaseOrderEvent;
import com.procureflow.repository.PurchaseOrderRepository;
import com.procureflow.repository.PurchaseOrderEventRepository;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/purchase-orders")
public class PurchaseOrderController {

    private final PurchaseOrderRepository poRepo;
    private final PurchaseOrderEventRepository eventRepo;

    public PurchaseOrderController(
            PurchaseOrderRepository poRepo,
            PurchaseOrderEventRepository eventRepo) {
        this.poRepo = poRepo;
        this.eventRepo = eventRepo;
    }

    // GET all purchase orders
    @GetMapping
    public List<PurchaseOrder> getAll() {
        return poRepo.findAll();
    }

    // CREATE purchase order
    @PostMapping
    public PurchaseOrder create(
            @RequestBody Map<String, Object> data) {

        PurchaseOrder po = new PurchaseOrder();

        String orderNumber = getString(
                data, "orderNumber", "poNumber", "orderNo");

        if (orderNumber == null || orderNumber.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Purchase order number is required");
        }

        po.setOrderNumber(orderNumber);
        po.setSupplierName(getString(
                data, "supplierName", "supplier"));
        po.setItemName(getString(
                data, "itemName", "description"));

        po.setQuantity(getInt(data, "quantity", 1));
        po.setTotalAmount(getDouble(data, "totalAmount", 0));

        String status = getString(data, "status");
        if (status != null && !status.isBlank()) {
            po.setStatus(status.toUpperCase());
        }

        PurchaseOrder saved = poRepo.save(po);

        addHistory(
                saved.getId(),
                "CREATED",
                "Purchase order created",
                saved.getStatus());

        return saved;
    }

    // UPDATE purchase order status
    @PutMapping("/{id}/status")
    public PurchaseOrder updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, Object> data) {

        PurchaseOrder po = getPO(id);

        String status = getString(data, "status");

        if (status == null || status.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Status is required");
        }

        String oldStatus = po.getStatus();

        po.setStatus(status.toUpperCase());

        PurchaseOrder saved = poRepo.save(po);

        addHistory(
                id,
                "STATUS_CHANGED",
                "Status changed from " + oldStatus
                        + " to " + saved.getStatus(),
                saved.getStatus());

        return saved;
    }

    // RECORD DELIVERY
    @PutMapping("/{id}/delivery")
    public PurchaseOrder recordDelivery(
            @PathVariable Long id,
            @RequestBody Map<String, Object> data) {

        PurchaseOrder po = getPO(id);

        int receivedQuantity = getInt(
                data, "receivedQuantity", 0);

        int remaining = po.getQuantity()
                - po.getDeliveredQuantity();

        if (receivedQuantity < 1 || receivedQuantity > remaining) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Received quantity must be between 1 and "
                            + remaining);
        }

        int newDeliveredQuantity =
                po.getDeliveredQuantity() + receivedQuantity;

        po.setDeliveredQuantity(newDeliveredQuantity);

        String trackingNumber =
                getString(data, "trackingNumber");

        if (trackingNumber != null
                && !trackingNumber.isBlank()) {
            po.setTrackingNumber(trackingNumber);
        }

        String expectedDate =
                getString(data, "expectedDeliveryDate");

        if (expectedDate != null
                && !expectedDate.isBlank()) {
            po.setExpectedDeliveryDate(
                    LocalDate.parse(expectedDate));
        }

        String notes = getString(data, "notes");

        if (notes != null && !notes.isBlank()) {
            po.setDeliveryNotes(notes);
        }

        if (newDeliveredQuantity >= po.getQuantity()) {
            po.setStatus("DELIVERED");
        } else {
            po.setStatus("PARTIALLY_DELIVERED");
        }

        PurchaseOrder saved = poRepo.save(po);

        addHistory(
                id,
                "DELIVERY_RECORDED",
                "Received " + receivedQuantity
                        + " item(s). Total delivered: "
                        + newDeliveredQuantity + "/"
                        + po.getQuantity(),
                saved.getStatus());

        return saved;
    }

    // GET purchase order history
    @GetMapping("/{id}/history")
    public List<PurchaseOrderEvent> getHistory(
            @PathVariable Long id) {

        if (!poRepo.existsById(id)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Purchase order not found");
        }

        return eventRepo
                .findByPurchaseOrderIdOrderByCreatedAtDesc(id);
    }

    private PurchaseOrder getPO(Long id) {
        return poRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Purchase order not found"));
    }

    private void addHistory(
            Long poId,
            String action,
            String details,
            String status) {

        PurchaseOrderEvent event =
                new PurchaseOrderEvent(
                        poId,
                        action,
                        details,
                        status);

        eventRepo.save(event);
    }

    private String getString(
            Map<String, Object> data,
            String... keys) {

        for (String key : keys) {
            Object value = data.get(key);

            if (value != null) {
                return String.valueOf(value);
            }
        }

        return null;
    }

    private int getInt(
            Map<String, Object> data,
            String key,
            int defaultValue) {

        Object value = data.get(key);

        if (value == null) {
            return defaultValue;
        }

        try {
            return Integer.parseInt(
                    String.valueOf(value));
        } catch (NumberFormatException e) {
            return defaultValue;
        }
    }

    private double getDouble(
            Map<String, Object> data,
            String key,
            double defaultValue) {

        Object value = data.get(key);

        if (value == null) {
            return defaultValue;
        }

        try {
            return Double.parseDouble(
                    String.valueOf(value));
        } catch (NumberFormatException e) {
            return defaultValue;
        }
    }
}