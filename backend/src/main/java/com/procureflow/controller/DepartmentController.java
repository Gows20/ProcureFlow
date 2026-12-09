package com.procureflow.controller;
import com.procureflow.model.Department;
import com.procureflow.repository.DepartmentRepository;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.List;
@RestController @RequestMapping("/api/departments")
public class DepartmentController {
 private final DepartmentRepository repo; public DepartmentController(DepartmentRepository r){repo=r;}
 @GetMapping public List<Department> all(){return repo.findAll();}
 @PostMapping public Department create(@Valid @RequestBody Department d){return repo.save(d);}
 @PutMapping("/{id}") public Department update(@PathVariable Long id,@Valid @RequestBody Department d){Department x=repo.findById(id).orElseThrow();x.setName(d.getName());x.setDescription(d.getDescription());return repo.save(x);}
 @DeleteMapping("/{id}") public void delete(@PathVariable Long id){repo.deleteById(id);}
}
