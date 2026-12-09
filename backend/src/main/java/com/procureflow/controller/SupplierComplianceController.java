package com.procureflow.controller;

import com.procureflow.model.Supplier;
import com.procureflow.model.SupplierCompliance;
import com.procureflow.repository.SupplierComplianceRepository;
import com.procureflow.repository.SupplierRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/supplier-compliance")
@CrossOrigin(origins = "*")
public class SupplierComplianceController {

    private final SupplierComplianceRepository complianceRepository;
    private final SupplierRepository supplierRepository;

    public SupplierComplianceController(
            SupplierComplianceRepository complianceRepository,
            SupplierRepository supplierRepository) {
        this.complianceRepository = complianceRepository;
        this.supplierRepository = supplierRepository;
    }

    @GetMapping
    public List<SupplierCompliance> getAllCompliance() {
        return complianceRepository.findAll();
    }

    @GetMapping("/supplier/{supplierId}")
    public List<SupplierCompliance> getBySupplier(
            @PathVariable Long supplierId) {
        return complianceRepository.findBySupplierId(supplierId);
    }

    @GetMapping("/status/{status}")
    public List<SupplierCompliance> getByStatus(
            @PathVariable String status) {
        return complianceRepository.findByVerificationStatus(status);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupplierCompliance createCompliance(
            @RequestBody SupplierCompliance compliance) {

        if (compliance.getSupplier() == null ||
                compliance.getSupplier().getId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Supplier ID is required");
        }

        Supplier supplier = supplierRepository
                .findById(compliance.getSupplier().getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Supplier not found"));

        if (compliance.getDocumentName() == null ||
                compliance.getDocumentName().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Document name is required");
        }

        if (compliance.getExpiryDate() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Expiry date is required");
        }

        compliance.setSupplier(supplier);

        if (compliance.getVerificationStatus() == null ||
                compliance.getVerificationStatus().isBlank()) {
            compliance.setVerificationStatus("PENDING");
        }

        return complianceRepository.save(compliance);
    }

    @PutMapping("/{id}")
    public SupplierCompliance updateCompliance(
            @PathVariable Long id,
            @RequestBody SupplierCompliance updated) {

        SupplierCompliance existing = complianceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Compliance record not found"));

        if (updated.getDocumentName() == null ||
                updated.getDocumentName().isBlank() ||
                updated.getExpiryDate() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Document name and expiry date are required");
        }

        if (updated.getSupplier() != null &&
                updated.getSupplier().getId() != null) {
            Supplier supplier = supplierRepository
                    .findById(updated.getSupplier().getId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Supplier not found"));
            existing.setSupplier(supplier);
        }

        existing.setDocumentName(updated.getDocumentName());
        existing.setRegistrationNumber(updated.getRegistrationNumber());
        existing.setVerificationStatus(updated.getVerificationStatus());
        existing.setExpiryDate(updated.getExpiryDate());
        existing.setRemarks(updated.getRemarks());

        return complianceRepository.save(existing);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCompliance(@PathVariable Long id) {
        if (!complianceRepository.existsById(id)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Compliance record not found");
        }

        complianceRepository.deleteById(id);
    }
}