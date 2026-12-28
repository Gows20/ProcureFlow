
package com.procureflow.controller;

import com.procureflow.model.Notification;
import com.procureflow.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public ResponseEntity<List<Notification>> getNotifications(
            Authentication authentication) {

        String username = authentication.getName();

        return ResponseEntity.ok(
                notificationService.getNotifications(username)
        );
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(
            Authentication authentication) {

        String username = authentication.getName();

        return ResponseEntity.ok(
                Map.of("unreadCount",
                        notificationService.getUnreadCount(username))
        );
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<?> markAsRead(
            @PathVariable Long id,
            Authentication authentication) {

        String username = authentication.getName();

        return notificationService.markAsRead(id, username)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/read-all")
    public ResponseEntity<Map<String, Object>> markAllAsRead(
            Authentication authentication) {

        String username = authentication.getName();

        int updated = notificationService.markAllAsRead(username);

        return ResponseEntity.ok(Map.of(
                "message", "All notifications marked as read",
                "updatedCount", updated
        ));
    }
}
