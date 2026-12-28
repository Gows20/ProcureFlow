package com.procureflow.service;

import com.procureflow.model.Requisition;
import com.procureflow.repository.RequisitionRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.LocalDate;
import java.util.*;

@Service
public class ProcurementForecastService {

    private final RequisitionRepository requisitionRepository;

    public ProcurementForecastService(
        RequisitionRepository requisitionRepository
    ) {
        this.requisitionRepository = requisitionRepository;
    }

    public Map<String, Object> getOverview() {

        List<Requisition> requests = requisitionRepository.findAll();

        YearMonth currentMonth = YearMonth.now();
        List<Map<String, Object>> monthly = new ArrayList<>();

        Map<YearMonth, BigDecimal> monthlyTotals = new HashMap<>();

        for (int i = 5; i >= 0; i--) {
            monthlyTotals.put(
                currentMonth.minusMonths(i),
                BigDecimal.ZERO
            );
        }

        Map<String, BigDecimal> departmentTotals = new HashMap<>();

        BigDecimal totalDemand = BigDecimal.ZERO;
        int validRequests = 0;

        for (Requisition request : requests) {

            String status = request.getStatus() == null
                ? "" : request.getStatus().toUpperCase();

            if (status.equals("EXCEPTION")
                || status.equals("REJECTED")
                || status.equals("CANCELLED")) {
                continue;
            }

            BigDecimal amount = request.getAmount() == null
                ? BigDecimal.ZERO : request.getAmount();

            if (amount.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }

            validRequests++;
            totalDemand = totalDemand.add(amount);

            if (request.getCreatedAt() != null) {
                YearMonth month = YearMonth.from(
                    request.getCreatedAt()
                );

                if (monthlyTotals.containsKey(month)) {
                    monthlyTotals.put(
                        month,
                        monthlyTotals.get(month).add(amount)
                    );
                }
            }

            String department =
                request.getDepartmentName() == null
                    || request.getDepartmentName().isBlank()
                    ? "Unassigned"
                    : request.getDepartmentName();

            departmentTotals.merge(
                department,
                amount,
                BigDecimal::add
            );
        }

        BigDecimal recentTotal = BigDecimal.ZERO;

        for (int i = 2; i >= 0; i--) {
            recentTotal = recentTotal.add(
                monthlyTotals.getOrDefault(
                    currentMonth.minusMonths(i),
                    BigDecimal.ZERO
                )
            );
        }

        BigDecimal averageMonthly = recentTotal
            .divide(BigDecimal.valueOf(3), 2, RoundingMode.HALF_UP);

        for (Map.Entry<YearMonth, BigDecimal> entry
            : monthlyTotals.entrySet()) {

            Map<String, Object> point = new LinkedHashMap<>();
            point.put("month", entry.getKey().toString());
            point.put("amount", entry.getValue());

            monthly.add(point);
        }

        monthly.sort(Comparator.comparing(
            item -> item.get("month").toString()
        ));

        List<Map<String, Object>> forecast = new ArrayList<>();

        for (int i = 1; i <= 3; i++) {
            Map<String, Object> point = new LinkedHashMap<>();

            point.put(
                "month",
                currentMonth.plusMonths(i).toString()
            );

            point.put("forecastAmount", averageMonthly);
            forecast.add(point);
        }

        List<Map<String, Object>> departments = new ArrayList<>();

        departmentTotals.entrySet().stream()
            .sorted(Map.Entry.<String, BigDecimal>comparingByValue()
                .reversed())
            .forEach(entry -> {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("department", entry.getKey());
                item.put("totalAmount", entry.getValue());
                departments.add(item);
            });

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("totalDemand", totalDemand);
        result.put("validRequests", validRequests);
        result.put("averageMonthlyDemand", averageMonthly);
        result.put("monthlyHistory", monthly);
        result.put("nextThreeMonthsForecast", forecast);
        result.put("departmentForecast", departments);
        result.put(
            "method",
            "Three-month moving average based on submitted procurement requests"
        );

        return result;
    }
}
