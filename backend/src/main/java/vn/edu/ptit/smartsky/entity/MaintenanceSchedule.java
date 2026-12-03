package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "maintenance_schedule")
public class MaintenanceSchedule {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "maint_id")
    private Integer maintId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "aircraft_id", nullable = false)
    private Aircraft aircraft;

    @Column(name = "check_type", nullable = false, length = 50)
    private String checkType;

    @Column(name = "scheduled_date", nullable = false, length = 20)
    private String scheduledDate;

    @Column(name = "technician_lead", length = 80)
    private String technicianLead = "Tổ Kỹ thuật MRO SmartSky";

    @Column(length = 30)
    private String status = "Đang bảo dưỡng";

    @Column(columnDefinition = "TEXT")
    private String notes;

    public Integer getMaintId() { return maintId; }
    public void setMaintId(Integer maintId) { this.maintId = maintId; }
    public Aircraft getAircraft() { return aircraft; }
    public void setAircraft(Aircraft aircraft) { this.aircraft = aircraft; }
    public String getCheckType() { return checkType; }
    public void setCheckType(String checkType) { this.checkType = checkType; }
    public String getScheduledDate() { return scheduledDate; }
    public void setScheduledDate(String scheduledDate) { this.scheduledDate = scheduledDate; }
    public String getTechnicianLead() { return technicianLead; }
    public void setTechnicianLead(String technicianLead) { this.technicianLead = technicianLead; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
