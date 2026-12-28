
package com.procureflow.controller;

import com.procureflow.service.BudgetService;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/budgets")
public class BudgetController {

    private final BudgetService budgetService;

    public BudgetController(BudgetService budgetService) {
        this.budgetService = budgetService;
    }

    public static class BudgetRequest {
        @NotNull
        private Long departmentId;

        @NotNull
        @Min(2000)
        private Integer fiscalYear;

        @NotNull
        @DecimalMin("0.01")
        private BigDecimal allocatedAmount;

        public Long getDepartmentId() { return departmentId; }
        public void setDepartmentId(Long departmentId) { this.departmentId = departmentId; }

        public Integer getFiscalYear() { return fiscalYear; }
        public void setFiscalYear(Integer fiscalYear) { this.fiscalYear = fiscalYear; }

        public BigDecimal getAllocatedAmount() { return allocatedAmount; }
        public void setAllocatedAmount(BigDecimal allocatedAmount) { this.allocatedAmount = allocatedAmount; }
    }

    @GetMapping
    public List<Map<String, Object>> all() {
        return budgetService.getDashboard();
    }

    @GetMapping("/{id}")
    public Map<String, Object> one(@PathVariable Long id) {
        return budgetService.getDashboardById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody BudgetRequest request) {
        return budgetService.create(
                request.getDepartmentId(),
                request.getFiscalYear(),
                request.getAllocatedAmount()
        );
    }

    @PutMapping("/{id}")
    public Map<String, Object> update(@PathVariable Long id, @RequestBody BudgetRequest request) {
        return budgetService.update(
                id,
                request.getDepartmentId(),
                request.getFiscalYear(),
                request.getAllocatedAmount()
        );
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        budgetService.delete(id);
    }
}
