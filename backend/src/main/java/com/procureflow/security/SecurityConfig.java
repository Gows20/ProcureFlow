
package com.procureflow.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(
            HttpSecurity http,
            JwtFilter jwtFilter) throws Exception {

        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> {})
            .sessionManagement(session ->
                session.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
            )
            .authorizeHttpRequests(auth -> auth

                // Public authentication endpoints
                .requestMatchers("/api/auth/**").permitAll()

                // Allow CORS preflight requests
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                // Notification endpoints require authentication
                .requestMatchers("/api/notifications/**").authenticated()

                // Document history and downloads require authentication
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/documents/**"
                ).authenticated()

                // Document uploads require authentication
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/documents/**"
                ).authenticated()

                // Document editing is restricted to administrators
                .requestMatchers(
                    HttpMethod.PUT,
                    "/api/documents/**"
                ).hasRole("ADMIN")

                // Audit records are restricted to administrators
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/audit-logs/**"
                ).hasRole("ADMIN")

                // Approval permissions: Admin, Manager and Finance Officer
                .requestMatchers(
                    HttpMethod.PUT,
                    "/api/requisitions/*/approve",
                    "/api/requisitions/*/reject"
                ).hasAnyRole(
                    "ADMIN",
                    "MANAGER",
                    "FINANCE_OFFICER"
                )

                // Delete permissions
                .requestMatchers(HttpMethod.DELETE, "/api/**")
                .hasRole("ADMIN")

                // Supplier and department creation permissions
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/suppliers/**",
                    "/api/departments/**"
                ).hasRole("ADMIN")

                // Approval certificates require authentication
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/approval-certificates/**"
                ).authenticated()

                // Existing public GET API rule
                .requestMatchers(HttpMethod.GET, "/api/**").permitAll()

                // Other API operations require authentication
                .requestMatchers("/api/**").authenticated()

                .anyRequest().permitAll()
            )
            .addFilterBefore(
                jwtFilter,
                UsernamePasswordAuthenticationFilter.class
            );

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(List.of(
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5174",
            "http://localhost:5175",
            "http://127.0.0.1:5175",
            "http://localhost:5176",
            "http://127.0.0.1:5176"
        ));

        configuration.setAllowedMethods(List.of(
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS"
        ));

        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source =
            new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }
}
