
package com.procureflow.controller;

import com.procureflow.model.Category;
import com.procureflow.repository.CategoryRepository;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {

    private final CategoryRepository repo;

    public CategoryController(CategoryRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    public List<Category> getAll() {
        return repo.findAll();
    }

    @PostMapping
    public Category create(@Valid @RequestBody Category category) {

        if (repo.existsByCategoryNameIgnoreCase(
                category.getCategoryName())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Category already exists"
            );
        }

        return repo.save(category);
    }

    @PutMapping("/{id}")
    public Category update(
        @PathVariable Long id,
        @Valid @RequestBody Category category
    ) {
        Category existing = repo.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Category not found"
            ));

        if (repo.existsByCategoryNameIgnoreCaseAndIdNot(
                category.getCategoryName(), id)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Category already exists"
            );
        }

        existing.setCategoryName(category.getCategoryName());
        existing.setDescription(category.getDescription());
        existing.setStatus(category.getStatus());

        return repo.save(existing);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        if (!repo.existsById(id)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Category not found"
            );
        }

        repo.deleteById(id);
    }
}
