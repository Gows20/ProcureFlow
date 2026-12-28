package com.procureflow.repository;

import com.procureflow.model.Budget;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BudgetRepository extends JpaRepository<Budget, Long> {
    List<Budget> findAllByOrderByFiscalYearDescDepartmentIdAsc();
    Optional<Budget> findByDepartmentIdAndFiscalYear(Long departmentId, Integer fiscalYear);
    boolean existsByDepartmentIdAndFiscalYear(Long departmentId, Integer fiscalYear);
    boolean existsByDepartmentIdAndFiscalYearAndIdNot(Long departmentId, Integer fiscalYear, Long id);
}
