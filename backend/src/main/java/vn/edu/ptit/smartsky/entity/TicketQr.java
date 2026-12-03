package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ticket_qr")
public class TicketQr {
    @Id
    @Column(name = "ticket_id", length = 25)
    private String ticketId;

    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "pnr_code", unique = true, nullable = false)
    private Booking booking;

    @Column(name = "qr_payload", nullable = false, columnDefinition = "TEXT")
    private String qrPayload;

    @Column(name = "hmac_sig", nullable = false, length = 128)
    private String hmacSig;

    @Column(name = "checkin_status", length = 30)
    private String checkinStatus = "Chờ Check-in";

    @Column(name = "checkin_time")
    private LocalDateTime checkinTime;

    public String getTicketId() { return ticketId; }
    public void setTicketId(String ticketId) { this.ticketId = ticketId; }
    public Booking getBooking() { return booking; }
    public void setBooking(Booking booking) { this.booking = booking; }
    public String getQrPayload() { return qrPayload; }
    public void setQrPayload(String qrPayload) { this.qrPayload = qrPayload; }
    public String getHmacSig() { return hmacSig; }
    public void setHmacSig(String hmacSig) { this.hmacSig = hmacSig; }
    public String getCheckinStatus() { return checkinStatus; }
    public void setCheckinStatus(String checkinStatus) { this.checkinStatus = checkinStatus; }
    public LocalDateTime getCheckinTime() { return checkinTime; }
    public void setCheckinTime(LocalDateTime checkinTime) { this.checkinTime = checkinTime; }
}
