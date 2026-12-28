package com.procureflow.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

@Entity
public class Supplier {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Supplier name is required")
    private String supplierName;

    private String companyName;

    @NotBlank(message = "Email is required")
    @Email(message = "Enter a valid email address")
    private String email;

    @Pattern(
        regexp = "^[0-9+() -]{7,20}$",
        message = "Enter a valid phone number"
    )
    private String phone;

    private String address;

    private String status = "ACTIVE";

    public Supplier() {}

    public Long getId() { return id; }

    public String getSupplierName() { return supplierName; }
    public void setSupplierName(String v) { supplierName = v; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String v) { companyName = v; }

    public String getEmail() { return email; }
    public void setEmail(String v) { email = v; }

    public String getPhone() { return phone; }
    public void setPhone(String v) { phone = v; }

    public String getAddress() { return address; }
    public void setAddress(String v) { address = v; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
