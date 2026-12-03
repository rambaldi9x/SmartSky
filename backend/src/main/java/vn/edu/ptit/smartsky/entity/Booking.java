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

    @Column(name = "trip_type", length = 25)
    private String tripType = "Một chiều";

    @Column(name = "ticket_type", length = 40)
    private String ticketType;

    @Column(name = "departure_date", length = 20)
    private String departureDate;

    @Column(name = "return_date", length = 20)
    private String returnDate;

    @Column(name = "paired_pnr", length = 12)
    private String pairedPnr;

    @Column(name = "baggage_kg")
    private Integer baggageKg = 7;

    @Column(name = "extra_baggage_kg")
    private Integer extraBaggageKg = 0;

    @Column(name = "passenger_title", length = 15)
    private String passengerTitle = "Ông";

    @Column(name = "adult_count")
    private Integer adultCount = 1;

    @Column(name = "child_count")
    private Integer childCount = 0;

    @Column(name = "infant_count")
    private Integer infantCount = 0;

    @Column(name = "promo_code", length = 30)
    private String promoCode;

    @Column(name = "discount_vnd")
    private Long discountVnd = 0L;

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
    public String getTripType() { return tripType != null ? tripType : "Một chiều"; }
    public void setTripType(String tripType) { this.tripType = tripType; }
    public String getTicketType() { return ticketType != null ? ticketType : ("Thương gia".equalsIgnoreCase(cabinClass) ? "Thương gia" : "Phổ thông Tiết kiệm"); }
    public void setTicketType(String ticketType) { this.ticketType = ticketType; }
    public String getDepartureDate() { return departureDate; }
    public void setDepartureDate(String departureDate) { this.departureDate = departureDate; }
    public String getReturnDate() { return returnDate; }
    public void setReturnDate(String returnDate) { this.returnDate = returnDate; }
    public String getPairedPnr() { return pairedPnr; }
    public void setPairedPnr(String pairedPnr) { this.pairedPnr = pairedPnr; }
    public Integer getBaggageKg() { return baggageKg != null ? baggageKg : ("Thương gia".equalsIgnoreCase(cabinClass) ? 32 : 7); }
    public void setBaggageKg(Integer baggageKg) { this.baggageKg = baggageKg; }
    public Integer getExtraBaggageKg() { return extraBaggageKg != null ? extraBaggageKg : 0; }
    public void setExtraBaggageKg(Integer extraBaggageKg) { this.extraBaggageKg = extraBaggageKg; }
    public String getPassengerTitle() { return passengerTitle != null ? passengerTitle : "Ông"; }
    public void setPassengerTitle(String passengerTitle) { this.passengerTitle = passengerTitle; }
    public Integer getAdultCount() { return adultCount != null ? adultCount : 1; }
    public void setAdultCount(Integer adultCount) { this.adultCount = adultCount; }
    public Integer getChildCount() { return childCount != null ? childCount : 0; }
    public void setChildCount(Integer childCount) { this.childCount = childCount; }
    public Integer getInfantCount() { return infantCount != null ? infantCount : 0; }
    public void setInfantCount(Integer infantCount) { this.infantCount = infantCount; }
    public String getPromoCode() { return promoCode; }
    public void setPromoCode(String promoCode) { this.promoCode = promoCode; }
    public Long getDiscountVnd() { return discountVnd != null ? discountVnd : 0L; }
    public void setDiscountVnd(Long discountVnd) { this.discountVnd = discountVnd; }
}
