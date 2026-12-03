package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "aircraft")
public class Aircraft {
    @Id
    @Column(name = "aircraft_id", length = 15)
    private String aircraftId;

    @Column(nullable = false, length = 60)
    private String model;

    @Column(name = "seat_capacity", nullable = false)
    private Integer seatCapacity;

    @Column(name = "flight_hours")
    private Double flightHours = 0.0;

    @Column(name = "hour_limit")
    private Double hourLimit = 1500.0;

    @Column(length = 30)
    private String status = "Sẵn sàng";

    public String getAircraftId() { return aircraftId; }
    public void setAircraftId(String aircraftId) { this.aircraftId = aircraftId; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public Integer getSeatCapacity() { return seatCapacity; }
    public void setSeatCapacity(Integer seatCapacity) { this.seatCapacity = seatCapacity; }
    public Double getFlightHours() { return flightHours; }
    public void setFlightHours(Double flightHours) { this.flightHours = flightHours; }
    public Double getHourLimit() { return hourLimit; }
    public void setHourLimit(Double hourLimit) { this.hourLimit = hourLimit; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
