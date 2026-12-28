
package com.procureflow.service;

import com.procureflow.model.*;
import com.procureflow.repository.*;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Service
public class ProcurementInsightsService {

    private final PurchaseOrderRepository orderRepository;
    private final RequisitionRepository requisitionRepository;
    private final SupplierRepository supplierRepository;
    private final SupplierPerformanceRepository performanceRepository;

    private static final BigDecimal HIGH_VALUE =
            new BigDecimal("100000");

    public ProcurementInsightsService(
            PurchaseOrderRepository orderRepository,
            RequisitionRepository requisitionRepository,
            SupplierRepository supplierRepository,
            SupplierPerformanceRepository performanceRepository) {

        this.orderRepository = orderRepository;
        this.requisitionRepository = requisitionRepository;
        this.supplierRepository = supplierRepository;
        this.performanceRepository = performanceRepository;
    }

    public Map<String, Object> generateInsights() {

        List<PurchaseOrder> orders = orderRepository.findAll();
        List<Requisition> requisitions = requisitionRepository.findAll();
        List<Supplier> suppliers = supplierRepository.findAll();
        List<SupplierPerformance> performances =
                performanceRepository.findAll();

        BigDecimal totalSpend = BigDecimal.ZERO;
        Map<String, Integer> orderStatuses = new TreeMap<>();

        for (PurchaseOrder order : orders) {
            double amount = order.getTotalAmount();

            if (Double.isFinite(amount) && amount > 0) {
                totalSpend = totalSpend.add(BigDecimal.valueOf(amount));
            }

            String status = normalize(order.getStatus());
            orderStatuses.merge(status, 1, Integer::sum);
        }

        BigDecimal requestedAmount = BigDecimal.ZERO;
        int pendingRequests = 0;
        List<Map<String, Object>> alerts = new ArrayList<>();

        for (Requisition request : requisitions) {

            BigDecimal amount = request.getAmount() == null
                    ? BigDecimal.ZERO : request.getAmount();

            requestedAmount = requestedAmount.add(amount);

            String status = normalize(request.getStatus());

            if (status.contains("PENDING")) {
                pendingRequests++;
            }

            if (amount.compareTo(HIGH_VALUE) >= 0
                    && !status.contains("APPROVED")
                    && !status.contains("REJECTED")) {

                Map<String, Object> alert = new LinkedHashMap<>();
                alert.put("type", "HIGH_VALUE_REQUEST");
                alert.put("severity", "HIGH");
                alert.put("title", "High-value procurement request");
                alert.put("message",
                        "Request #" + request.getId()
                        + " for " + request.getItemName()
                        + " has an estimated value of ₹" + amount);
                alerts.add(alert);
            }
        }

        // Monthly spending for the latest six months
        Map<YearMonth, BigDecimal> monthlyTotals = new TreeMap<>();

        YearMonth currentMonth = YearMonth.now();

        for (int i = 5; i >= 0; i--) {
            monthlyTotals.put(
                    currentMonth.minusMonths(i),
                    BigDecimal.ZERO
            );
        }

        for (PurchaseOrder order : orders) {
            if (order.getOrderDate() == null) {
                continue;
            }

            YearMonth month = YearMonth.from(order.getOrderDate());

            if (monthlyTotals.containsKey(month)) {
                double amount = order.getTotalAmount();

                if (Double.isFinite(amount) && amount > 0) {
                    monthlyTotals.merge(
                            month,
                            BigDecimal.valueOf(amount),
                            BigDecimal::add
                    );
                }
            }
        }

        List<Map<String, Object>> monthlySpend = new ArrayList<>();

        monthlyTotals.forEach((month, amount) -> {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("month", month.toString());
            entry.put("amount", amount);
            monthlySpend.add(entry);
        });

        // Overdue delivery alerts
        LocalDate today = LocalDate.now();

        for (PurchaseOrder order : orders) {

            String status = normalize(order.getStatus());

            boolean incomplete =
                    order.getDeliveredQuantity() < order.getQuantity();

            boolean active =
                    !status.contains("DELIVERED")
                    && !status.contains("COMPLETED")
                    && !status.contains("CANCELLED")
                    && !status.contains("CLOSED");

            if (order.getExpectedDeliveryDate() != null
                    && order.getExpectedDeliveryDate().isBefore(today)
                    && incomplete && active) {

                Map<String, Object> alert = new LinkedHashMap<>();
                alert.put("type", "OVERDUE_DELIVERY");
                alert.put("severity", "HIGH");
                alert.put("title", "Overdue purchase order");
                alert.put("message",
                        "PO " + order.getOrderNumber()
                        + " from " + order.getSupplierName()
                        + " has an overdue delivery date.");
                alerts.add(alert);
            }
        }

        // Supplier risk indicators
        List<Map<String, Object>> supplierRisks = new ArrayList<>();

        for (SupplierPerformance performance : performances) {

            Supplier supplier = performance.getSupplier();

            if (supplier == null) {
                continue;
            }

            Integer delivery = performance.getDeliveryScore();
            Integer quality = performance.getQualityScore();

            if (delivery == null || quality == null) {
                continue;
            }

            double score = (delivery + quality) / 2.0;

            if (score < 60 || delivery < 50) {

                Map<String, Object> risk = new LinkedHashMap<>();

                risk.put("supplierId", supplier.getId());
                risk.put("supplierName", supplier.getSupplierName());
                risk.put("deliveryScore", delivery);
                risk.put("qualityScore", quality);
                risk.put("overallScore", score);
                risk.put("riskLevel", score < 40 ? "HIGH" : "MEDIUM");

                supplierRisks.add(risk);
            }
        }

        // Automatic recommendations
        List<String> recommendations = new ArrayList<>();

        if (pendingRequests > 0) {
            recommendations.add(
                    "Review " + pendingRequests
                    + " pending procurement requests to avoid approval delays."
            );
        }

        if (!supplierRisks.isEmpty()) {
            recommendations.add(
                    "Review suppliers with low delivery or quality scores "
                    + "before assigning new purchase orders."
            );
        }

        long overdueCount = alerts.stream()
                .filter(a -> "OVERDUE_DELIVERY".equals(a.get("type")))
                .count();

        if (overdueCount > 0) {
            recommendations.add(
                    "Follow up on " + overdueCount
                    + " overdue purchase orders with the respective suppliers."
            );
        }

        if (totalSpend.compareTo(BigDecimal.ZERO) > 0) {
            recommendations.add(
                    "Review monthly spending trends to identify "
                    + "opportunities for bulk purchasing and cost reduction."
            );
        }

        if (recommendations.isEmpty()) {
            recommendations.add(
                    "No major procurement issues were identified "
                    + "from the available records. Continue monitoring performance."
            );
        }

        // Final response
        Map<String, Object> result = new LinkedHashMap<>();

        result.put("totalSpend", totalSpend);
        result.put("totalPurchaseOrders", orders.size());
        result.put("totalRequisitions", requisitions.size());
        result.put("totalSuppliers", suppliers.size());
        result.put("pendingRequests", pendingRequests);
        result.put("requestedAmount", requestedAmount);
        result.put("orderStatuses", orderStatuses);
        result.put("monthlySpend", monthlySpend);
        result.put("alerts", alerts);
        result.put("supplierRisks", supplierRisks);
        result.put("recommendations", recommendations);
        result.put("generatedAt", java.time.LocalDateTime.now());

        return result;
    }

    private String normalize(String value) {
        return value == null
                ? ""
                : value.trim().toUpperCase(Locale.ROOT);
    }
}
