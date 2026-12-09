package com.procureflow.security;

import com.procureflow.model.AppUser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {
    @Value("${app.jwt.secret}") private String secret;
    @Value("${app.jwt.expiration-ms}") private long expiration;
    private SecretKey key(){ return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8)); }
    public String generateToken(AppUser user){
        Date now=new Date();
        return Jwts.builder().subject(user.getUsername()).claim("role",user.getRole())
            .issuedAt(now).expiration(new Date(now.getTime()+expiration)).signWith(key()).compact();
    }
    public String username(String token){ return Jwts.parser().verifyWith(key()).build().parseSignedClaims(token).getPayload().getSubject(); }
    public String role(String token){ return Jwts.parser().verifyWith(key()).build().parseSignedClaims(token).getPayload().get("role",String.class); }
}
