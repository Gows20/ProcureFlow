package com.procureflow.service;

import com.procureflow.model.Budget;
import com.procureflow.model.Department;
import com.procureflow.model.PurchaseOrder;
import com.procureflow.model.Requisition;
import com.procureflow.repository.BudgetRepository;
import com.procureflow.repository.DepartmentRepository;
import com.procureflow.repository.PurchaseOrderRepository;
import com.procureflow.repository.RequisitionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class BudgetService {

    private final BudgetRepository budgetRepository;
    private final DepartmentRepository departmentRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final RequisitionRepository requisitionRepository;

    public BudgetService(
            BudgetRepository budgetRepository,
            DepartmentRepository departmentRepository,
            PurchaseOrderRepository purchaseOrderRepository,
            RequisitionRepository requisitionRepository) {
        this.budgetRepository = budgetRepository;
        this.departmentRepository = departmentRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.requisitionRepository = requisitionRepository;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getDashboard() {
        return budgetRepository.findAllByOrderByFiscalYearDescDepartmentIdAsc()
                .stream().map(this::toDashboardRow).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDashboardById(Long id) {
        Budget budget = budgetRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Budget not found"));
        return toDashboardRow(budget);
    }

    @Transactional
    public Map<String, Object> create(Long departmentId, Integer fiscalYear, BigDecimal allocatedAmount) {
        validateInput(departmentId, fiscalYear, allocatedAmount);
        Department department = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Department not found"));

        if (budgetRepository.existsByDepartmentIdAndFiscalYear(departmentId, fiscalYear)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A budget already exists for this department and fiscal year");
        }

        Budget budget = new Budget();
        budget.setDepartmentId(department.getId());
        budget.setFiscalYear(fiscalYear);
        budget.setAllocatedAmount(allocatedAmount.setScale(2, RoundingMode.HALF_UP));
        return toDashboardRow(budgetRepository.save(budget));
    }

    @Transactional
    public Map<String, Object> update(Long id, Long departmentId, Integer fiscalYear, BigDecimal allocatedAmount) {
        validateInput(departmentId, fiscalYear, allocatedAmount);
        Budget budget = budgetRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Budget not found"));

        Department department = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Department not found"));

        if (budgetRepository.existsByDepartmentIdAndFiscalYearAndIdNot(departmentId, fiscalYear, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A budget already exists for this department and fiscal year");
        }

        budget.setDepartmentId(department.getId());
        budget.setFiscalYear(fiscalYear);
        budget.setAllocatedAmount(allocatedAmount.setScale(2, RoundingMode.HALF_UP));
        return toDashboardRow(budgetRepository.save(budget));
    }

    @Transactional
    public void delete(Long id) {
        if (!budgetRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Budget not found");
        }
        budgetRepository.deleteById(id);
    }

    private void validateInput(Long departmentId, Integer fiscalYear, BigDecimal amount) {
        if (departmentId == null || fiscalYear == null || amount == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "departmentId, fiscalYear and allocatedAmount are required");
        }
        if (fiscalYear < 2000 || fiscalYear > 2100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fiscal year must be between 2000 and 2100");
        }
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Allocated amount must be greater than zero");
        }
    }

    private Map<String, Object> toDashboardRow(Budget budget) {
        Department department = departmentRepository.findById(budget.getDepartmentId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Department for this budget no longer exists"));

        String departmentName = normalize(department.getName());

        Set<Long> departmentRequisitionIds = requisitionRepository.findAll().stream()
                .filter(r -> normalize(r.getDepartmentName()).equalsIgnoreCase(departmentName))
                .map(Requisition::getId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        BigDecimal actualSpend = purchaseOrderRepository.findAll().stream()
                .filter(po -> po.getRequisitionId() != null
                        && departmentRequisitionIds.contains(po.getRequisitionId()))
                .filter(po -> po.getOrderDate() != null
                        && po.getOrderDate().getYear() == budget.getFiscalYear())
                .map(PurchaseOrder::getTotalAmount)
                .filter(value -> Double.isFinite(value) && value > 0)
                .map(BigDecimal::valueOf)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal allocated = budget.getAllocatedAmount() == null
                ? BigDecimal.ZERO : budget.getAllocatedAmount();
        BigDecimal remaining = allocated.subtract(actualSpend).setScale(2, RoundingMode.HALF_UP);

        BigDecimal utilization = BigDecimal.ZERO;
        if (allocated.compareTo(BigDecimal.ZERO) > 0) {
            utilization = actualSpend.multiply(BigDecimal.valueOf(100))
                    .divide(allocated, 2, RoundingMode.HALF_UP);
        }

        String status;
        if (actualSpend.compareTo(allocated) > 0) {
            status = "EXCEEDED";
        } else if (utilization.compareTo(BigDecimal.valueOf(80)) >= 0) {
            status = "WARNING";
        } else {
            status = "WITHIN_BUDGET";
        }

        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", budget.getId());
        row.put("departmentId", department.getId());
        row.put("departmentName", department.getName());
        row.put("fiscalYear", budget.getFiscalYear());
        row.put("allocatedAmount", allocated);
        row.put("actualSpend", actualSpend);
        row.put("remainingBudget", remaining);
        row.put("utilizationPercentage", utilization);
        row.put("status", status);
        row.put("spendingBasis", "Purchase orders linked to requisitions in this department");
        return row;
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ");
    }
}
