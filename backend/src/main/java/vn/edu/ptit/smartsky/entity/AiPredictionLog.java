package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ai_prediction_log")
public class AiPredictionLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "log_id")
    private Integer logId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "flight_id", nullable = false)
    private Flight flight;

    @Column(nullable = false, length = 40)
    private String weather;

    @Column(name = "traffic_density", nullable = false, length = 40)
    private String trafficDensity;

    @Column(name = "ground_pct", nullable = false)
    private Integer groundPct;

    @Column(name = "delay_prob", nullable = false)
    private Integer delayProb;

    @Column(name = "risk_level", nullable = false, length = 25)
    private String riskLevel;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String advice;

    @Column(name = "predicted_at")
    private LocalDateTime predictedAt = LocalDateTime.now();

    public Integer getLogId() { return logId; }
    public void setLogId(Integer logId) { this.logId = logId; }
    public Flight getFlight() { return flight; }
    public void setFlight(Flight flight) { this.flight = flight; }
    public String getWeather() { return weather; }
    public void setWeather(String weather) { this.weather = weather; }
    public String getTrafficDensity() { return trafficDensity; }
    public void setTrafficDensity(String trafficDensity) { this.trafficDensity = trafficDensity; }
    public Integer getGroundPct() { return groundPct; }
    public void setGroundPct(Integer groundPct) { this.groundPct = groundPct; }
    public Integer getDelayProb() { return delayProb; }
    public void setDelayProb(Integer delayProb) { this.delayProb = delayProb; }
    public String getRiskLevel() { return riskLevel; }
    public void setRiskLevel(String riskLevel) { this.riskLevel = riskLevel; }
    public String getAdvice() { return advice; }
    public void setAdvice(String advice) { this.advice = advice; }
    public LocalDateTime getPredictedAt() { return predictedAt; }
    public void setPredictedAt(LocalDateTime predictedAt) { this.predictedAt = predictedAt; }
}
