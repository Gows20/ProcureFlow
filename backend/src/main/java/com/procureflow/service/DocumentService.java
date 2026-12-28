
package com.procureflow.service;

import com.procureflow.model.Document;
import com.procureflow.repository.DocumentRepository;
import com.procureflow.repository.PurchaseOrderRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final Path storageLocation;

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024;

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "pdf", "png", "jpg", "jpeg",
            "doc", "docx", "xls", "xlsx"
    );

    public DocumentService(
            DocumentRepository documentRepository,
            PurchaseOrderRepository purchaseOrderRepository,
            @Value("${app.documents.storage-dir:uploads/documents}") String storageDirectory) {

        this.documentRepository = documentRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;

        try {
            this.storageLocation = Paths.get(storageDirectory)
                    .toAbsolutePath().normalize();

            Files.createDirectories(this.storageLocation);
        } catch (IOException e) {
            throw new IllegalStateException(
                    "Could not initialize document storage.", e
            );
        }
    }

    private String validateFile(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Please select a file."
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Maximum file size is 10 MB."
            );
        }

        String name = Paths.get(
                file.getOriginalFilename() == null
                        ? "document"
                        : file.getOriginalFilename()
        ).getFileName().toString();

        int dot = name.lastIndexOf('.');
        String extension = dot >= 0
                ? name.substring(dot + 1).toLowerCase()
                : "";

        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Unsupported file type."
            );
        }

        return name;
    }

    // Upload document
    @Transactional
    public Document upload(
            MultipartFile file,
            Long purchaseOrderId,
            String documentType) {

        String originalName = validateFile(file);

        if (purchaseOrderId == null ||
                !purchaseOrderRepository.existsById(purchaseOrderId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Purchase order not found."
            );
        }

        String extension = originalName.substring(
                originalName.lastIndexOf('.') + 1
        ).toLowerCase();

        String storedName = UUID.randomUUID() + "." + extension;
        Path target = storageLocation.resolve(storedName).normalize();

        if (!target.startsWith(storageLocation)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid file path."
            );
        }

        try {
            Files.copy(file.getInputStream(), target);

            Document document = new Document();
            document.setPurchaseOrderId(purchaseOrderId);
            document.setOriginalFileName(originalName);
            document.setStoredFileName(storedName);
            document.setContentType(
                    file.getContentType() == null
                            ? "application/octet-stream"
                            : file.getContentType()
            );
            document.setFileSize(file.getSize());
            document.setDocumentType(
                    documentType == null || documentType.isBlank()
                            ? "Supporting Document"
                            : documentType.trim()
            );
            document.setUploadedBy(
                    SecurityContextHolder.getContext()
                            .getAuthentication().getName()
            );

            return documentRepository.save(document);

        } catch (IOException e) {
            try {
                Files.deleteIfExists(target);
            } catch (IOException ignored) {
            }

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not save uploaded document."
            );
        }
    }

    // Get all documents
    public List<Document> getAllDocuments() {
        return documentRepository.findAll();
    }

    // Get documents by purchase order
    public List<Document> getDocumentsByPurchaseOrder(Long purchaseOrderId) {
        return documentRepository
                .findByPurchaseOrderIdOrderByUploadedAtDesc(purchaseOrderId);
    }

    // Get document by ID
    public Document getDocument(Long id) {
        return documentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Document not found."
                ));
    }

    // Get stored file path
    public Path getFilePath(Document document) {

        Path filePath = storageLocation
                .resolve(document.getStoredFileName()).normalize();

        if (!filePath.startsWith(storageLocation)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid file path."
            );
        }

        return filePath;
    }

    // Edit document details or replace uploaded file
    @Transactional
    public Document updateDocument(
            Long id,
            String documentType,
            MultipartFile replacementFile) {

        Document document = getDocument(id);

        if (documentType != null && !documentType.isBlank()) {
            document.setDocumentType(documentType.trim());
        }

        if (replacementFile == null || replacementFile.isEmpty()) {
            return documentRepository.save(document);
        }

        String originalName = validateFile(replacementFile);

        String extension = originalName.substring(
                originalName.lastIndexOf('.') + 1
        ).toLowerCase();

        String storedName = UUID.randomUUID() + "." + extension;
        Path newPath = storageLocation.resolve(storedName).normalize();

        if (!newPath.startsWith(storageLocation)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid file path."
            );
        }

        Path oldPath = getFilePath(document);

        try {
            Files.copy(replacementFile.getInputStream(), newPath);

            document.setOriginalFileName(originalName);
            document.setStoredFileName(storedName);
            document.setContentType(
                    replacementFile.getContentType() == null
                            ? "application/octet-stream"
                            : replacementFile.getContentType()
            );
            document.setFileSize(replacementFile.getSize());

            Document updated = documentRepository.save(document);

            try {
                Files.deleteIfExists(oldPath);
            } catch (IOException ignored) {
                // Updated document remains available.
            }

            return updated;

        } catch (IOException | RuntimeException e) {

            try {
                Files.deleteIfExists(newPath);
            } catch (IOException ignored) {
            }

            if (e instanceof ResponseStatusException responseException) {
                throw responseException;
            }

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not update document."
            );
        }
    }

    // Delete document
    @Transactional
    public void deleteDocument(Long id) {

        Document document = getDocument(id);

        try {
            Files.deleteIfExists(getFilePath(document));
            documentRepository.delete(document);

        } catch (IOException e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not delete document."
            );
        }
    }
}
