package com.procureflow.controller;

import com.procureflow.model.AppUser;
import com.procureflow.repository.AppUserRepository;
import com.procureflow.security.JwtService;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AppUserRepository users; private final PasswordEncoder encoder; private final JwtService jwt;
    public AuthController(AppUserRepository users,PasswordEncoder encoder,JwtService jwt){this.users=users;this.encoder=encoder;this.jwt=jwt;}
    @PostMapping("/login") public ResponseEntity<?> login(@RequestBody Map<String,String> body){
        String username=body.get("username"), password=body.get("password");
        if(username==null||password==null||username.isBlank()||password.isBlank())
            return ResponseEntity.badRequest().body(Map.of("message","Username and password are required"));
        AppUser u=users.findByUsername(username.trim()).orElse(null);
        if(u==null||!encoder.matches(password,u.getPassword()))
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message","Invalid username or password"));
        return ResponseEntity.ok(Map.of("token",jwt.generateToken(u),"username",u.getUsername(),"role",u.getRole(),"message","Login successful"));
    }
}
