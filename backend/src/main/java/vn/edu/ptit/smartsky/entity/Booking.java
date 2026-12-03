package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "booking", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"flight_id", "seat_no"})
})
public class Booking {
    @Id
    @Column(name = "pnr_code", length = 12)
    private String pnrCode;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "passenger_id", nullable = false)
    private Passenger passenger;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "flight_id", nullable = false)
    private Flight flight;

    @Column(name = "seat_no", nullable = false, length = 6)
    private String seatNo;

    @Column(name = "cabin_class", nullable = false, length = 25)
    private String cabinClass;

    @Column(name = "fare_vnd", nullable = false)
    private Long fareVnd;

    @Column(length = 30)
    private String status = "Đã xác nhận";

    @Column(name = "booked_at")
    private LocalDateTime bookedAt = LocalDateTime.now();

    public String getPnrCode() { return pnrCode; }
    public void setPnrCode(String pnrCode) { this.pnrCode = pnrCode; }
    public Passenger getPassenger() { return passenger; }
    public void setPassenger(Passenger passenger) { this.passenger = passenger; }
    public Flight getFlight() { return flight; }
    public void setFlight(Flight flight) { this.flight = flight; }
    public String getSeatNo() { return seatNo; }
    public void setSeatNo(String seatNo) { this.seatNo = seatNo; }
    public String getCabinClass() { return cabinClass; }
    public void setCabinClass(String cabinClass) { this.cabinClass = cabinClass; }
    public Long getFareVnd() { return fareVnd; }
    public void setFareVnd(Long fareVnd) { this.fareVnd = fareVnd; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getBookedAt() { return bookedAt; }
    public void setBookedAt(LocalDateTime bookedAt) { this.bookedAt = bookedAt; }
}
