package com.procureflow.service;

import com.procureflow.model.InventoryItem;
import com.procureflow.model.StockMovement;
import com.procureflow.repository.InventoryItemRepository;
import com.procureflow.repository.StockMovementRepository;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class InventoryService {
    private final InventoryItemRepository items;
    private final StockMovementRepository movements;
    public InventoryService(InventoryItemRepository items, StockMovementRepository movements){this.items=items;this.movements=movements;}

    public List<InventoryItem> getItems(){return items.findAll();}
    public InventoryItem createItem(ItemRequest r){
        validateItem(r);
        if(items.existsBySkuIgnoreCase(r.sku.trim())) throw new ResponseStatusException(HttpStatus.CONFLICT,"SKU already exists");
        InventoryItem item=new InventoryItem(); apply(item,r); return items.save(item);
    }
    public InventoryItem updateItem(Long id, ItemRequest r){
        validateItem(r);
        InventoryItem item=items.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Inventory item not found"));
        if(items.existsBySkuIgnoreCaseAndIdNot(r.sku.trim(),id)) throw new ResponseStatusException(HttpStatus.CONFLICT,"SKU already exists");
        // Quantity is changed only through stock movements to preserve the audit trail.
        apply(item,r); return items.save(item);
    }
    private void apply(InventoryItem i, ItemRequest r){i.setSku(r.sku);i.setItemName(r.itemName);i.setCategory(r.category);i.setUnit(r.unit);i.setMinimumStockLevel(r.minimumStockLevel);i.setUnitCost(r.unitCost);i.setDescription(r.description);i.setStatus(r.status);}
    private void validateItem(ItemRequest r){
        if(r==null || blank(r.sku) || blank(r.itemName)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"SKU and item name are required");
        if(r.minimumStockLevel==null || r.minimumStockLevel.signum()<0 || r.unitCost==null || r.unitCost.signum()<0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Minimum stock and unit cost cannot be negative");
    }
    public void deleteItem(Long id){
        InventoryItem item=items.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Inventory item not found"));
        if(!movements.findByItemIdOrderByCreatedAtDesc(id).isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Cannot delete an item with stock movement history. Set its status to INACTIVE instead.");
        items.delete(item);
    }
    public List<StockMovement> getMovements(){return movements.findAllByOrderByCreatedAtDesc();}
    public List<StockMovement> getMovements(Long itemId){return movements.findByItemIdOrderByCreatedAtDesc(itemId);}
    @Transactional
    public StockMovement recordMovement(MovementRequest r){
        if(r==null || r.itemId==null || r.quantity==null || r.quantity.signum()<=0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Select an item and enter a quantity greater than zero");
        String type=r.movementType==null?"":r.movementType.trim().toUpperCase();
        if(!type.equals("IN") && !type.equals("OUT")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Movement type must be IN or OUT");
        InventoryItem item=items.findById(r.itemId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Inventory item not found"));
        BigDecimal current=item.getQuantityOnHand()==null?BigDecimal.ZERO:item.getQuantityOnHand();
        if(type.equals("OUT") && current.compareTo(r.quantity)<0) throw new ResponseStatusException(HttpStatus.CONFLICT,"Insufficient stock. Available quantity: "+current.stripTrailingZeros().toPlainString());
        item.setQuantityOnHand(type.equals("IN")?current.add(r.quantity):current.subtract(r.quantity));
        items.save(item);
        StockMovement m=new StockMovement();m.setItem(item);m.setMovementType(type);m.setQuantity(r.quantity);m.setReference(r.reference);m.setNotes(r.notes);return movements.save(m);
    }
    public Map<String,Object> dashboard(){
        List<InventoryItem> all=items.findAll();
        BigDecimal stockValue=BigDecimal.ZERO; long low=0; long out=0;
        for(InventoryItem i:all){BigDecimal qty=nvl(i.getQuantityOnHand());stockValue=stockValue.add(qty.multiply(nvl(i.getUnitCost())));if(qty.compareTo(nvl(i.getMinimumStockLevel()))<=0)low++;if(qty.signum()==0)out++;}
        Map<String,Object> m=new LinkedHashMap<>();m.put("totalItems",all.size());m.put("totalUnits",all.stream().map(i->nvl(i.getQuantityOnHand())).reduce(BigDecimal.ZERO,BigDecimal::add));m.put("stockValue",stockValue);m.put("lowStockItems",low);m.put("outOfStockItems",out);return m;
    }
    private BigDecimal nvl(BigDecimal v){return v==null?BigDecimal.ZERO:v;}
    private boolean blank(String s){return s==null||s.isBlank();}
    public static class ItemRequest {public String sku;public String itemName;public String category;public String unit;public BigDecimal minimumStockLevel;public BigDecimal unitCost;public String description;public String status;}
    public static class MovementRequest {public Long itemId;public String movementType;public BigDecimal quantity;public String reference;public String notes;}
}
