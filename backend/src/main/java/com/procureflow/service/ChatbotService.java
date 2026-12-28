
package com.procureflow.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;

@Service
public class ChatbotService {

    public String getAIResponse(String message) {

        if (message == null || message.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Message cannot be empty"
            );
        }

        if (message.length() > 4000) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Message is too long"
            );
        }

        String question = message.toLowerCase(Locale.ROOT).trim();

        // GREETINGS
        if (contains(question, "hello", "hi", "hey", "good morning",
                "good evening", "good afternoon")) {
            return "Hello! Welcome to ProcureFlow AI Assistant. 😊\n\n"
                + "I'm here to help you understand and use ProcureFlow.\n\n"
                + "You can ask me about suppliers, procurement requests, "
                + "purchase orders, approvals, workflows, reports and more.";
        }

        if (contains(question, "thank you", "thanks")) {
            return "You're welcome! 😊 I'm always here to help "
                + "you with ProcureFlow.";
        }

        if (contains(question, "who are you", "your name", "what are you")) {
            return "I'm ProcureFlow AI Assistant, your procurement "
                + "management helper. I can guide you through the "
                + "different modules and features of ProcureFlow.";
        }

        // GENERAL PROJECT INFORMATION
        if (contains(question, "what is procureflow",
                "about procureflow", "project description",
                "explain the project")) {
            return "ProcureFlow is an Enterprise Procurement Management "
                + "System designed to simplify purchasing operations.\n\n"
                + "Its main features include:\n"
                + "1. Dashboard and analytics\n"
                + "2. Supplier Management\n"
                + "3. Procurement Requests\n"
                + "4. Multi-level Approval Workflow\n"
                + "5. Purchase Order Management\n"
                + "6. Workflow History\n"
                + "7. Supplier Performance\n"
                + "8. Approval Rules\n"
                + "9. Department Management\n"
                + "10. Reports and Activity Records";
        }

        // DASHBOARD
        if (contains(question, "dashboard", "overview", "statistics",
                "summary", "metrics")) {
            return "DASHBOARD\n\nThe ProcureFlow Dashboard provides "
                + "an overview of procurement activities.\n\n"
                + "It helps users monitor requests, purchase orders, "
                + "suppliers, pending approvals and procurement trends.\n\n"
                + "It gives management a quick view of the overall "
                + "procurement process.";
        }

        // SUPPLIERS
        if (contains(question, "supplier", "vendor")) {
            return "SUPPLIER MANAGEMENT\n\n"
                + "The Supplier Management module helps manage vendor "
                + "information in one place.\n\n"
                + "Users can:\n"
                + "- Add new suppliers.\n"
                + "- View supplier details.\n"
                + "- Update supplier information.\n"
                + "- Manage supplier records.\n"
                + "- Track supplier compliance and performance.\n\n"
                + "Supplier records help maintain organized vendor data.";
        }

        // PROCUREMENT REQUESTS
        if (contains(question, "requisition", "procurement request",
                "purchase request", "create request", "request")) {
            return "PROCUREMENT REQUESTS\n\n"
                + "A procurement request is a formal request to purchase "
                + "goods or services.\n\n"
                + "Typical steps:\n"
                + "1. Open Procurement Requests or Create Request.\n"
                + "2. Enter the item or service details.\n"
                + "3. Enter quantity and estimated cost.\n"
                + "4. Select the department and supplier if required.\n"
                + "5. Submit the request.\n"
                + "6. Track its approval status.\n\n"
                + "The request then follows the configured approval workflow.";
        }

        // APPROVAL CENTER
        if (contains(question, "approval center", "approve request",
                "pending approval", "reject request", "approver",
                "approval process", "approval")) {
            return "APPROVAL CENTER\n\n"
                + "The Approval Center allows authorized users to review "
                + "and process procurement requests.\n\n"
                + "The approval process may include:\n"
                + "1. Reviewing request details.\n"
                + "2. Checking the requested amount.\n"
                + "3. Approving or rejecting the request.\n"
                + "4. Moving it to the next approval level when required.\n"
                + "5. Tracking the final decision.\n\n"
                + "Access depends on the user's assigned role and permissions.";
        }

        // PURCHASE ORDERS
        if (contains(question, "purchase order", "po management",
                "generate po", "po status", "order fulfillment",
                "delivery status")) {
            return "PURCHASE ORDER MANAGEMENT\n\n"
                + "A Purchase Order (PO) is an official document sent "
                + "to a supplier to authorize a purchase.\n\n"
                + "The ProcureFlow PO module supports:\n"
                + "- Purchase order creation.\n"
                + "- Generating POs from approved requisitions.\n"
                + "- Viewing purchase order details.\n"
                + "- Tracking order status.\n"
                + "- Monitoring fulfillment and delivery information.\n"
                + "- Viewing purchase order history.\n\n"
                + "A purchase order helps track the purchasing process.";
        }

        // WORKFLOW HISTORY
        if (contains(question, "workflow history", "history",
                "approval history", "track workflow", "audit trail")) {
            return "WORKFLOW HISTORY\n\n"
                + "Workflow History records the progress of procurement "
                + "requests through the approval process.\n\n"
                + "It helps users understand:\n"
                + "- Previous workflow actions.\n"
                + "- Approval decisions.\n"
                + "- Current workflow status.\n"
                + "- Approval progress.\n"
                + "- Recorded activity details.\n\n"
                + "It improves transparency and traceability.";
        }

        // SUPPLIER PERFORMANCE
        if (contains(question, "supplier performance",
                "vendor performance", "delivery performance",
                "supplier rating", "supplier evaluation")) {
            return "SUPPLIER PERFORMANCE\n\n"
                + "This module helps evaluate supplier performance.\n\n"
                + "Common evaluation areas include:\n"
                + "- Delivery performance.\n"
                + "- Order fulfillment.\n"
                + "- Supplier reliability.\n"
                + "- Quality of supplied goods or services.\n\n"
                + "These indicators help management evaluate suppliers "
                + "and make informed purchasing decisions.";
        }

        // APPROVAL RULES
        if (contains(question, "approval rule", "approval limit",
                "threshold", "approval level", "approval configuration")) {
            return "APPROVAL RULES\n\n"
                + "Approval Rules define how procurement requests "
                + "are routed for authorization.\n\n"
                + "Rules can be configured using factors such as:\n"
                + "- Request amount.\n"
                + "- Department.\n"
                + "- Manager or approver.\n"
                + "- Approval level.\n\n"
                + "Multi-level approval helps ensure that requests "
                + "receive the required authorization.";
        }

        // DEPARTMENTS
        if (contains(question, "department", "organization",
                "department management")) {
            return "DEPARTMENT MANAGEMENT\n\n"
                + "The Departments module helps organize procurement "
                + "activities by department.\n\n"
                + "It supports department records and helps connect "
                + "procurement requests with the appropriate department.\n\n"
                + "Department information can also be used in approval routing.";
        }

        // REPORTS
        if (contains(question, "report", "analytics",
                "export", "excel", "download report")) {
            return "REPORTS\n\n"
                + "The Reports module helps users review procurement data.\n\n"
                + "Reports can help analyze:\n"
                + "- Procurement requests.\n"
                + "- Purchase orders.\n"
                + "- Supplier information.\n"
                + "- Approval activities.\n"
                + "- Procurement performance.\n\n"
                + "Use the available report and export options "
                + "in your ProcureFlow interface.";
        }

        // NOTIFICATIONS
        if (contains(question, "notification", "alert",
                "reminder", "message")) {
            return "NOTIFICATIONS\n\n"
                + "Notifications help users stay informed about "
                + "important procurement activities.\n\n"
                + "They can be used to communicate updates such as "
                + "request submissions, approval actions and workflow changes.\n\n"
                + "The exact notifications depend on the features enabled "
                + "in your ProcureFlow application.";
        }

        // USER ROLES AND SECURITY
        if (contains(question, "role", "admin", "manager",
                "permission", "security", "login", "authentication")) {
            return "USER ROLES AND SECURITY\n\n"
                + "ProcureFlow uses role-based access control (RBAC) "
                + "to manage access to application features.\n\n"
                + "Different users may have different permissions.\n\n"
                + "For example, administrators can manage system settings, "
                + "while authorized managers can handle approval activities.\n\n"
                + "Access depends on the permissions assigned to each account.";
        }

        // TECHNOLOGY
        if (contains(question, "technology", "tech stack",
                "spring boot", "react", "mysql", "backend", "frontend")) {
            return "PROCUREFLOW TECHNOLOGY\n\n"
                + "The ProcureFlow application uses:\n\n"
                + "- React.js: Frontend user interface.\n"
                + "- Spring Boot: Backend REST API development.\n"
                + "- Java: Backend programming language.\n"
                + "- MySQL: Relational database management.\n"
                + "- JWT: Authentication and authorization.\n"
                + "- REST APIs: Communication between frontend and backend.\n\n"
                + "These technologies work together to provide "
                + "a full-stack procurement management application.";
        }

        // HELP
        if (contains(question, "help", "what can you do",
                "features", "modules", "menu")) {
            return "I can help you with these ProcureFlow modules:\n\n"
                + "1. Dashboard\n"
                + "2. Supplier Management\n"
                + "3. Procurement Requests\n"
                + "4. Approval Center\n"
                + "5. Purchase Order Management\n"
                + "6. Workflow History\n"
                + "7. Supplier Performance\n"
                + "8. Approval Rules\n"
                + "9. Departments\n"
                + "10. Reports\n"
                + "11. Notifications\n"
                + "12. User Roles and Security\n\n"
                + "Ask me a question about any of these modules!";
        }

        // FALLBACK
        return "I'm your ProcureFlow Assistant. 😊\n\n"
            + "I can currently answer questions about ProcureFlow's "
            + "modules, procurement processes and application features.\n\n"
            + "I couldn't identify that question. Please try asking "
            + "about suppliers, purchase requests, approvals, purchase "
            + "orders, workflows, departments or reports.\n\n"
            + "Type 'help' to see what I can assist you with.";
    }

    private boolean contains(String question, String... keywords) {
        for (String keyword : keywords) {
            if (question.contains(keyword)) {
                return true;
            }
        }
        return false;
    }
}
