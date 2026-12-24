package com.procureflow.controller;

import com.procureflow.model.AppUser;
import com.procureflow.repository.AppUserRepository;
import com.procureflow.security.JwtService;
import com.procureflow.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AppUserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuditLogService auditLogService;

    public AuthController(AppUserRepository users, PasswordEncoder encoder,
                          JwtService jwt, AuditLogService auditLogService) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.auditLogService = auditLogService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body,
                                   HttpServletRequest request) {
        String username = body.get("username");
        String password = body.get("password");
        String ip = request.getRemoteAddr();

        if (username == null || password == null || username.isBlank() || password.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Username and password are required"));
        }

        AppUser user = users.findByUsername(username.trim()).orElse(null);
        if (user == null || !encoder.matches(password, user.getPassword())) {
            auditLogService.log(username.trim(), "LOGIN_FAILED", "AUTHENTICATION", null,
                    "Unsuccessful login attempt", ip);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid username or password"));
        }

        auditLogService.log(user.getUsername(), "LOGIN_SUCCESS", "AUTHENTICATION", user.getId(),
                "User signed in successfully", ip);

        return ResponseEntity.ok(Map.of(
                "token", jwt.generateToken(user),
                "username", user.getUsername(),
                "role", user.getRole(),
                "message", "Login successful"
        ));
    }
}
