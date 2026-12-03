package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_notification_setting")
public class UserNotificationSetting {
    @Id
    @Column(length = 50)
    private String username;

    @Column(name = "enable_flight_alerts")
    private Boolean enableFlightAlerts = true;

    @Column(name = "enable_booking_qr")
    private Boolean enableBookingQr = true;

    @Column(name = "enable_baggage_iot")
    private Boolean enableBaggageIot = true;

    @Column(name = "enable_maintenance_ai")
    private Boolean enableMaintenanceAi = true;

    @Column(name = "enable_system_security")
    private Boolean enableSystemSecurity = true;

    @Column(name = "email_digest")
    private Boolean emailDigest = false;

    @Column(name = "sound_alert")
    private Boolean soundAlert = true;

    @Column(name = "last_read_at")
    private LocalDateTime lastReadAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public Boolean getEnableFlightAlerts() { return enableFlightAlerts; }
    public void setEnableFlightAlerts(Boolean enableFlightAlerts) { this.enableFlightAlerts = enableFlightAlerts; }

    public Boolean getEnableBookingQr() { return enableBookingQr; }
    public void setEnableBookingQr(Boolean enableBookingQr) { this.enableBookingQr = enableBookingQr; }

    public Boolean getEnableBaggageIot() { return enableBaggageIot; }
    public void setEnableBaggageIot(Boolean enableBaggageIot) { this.enableBaggageIot = enableBaggageIot; }

    public Boolean getEnableMaintenanceAi() { return enableMaintenanceAi; }
    public void setEnableMaintenanceAi(Boolean enableMaintenanceAi) { this.enableMaintenanceAi = enableMaintenanceAi; }

    public Boolean getEnableSystemSecurity() { return enableSystemSecurity; }
    public void setEnableSystemSecurity(Boolean enableSystemSecurity) { this.enableSystemSecurity = enableSystemSecurity; }

    public Boolean getEmailDigest() { return emailDigest; }
    public void setEmailDigest(Boolean emailDigest) { this.emailDigest = emailDigest; }

    public Boolean getSoundAlert() { return soundAlert; }
    public void setSoundAlert(Boolean soundAlert) { this.soundAlert = soundAlert; }

    public LocalDateTime getLastReadAt() { return lastReadAt; }
    public void setLastReadAt(LocalDateTime lastReadAt) { this.lastReadAt = lastReadAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
