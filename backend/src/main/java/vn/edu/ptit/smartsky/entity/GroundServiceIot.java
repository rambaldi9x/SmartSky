package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ground_service_iot")
public class GroundServiceIot {
    @Id
    @Column(name = "sensor_id", length = 20)
    private String sensorId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "flight_id", nullable = false)
    private Flight flight;

    @Column(name = "sensor_name", nullable = false, length = 80)
    private String sensorName;

    @Column(name = "service_type", nullable = false, length = 40)
    private String serviceType; // FUEL, ENGINE_TEMP, STAIR, CATERING

    @Column(name = "telemetry_val", nullable = false)
    private Double telemetryVal;

    @Column(nullable = false, length = 10)
    private String unit;

    @Column(name = "alert_threshold", nullable = false)
    private Double alertThreshold;

    @Column(length = 30)
    private String status = "Bình thường";

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    public String getSensorId() { return sensorId; }
    public void setSensorId(String sensorId) { this.sensorId = sensorId; }
    public Flight getFlight() { return flight; }
    public void setFlight(Flight flight) { this.flight = flight; }
    public String getSensorName() { return sensorName; }
    public void setSensorName(String sensorName) { this.sensorName = sensorName; }
    public String getServiceType() { return serviceType; }
    public void setServiceType(String serviceType) { this.serviceType = serviceType; }
    public Double getTelemetryVal() { return telemetryVal; }
    public void setTelemetryVal(Double telemetryVal) { this.telemetryVal = telemetryVal; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public Double getAlertThreshold() { return alertThreshold; }
    public void setAlertThreshold(Double alertThreshold) { this.alertThreshold = alertThreshold; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
