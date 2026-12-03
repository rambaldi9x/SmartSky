package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "route")
public class Route {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "route_id")
    private Integer routeId;

    @Column(name = "origin_code", nullable = false, length = 3)
    private String originCode;

    @Column(name = "dest_code", nullable = false, length = 3)
    private String destCode;

    @Column(name = "distance_km", nullable = false)
    private Integer distanceKm;

    @Column(name = "std_duration_min", nullable = false)
    private Integer stdDurationMin;

    public Integer getRouteId() { return routeId; }
    public void setRouteId(Integer routeId) { this.routeId = routeId; }
    public String getOriginCode() { return originCode; }
    public void setOriginCode(String originCode) { this.originCode = originCode; }
    public String getDestCode() { return destCode; }
    public void setDestCode(String destCode) { this.destCode = destCode; }
    public Integer getDistanceKm() { return distanceKm; }
    public void setDistanceKm(Integer distanceKm) { this.distanceKm = distanceKm; }
    public Integer getStdDurationMin() { return stdDurationMin; }
    public void setStdDurationMin(Integer stdDurationMin) { this.stdDurationMin = stdDurationMin; }
}
