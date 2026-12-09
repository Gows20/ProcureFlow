
package com.procureflow.controller;

import com.procureflow.model.SupplierPerformance;
import com.procureflow.repository.SupplierPerformanceRepository;
import com.procureflow.repository.SupplierRepository;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/supplier-performance")
public class SupplierPerformanceController {

    private final SupplierPerformanceRepository repo;
    private final SupplierRepository supplierRepo;

    public SupplierPerformanceController(
        SupplierPerformanceRepository repo,
        SupplierRepository supplierRepo
    ) {
        this.repo = repo;
        this.supplierRepo = supplierRepo;
    }

    @GetMapping
    public List<SupplierPerformance> getAll() {
        return repo.findAll();
    }

    @GetMapping("/supplier/{supplierId}")
    public SupplierPerformance getBySupplier(
        @PathVariable Long supplierId
    ) {
        return repo.findBySupplierId(supplierId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Supplier performance not found"
            ));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupplierPerformance create(
        @Valid @RequestBody SupplierPerformance performance
    ) {
        validateSupplier(performance);

        Long supplierId = performance.getSupplier().getId();

        if (repo.existsBySupplierId(supplierId)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Performance record already exists for this supplier"
            );
        }

        return repo.save(performance);
    }

    @PutMapping("/{id}")
    public SupplierPerformance update(
        @PathVariable Long id,
        @Valid @RequestBody SupplierPerformance performance
    ) {
        SupplierPerformance existing = repo.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Performance record not found"
            ));

        validateSupplier(performance);

        Long supplierId = performance.getSupplier().getId();

        if (repo.existsBySupplierIdAndIdNot(supplierId, id)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Performance record already exists for this supplier"
            );
        }

        existing.setSupplier(performance.getSupplier());
        existing.setDeliveryScore(performance.getDeliveryScore());
        existing.setQualityScore(performance.getQualityScore());
        existing.setRemarks(performance.getRemarks());

        return repo.save(existing);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        if (!repo.existsById(id)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Performance record not found"
            );
        }

        repo.deleteById(id);
    }

    private void validateSupplier(SupplierPerformance performance) {
        if (performance.getSupplier() == null ||
            performance.getSupplier().getId() == null ||
            !supplierRepo.existsById(
                performance.getSupplier().getId())) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Valid supplier is required"
            );
        }

        if (performance.getDeliveryScore() == null ||
            performance.getQualityScore() == null) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Delivery and quality scores are required"
            );
        }
    }
}

