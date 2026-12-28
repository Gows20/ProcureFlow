package com.procureflow.controller;

import com.procureflow.service.ApprovalCertificateService;
import com.procureflow.repository.RequisitionRepository;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/approval-certificates")
public class ApprovalCertificateController {

    private final ApprovalCertificateService certificateService;
    private final RequisitionRepository requisitionRepository;

    public ApprovalCertificateController(
        ApprovalCertificateService certificateService,
        RequisitionRepository requisitionRepository
    ) {
        this.certificateService = certificateService;
        this.requisitionRepository = requisitionRepository;
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<byte[]> downloadCertificate(
        @PathVariable Long id
    ) {
        byte[] pdf = certificateService.generateCertificate(id);

        return ResponseEntity.ok()
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=ProcureFlow_Approval_Certificate_" +
                    id + ".pdf"
            )
            .contentType(MediaType.APPLICATION_PDF)
            .contentLength(pdf.length)
            .body(pdf);
    }

    @GetMapping("/{id}/verify")
    public ResponseEntity<Map<String, Object>> verifyCertificate(
        @PathVariable Long id
    ) {
        var requisition = requisitionRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Requisition not found"
            ));

        boolean approved =
            "APPROVED".equalsIgnoreCase(requisition.getStatus());

        return ResponseEntity.ok(Map.of(
            "certificateId", "PF-AC-" + id,
            "requisitionId", id,
            "itemName", requisition.getItemName() == null
                ? "" : requisition.getItemName(),
            "status", requisition.getStatus() == null
                ? "UNKNOWN" : requisition.getStatus(),
            "verified", approved,
            "message", approved
                ? "Certificate is valid. Requisition is fully approved."
                : "Certificate is not valid. Requisition is not fully approved."
        ));
    }
}
