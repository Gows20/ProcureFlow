
package com.procureflow.controller;

import com.procureflow.model.PurchaseOrder;
import com.procureflow.model.PurchaseOrderEvent;
import com.procureflow.model.Requisition;
import com.procureflow.repository.PurchaseOrderRepository;
import com.procureflow.repository.PurchaseOrderEventRepository;
import com.procureflow.repository.RequisitionRepository;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/purchase-orders")
public class PurchaseOrderController {

    private final PurchaseOrderRepository repo;
    private final PurchaseOrderEventRepository events;
    private final RequisitionRepository requisitionRepo;

    public PurchaseOrderController(
            PurchaseOrderRepository repo,
            PurchaseOrderEventRepository events,
            RequisitionRepository requisitionRepo) {
        this.repo = repo;
        this.events = events;
        this.requisitionRepo = requisitionRepo;
    }

    // Get all purchase orders
    @GetMapping
    public List<PurchaseOrder> all() {
        return repo.findAll();
    }

    // Generate a purchase order from an approved requisition
    @PostMapping("/from-requisition/{requisitionId}")
    @ResponseStatus(HttpStatus.CREATED)
    public PurchaseOrder createFromRequisition(
            @PathVariable Long requisitionId,
            @RequestBody Map<String, String> body) {

        Requisition requisition = requisitionRepo.findById(requisitionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Requisition not found: " + requisitionId
                ));

        if (!"APPROVED".equalsIgnoreCase(requisition.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only approved requisitions can generate purchase orders"
            );
        }

        if (repo.existsByRequisitionId(requisitionId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A purchase order already exists for this requisition"
            );
        }

        String supplierName = body == null ? null : body.get("supplierName");

        if (supplierName == null || supplierName.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Supplier name is required"
            );
        }

        PurchaseOrder po = new PurchaseOrder();

        po.setOrderNumber(
                "PO-" + UUID.randomUUID().toString()
                        .substring(0, 8).toUpperCase()
        );

        po.setRequisitionId(requisitionId);
        po.setSupplierName(supplierName.trim());
        po.setItemName(requisition.getItemName());
        po.setQuantity(requisition.getQuantity());

        po.setTotalAmount(
                requisition.getAmount() == null
                        ? 0.0
                        : requisition.getAmount().doubleValue()
        );

        po.setStatus("CREATED");

        String expectedDate = body.get("expectedDeliveryDate");

        if (expectedDate != null && !expectedDate.isBlank()) {
            try {
                po.setExpectedDeliveryDate(LocalDate.parse(expectedDate));
            } catch (DateTimeParseException ex) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Expected delivery date must use YYYY-MM-DD format"
                );
            }
        }

        PurchaseOrder saved = repo.save(po);

        events.save(new PurchaseOrderEvent(
                saved.getId(),
                "CREATED_FROM_REQUISITION",
                "Purchase order generated from approved requisition "
                        + requisitionId,
                saved.getStatus()
        ));

        return saved;
    }

    // Create a purchase order manually
    @PostMapping
    public PurchaseOrder create(@Valid @RequestBody PurchaseOrder p) {

        if (p.getRequisitionId() != null &&
                repo.existsByRequisitionId(p.getRequisitionId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A purchase order already exists for this requisition"
            );
        }

        if (p.getStatus() == null || p.getStatus().isBlank()) {
            p.setStatus("CREATED");
        }

        PurchaseOrder saved = repo.save(p);

        events.save(new PurchaseOrderEvent(
                saved.getId(),
                "CREATED",
                "Purchase order created",
                saved.getStatus()
        ));

        return saved;
    }

    // Get purchase order history
    @GetMapping("/{id}/history")
    public List<PurchaseOrderEvent> history(@PathVariable Long id) {

        PurchaseOrder po = getPurchaseOrder(id);

        List<PurchaseOrderEvent> history =
                events.findByPurchaseOrderIdOrderByCreatedAtAsc(id);

        if (history.isEmpty()) {
            events.save(new PurchaseOrderEvent(
                    id,
                    "HISTORY_INITIALIZED",
                    "Existing purchase order. Earlier history was not recorded.",
                    po.getStatus()
            ));

            history =
                    events.findByPurchaseOrderIdOrderByCreatedAtAsc(id);
        }

        return history;
    }

    // Update purchase order status
    @PutMapping("/{id}/status")
    public PurchaseOrder status(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {

        PurchaseOrder p = getPurchaseOrder(id);

        String newStatus = body.get("status");

        if (newStatus == null || newStatus.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Status is required"
            );
        }

        String oldStatus = p.getStatus();
        p.setStatus(newStatus.trim());

        PurchaseOrder saved = repo.save(p);

        events.save(new PurchaseOrderEvent(
                saved.getId(),
                "STATUS_CHANGED",
                "Status changed from " + oldStatus + " to " + newStatus,
                newStatus
        ));

        return saved;
    }

    // Update delivery details and received quantity
    @PutMapping("/{id}/delivery")
    public PurchaseOrder updateDelivery(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {

        PurchaseOrder p = getPurchaseOrder(id);

        if ("CANCELLED".equalsIgnoreCase(p.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cancelled purchase orders cannot receive deliveries"
            );
        }

        Object receivedValue = body.get("receivedQuantity");

        if (receivedValue == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Received quantity is required"
            );
        }

        int received;

        try {
            received = receivedValue instanceof Number
                    ? ((Number) receivedValue).intValue()
                    : Integer.parseInt(receivedValue.toString());
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Received quantity must be a valid number"
            );
        }

        if (received < 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Received quantity must be at least 1"
            );
        }

        int remaining = p.getQuantity() - p.getDeliveredQuantity();

        if (remaining <= 0 || received > remaining) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Received quantity cannot exceed remaining quantity: "
                            + remaining
            );
        }

        String oldStatus = p.getStatus();

        // Update tracking number
        Object trackingValue = body.get("trackingNumber");

        if (trackingValue != null) {
            p.setTrackingNumber(trackingValue.toString());
        }

        // Update expected delivery date
        Object dateValue = body.get("expectedDeliveryDate");

        if (dateValue != null && !dateValue.toString().isBlank()) {
            try {
                p.setExpectedDeliveryDate(
                        LocalDate.parse(dateValue.toString())
                );
            } catch (DateTimeParseException ex) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Expected delivery date must use YYYY-MM-DD format"
                );
            }
        }

        // Update delivery notes
        Object notesValue = body.get("notes");

        if (notesValue != null) {
            p.setDeliveryNotes(notesValue.toString());
        }

        // Update delivered quantity
        int totalDelivered = p.getDeliveredQuantity() + received;
        p.setDeliveredQuantity(totalDelivered);

        // Update lifecycle status
        if (totalDelivered >= p.getQuantity()) {
            p.setStatus("DELIVERED");
        } else {
            p.setStatus("PARTIALLY_DELIVERED");
        }

        PurchaseOrder saved = repo.save(p);

        events.save(new PurchaseOrderEvent(
                saved.getId(),
                "DELIVERY_UPDATED",
                "Received " + received
                        + " units. Total delivered: "
                        + totalDelivered
                        + " / " + saved.getQuantity()
                        + ". Previous status: " + oldStatus,
                saved.getStatus()
        ));

        return saved;
    }

    // Delete a purchase order
    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        getPurchaseOrder(id);
        repo.deleteById(id);
    }

    private PurchaseOrder getPurchaseOrder(Long id) {
        return repo.findById(id).orElseThrow(() ->
                new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Purchase order not found: " + id
                )
        );
    }
}
