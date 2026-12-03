package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "crew_member")
public class CrewMember {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "crew_id")
    private Integer crewId;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(nullable = false, length = 40)
    private String role;

    @Column(name = "license_no", unique = true, nullable = false, length = 40)
    private String licenseNo;

    @Column(name = "monthly_hours")
    private Double monthlyHours = 0.0;

    @Column(length = 30)
    private String status = "Đang trực";

    public Integer getCrewId() { return crewId; }
    public void setCrewId(Integer crewId) { this.crewId = crewId; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getLicenseNo() { return licenseNo; }
    public void setLicenseNo(String licenseNo) { this.licenseNo = licenseNo; }
    public Double getMonthlyHours() { return monthlyHours; }
    public void setMonthlyHours(Double monthlyHours) { this.monthlyHours = monthlyHours; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
