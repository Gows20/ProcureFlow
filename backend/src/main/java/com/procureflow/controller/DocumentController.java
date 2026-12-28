
package com.procureflow.controller;

import com.procureflow.model.Document;
import com.procureflow.service.DocumentService;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.util.List;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    // Upload a document and attach it to a purchase order
    @PostMapping("/upload")
    public ResponseEntity<Document> uploadDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam("purchaseOrderId") Long purchaseOrderId,
            @RequestParam(value = "documentType", required = false) String documentType) {

        Document savedDocument = documentService.upload(
                file, purchaseOrderId, documentType
        );

        return ResponseEntity.ok(savedDocument);
    }

    // View all documents or documents for one purchase order
    @GetMapping
    public ResponseEntity<List<Document>> getDocuments(
            @RequestParam(required = false) Long purchaseOrderId) {

        List<Document> documents = purchaseOrderId == null
                ? documentService.getAllDocuments()
                : documentService.getDocumentsByPurchaseOrder(purchaseOrderId);

        return ResponseEntity.ok(documents);
    }

    // Download a document
    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> downloadDocument(@PathVariable Long id)
            throws IOException {

        Document document = documentService.getDocument(id);

        var filePath = documentService.getFilePath(document);
        Resource resource = new UrlResource(filePath.toUri());

        if (!resource.exists() || !resource.isReadable()) {
            return ResponseEntity.notFound().build();
        }

        String contentType = Files.probeContentType(filePath);

        if (contentType == null) {
            contentType = MediaType.APPLICATION_OCTET_STREAM_VALUE;
        }

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" +
                                document.getOriginalFileName().replace("\"", "") + "\""
                )
                .body(resource);
    }

    // Delete a document
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteDocument(@PathVariable Long id) {
        documentService.deleteDocument(id);
        return ResponseEntity.noContent().build();
    }

    // Edit document details or replace the uploaded file
    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Document> updateDocument(
            @PathVariable Long id,
            @RequestParam(value = "documentType", required = false) String documentType,
            @RequestParam(value = "file", required = false) MultipartFile replacementFile) {

        Document updatedDocument = documentService.updateDocument(
                id,
                documentType,
                replacementFile
        );

        return ResponseEntity.ok(updatedDocument);
    }
}