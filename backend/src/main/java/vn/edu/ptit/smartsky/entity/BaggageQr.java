package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "baggage_qr")
public class BaggageQr {
    @Id
    @Column(name = "baggage_tag", length = 20)
    private String baggageTag;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "pnr_code", nullable = false)
    private Booking booking;

    @Column(name = "weight_kg", nullable = false)
    private Double weightKg;

    @Column(name = "is_overweight")
    private Boolean isOverweight = false;

    @Column(name = "stage_idx")
    private Integer stageIdx = 0; // 0: Đã Check-in, 1: Qua băng chuyền, 2: Đã lên hầm tàu, 3: Đã trả hành lý

    @Column(name = "rfid_epc", length = 40)
    private String rfidEpc;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    public String getBaggageTag() { return baggageTag; }
    public void setBaggageTag(String baggageTag) { this.baggageTag = baggageTag; }
    public Booking getBooking() { return booking; }
    public void setBooking(Booking booking) { this.booking = booking; }
    public Double getWeightKg() { return weightKg; }
    public void setWeightKg(Double weightKg) { this.weightKg = weightKg; }
    public Boolean getIsOverweight() { return isOverweight; }
    public void setIsOverweight(Boolean isOverweight) { this.isOverweight = isOverweight; }
    public Integer getStageIdx() { return stageIdx; }
    public void setStageIdx(Integer stageIdx) { this.stageIdx = stageIdx; }
    public String getRfidEpc() { return rfidEpc; }
    public void setRfidEpc(String rfidEpc) { this.rfidEpc = rfidEpc; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
