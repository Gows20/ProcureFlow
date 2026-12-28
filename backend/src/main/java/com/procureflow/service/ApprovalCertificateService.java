package com.procureflow.service;

import com.procureflow.model.Requisition;
import com.procureflow.model.WorkflowHistory;
import com.procureflow.repository.RequisitionRepository;
import com.procureflow.repository.WorkflowHistoryRepository;

import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Element;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class ApprovalCertificateService {

    private final RequisitionRepository requisitionRepository;
    private final WorkflowHistoryRepository historyRepository;

    public ApprovalCertificateService(
        RequisitionRepository requisitionRepository,
        WorkflowHistoryRepository historyRepository
    ) {
        this.requisitionRepository = requisitionRepository;
        this.historyRepository = historyRepository;
    }

    public byte[] generateCertificate(Long requisitionId) {

        Requisition requisition = requisitionRepository.findById(requisitionId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Requisition not found"
            ));

        if (!"APPROVED".equalsIgnoreCase(requisition.getStatus())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Certificate is available only for fully approved requisitions"
            );
        }

        List<WorkflowHistory> approvals =
            historyRepository.findByRequisitionIdOrderByCreatedAtAsc(requisitionId)
                .stream()
                .filter(h -> h.getAction() != null &&
                    h.getAction().startsWith("APPROVED_LEVEL_"))
                .toList();

        if (approvals.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "No approval records found for this requisition"
            );
        }

        try (ByteArrayOutputStream output = new ByteArrayOutputStream()) {

            Document document = new Document();
            PdfWriter.getInstance(document, output);
            document.open();

            Font titleFont = FontFactory.getFont(
                FontFactory.HELVETICA,
                20,
                Font.BOLD
            );

            Font headingFont = FontFactory.getFont(
                FontFactory.HELVETICA,
                13,
                Font.BOLD
            );

            Font normalFont = FontFactory.getFont(
                FontFactory.HELVETICA,
                10,
                Font.NORMAL
            );

            Font footerFont = FontFactory.getFont(
                FontFactory.HELVETICA,
                9,
                Font.ITALIC
            );

            Paragraph title = new Paragraph(
                "PROCUREFLOW",
                titleFont
            );
            title.setAlignment(Element.ALIGN_CENTER);
            document.add(title);

            Paragraph subtitle = new Paragraph(
                "DIGITAL APPROVAL CERTIFICATE",
                headingFont
            );
            subtitle.setAlignment(Element.ALIGN_CENTER);
            document.add(subtitle);

            document.add(new Paragraph(" "));
            document.add(new Paragraph(
                "Certificate ID: PF-AC-" + requisitionId,
                normalFont
            ));

            document.add(new Paragraph(
                "Generated At: " +
                LocalDateTime.now().format(
                    DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss")
                ),
                normalFont
            ));

            document.add(new Paragraph(" "));
            document.add(new Paragraph(
                "REQUISITION DETAILS",
                headingFont
            ));

            document.add(new Paragraph(
                "Requisition ID: " + requisition.getId(),
                normalFont
            ));

            document.add(new Paragraph(
                "Item: " + requisition.getItemName(),
                normalFont
            ));

            document.add(new Paragraph(
                "Quantity: " + requisition.getQuantity(),
                normalFont
            ));

            document.add(new Paragraph(
                "Department: " + requisition.getDepartmentName(),
                normalFont
            ));

            document.add(new Paragraph(
                "Requested By: " + requisition.getRequestedBy(),
                normalFont
            ));

            document.add(new Paragraph(
                "Amount: " + requisition.getAmount(),
                normalFont
            ));

            document.add(new Paragraph(
                "Final Status: " + requisition.getStatus(),
                normalFont
            ));

            document.add(new Paragraph(" "));
            document.add(new Paragraph(
                "APPROVAL HISTORY",
                headingFont
            ));
            document.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(4);
            table.setWidthPercentage(100);
            table.setWidths(new float[]{1.2f, 2f, 2f, 2.5f});

            addHeaderCell(table, "Level");
            addHeaderCell(table, "Approver");
            addHeaderCell(table, "Decision");
            addHeaderCell(table, "Date and Time");

            for (WorkflowHistory approval : approvals) {

                String action = approval.getAction();
                String level = action.replace("APPROVED_LEVEL_", "");

                table.addCell(new Phrase(level, normalFont));
                table.addCell(new Phrase(
                    safe(approval.getActor()),
                    normalFont
                ));
                table.addCell(new Phrase("APPROVED", normalFont));
                table.addCell(new Phrase(
                    approval.getCreatedAt() == null
                        ? "Not available"
                        : approval.getCreatedAt().format(
                            DateTimeFormatter.ofPattern(
                                "dd-MM-yyyy HH:mm:ss"
                            )
                        ),
                    normalFont
                ));
            }

            document.add(table);
            document.add(new Paragraph(" "));
            document.add(new Paragraph(
                "VERIFICATION",
                headingFont
            ));

            document.add(new Paragraph(
                "This certificate represents the approval records stored " +
                "in the ProcureFlow system for the above requisition.",
                normalFont
            ));

            document.add(new Paragraph(
                "Verification ID: PF-AC-" + requisitionId,
                normalFont
            ));

            document.add(new Paragraph(" "));
            Paragraph footer = new Paragraph(
                "Generated electronically by ProcureFlow Enterprise " +
                "Procurement System.",
                footerFont
            );
            footer.setAlignment(Element.ALIGN_CENTER);
            document.add(footer);

            document.close();

            return output.toByteArray();

        } catch (DocumentException | IOException e) {
            throw new IllegalStateException(
                "Unable to generate approval certificate",
                e
            );
        }
    }

    private void addHeaderCell(PdfPTable table, String text) {
        PdfPCell cell = new PdfPCell(new Phrase(
            text,
            FontFactory.getFont(
                FontFactory.HELVETICA,
                10,
                Font.BOLD
            )
        ));

        cell.setHorizontalAlignment(Element.ALIGN_CENTER);
        cell.setPadding(6);
        table.addCell(cell);
    }

    private String safe(String value) {
        return value == null || value.isBlank()
            ? "Not available"
            : value;
    }
}

