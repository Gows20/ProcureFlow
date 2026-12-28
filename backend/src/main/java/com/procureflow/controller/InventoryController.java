package com.procureflow.controller;

import com.procureflow.model.InventoryItem;
import com.procureflow.model.StockMovement;
import com.procureflow.service.InventoryService;
import com.procureflow.service.InventoryService.ItemRequest;
import com.procureflow.service.InventoryService.MovementRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {
    private final InventoryService service;
    public InventoryController(InventoryService service){this.service=service;}
    @GetMapping("/dashboard") public Map<String,Object> dashboard(){return service.dashboard();}
    @GetMapping("/items") public List<InventoryItem> items(){return service.getItems();}
    @PostMapping("/items") @ResponseStatus(HttpStatus.CREATED) public InventoryItem create(@Valid @RequestBody ItemRequest r){return service.createItem(r);}
    @PutMapping("/items/{id}") public InventoryItem update(@PathVariable Long id,@Valid @RequestBody ItemRequest r){return service.updateItem(id,r);}
    @DeleteMapping("/items/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable Long id){service.deleteItem(id);}
    @GetMapping("/movements") public List<StockMovement> movements(@RequestParam(required=false) Long itemId){return itemId==null?service.getMovements():service.getMovements(itemId);}
    @PostMapping("/movements") @ResponseStatus(HttpStatus.CREATED) public StockMovement movement(@Valid @RequestBody MovementRequest r){return service.recordMovement(r);}
}
