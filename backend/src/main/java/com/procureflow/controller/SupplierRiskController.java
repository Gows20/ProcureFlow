package com.procureflow.controller;

import com.procureflow.dto.SupplierRiskAssessment;
import com.procureflow.service.SupplierRiskService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/supplier-risk")
public class SupplierRiskController {

    private final SupplierRiskService supplierRiskService;

    public SupplierRiskController(SupplierRiskService supplierRiskService) {
        this.supplierRiskService = supplierRiskService;
    }

    @GetMapping
    public List<SupplierRiskAssessment> getAllAssessments() {
        return supplierRiskService.getAllAssessments();
    }

    @GetMapping("/{supplierId}")
    public SupplierRiskAssessment getAssessment(@PathVariable Long supplierId) {
        try {
            return supplierRiskService.getAssessment(supplierId);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }
}
