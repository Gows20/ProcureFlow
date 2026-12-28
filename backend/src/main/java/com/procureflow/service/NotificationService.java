
package com.procureflow.service;

import com.procureflow.model.Notification;
import com.procureflow.repository.NotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class NotificationService {

    private final NotificationRepository repository;

    public NotificationService(NotificationRepository repository) {
        this.repository = repository;
    }

    public List<Notification> getNotifications(String username) {
        return repository.findByRecipientUsernameOrderByCreatedAtDesc(username);
    }

    public long getUnreadCount(String username) {
        return repository.countByRecipientUsernameAndReadFalse(username);
    }

    public Notification createNotification(
            String username,
            String title,
            String message,
            String type,
            String referenceType,
            Long referenceId) {

        Notification notification = new Notification();

        notification.setRecipientUsername(username);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setType(type);
        notification.setReferenceType(referenceType);
        notification.setReferenceId(referenceId);
        notification.setRead(false);

        return repository.save(notification);
    }

    @Transactional
    public Optional<Notification> markAsRead(Long id, String username) {

        Optional<Notification> result =
                repository.findByIdAndRecipientUsername(id, username);

        result.ifPresent(notification -> {
            notification.setRead(true);
            repository.save(notification);
        });

        return result;
    }

    @Transactional
    public int markAllAsRead(String username) {

        List<Notification> unread =
                repository.findByRecipientUsernameAndReadFalse(username);

        unread.forEach(notification -> notification.setRead(true));

        repository.saveAll(unread);

        return unread.size();
    }
}
