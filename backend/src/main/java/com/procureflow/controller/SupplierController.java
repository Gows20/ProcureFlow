
package com.procureflow.controller;

import com.procureflow.model.Supplier;
import com.procureflow.repository.SupplierRepository;
import com.procureflow.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/suppliers")
public class SupplierController {

    private final SupplierRepository repo;
    private final AuditLogService auditLogService;

    public SupplierController(SupplierRepository r, AuditLogService auditLogService) {
        repo = r;
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public List<Supplier> all() {
        return repo.findAll();
    }

    @PostMapping
    public Supplier create(@Valid @RequestBody Supplier s, HttpServletRequest request) {

        if (repo.existsByEmailIgnoreCase(s.getEmail())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Supplier email already exists"
            );
        }

        Supplier saved = repo.save(s);
        auditLogService.logCurrentUser("CREATE", "SUPPLIER", saved.getId(), "Created supplier: " + saved.getSupplierName(), request.getRemoteAddr());
        return saved;
    }

    @PutMapping("/{id}")
    public Supplier update(
        @PathVariable Long id,
        @Valid @RequestBody Supplier s,
        HttpServletRequest request
    ) {
        Supplier x = repo.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Supplier not found"
            ));

        if (repo.existsByEmailIgnoreCaseAndIdNot(s.getEmail(), id)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Supplier email already exists"
            );
        }

        x.setSupplierName(s.getSupplierName());
        x.setCompanyName(s.getCompanyName());
        x.setEmail(s.getEmail());
        x.setPhone(s.getPhone());
        x.setAddress(s.getAddress());
        x.setStatus(s.getStatus());

        Supplier saved = repo.save(x);
        auditLogService.logCurrentUser("UPDATE", "SUPPLIER", saved.getId(), "Updated supplier: " + saved.getSupplierName(), request.getRemoteAddr());
        return saved;
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id, HttpServletRequest request) {
        if (!repo.existsById(id)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Supplier not found"
            );
        }

        repo.deleteById(id);
        auditLogService.logCurrentUser("DELETE", "SUPPLIER", id, "Deleted supplier", request.getRemoteAddr());
    }
}
