
package com.procureflow.controller;

import com.procureflow.model.Supplier;
import com.procureflow.repository.SupplierRepository;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/suppliers")
public class SupplierController {

    private final SupplierRepository repo;

    public SupplierController(SupplierRepository r) {
        repo = r;
    }

    @GetMapping
    public List<Supplier> all() {
        return repo.findAll();
    }

    @PostMapping
    public Supplier create(@Valid @RequestBody Supplier s) {

        if (repo.existsByEmailIgnoreCase(s.getEmail())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Supplier email already exists"
            );
        }

        return repo.save(s);
    }

    @PutMapping("/{id}")
    public Supplier update(
        @PathVariable Long id,
        @Valid @RequestBody Supplier s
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

        return repo.save(x);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        if (!repo.existsById(id)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Supplier not found"
            );
        }

        repo.deleteById(id);
    }
}
