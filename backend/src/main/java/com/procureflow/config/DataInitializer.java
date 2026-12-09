package com.procureflow.config;

import com.procureflow.model.AppUser;
import com.procureflow.repository.AppUserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataInitializer {
    @Bean CommandLineRunner seedUsers(AppUserRepository repo, PasswordEncoder encoder){
        return args -> {
            create(repo,encoder,"admin","Admin@123","ADMIN");
            create(repo,encoder,"manager","Manager@123","MANAGER");
            create(repo,encoder,"employee","Employee@123","EMPLOYEE");
        };
    }
    private void create(AppUserRepository r,PasswordEncoder e,String u,String p,String role){
        if(r.findByUsername(u).isEmpty()) r.save(new AppUser(u,e.encode(p),role));
    }
}
