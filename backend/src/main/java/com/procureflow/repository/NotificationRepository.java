
package com.procureflow.repository;

import com.procureflow.model.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    List<Notification> findByRecipientUsernameOrderByCreatedAtDesc(
        String recipientUsername
    );

    long countByRecipientUsernameAndReadFalse(String recipientUsername);

    Optional<Notification> findByIdAndRecipientUsername(
        Long id,
        String recipientUsername
    );

    List<Notification> findByRecipientUsernameAndReadFalse(
        String recipientUsername
    );
}
