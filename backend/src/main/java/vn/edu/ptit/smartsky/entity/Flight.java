package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "flight")
public class Flight {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "flight_id")
    private Integer flightId;

    @Column(name = "flight_no", unique = true, nullable = false, length = 12)
    private String flightNo;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "route_id", nullable = false)
    private Route route;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "aircraft_id", nullable = false)
    private Aircraft aircraft;

    @Column(name = "dep_time", nullable = false, length = 25)
    private String depTime;

    @Column(name = "arr_time", nullable = false, length = 25)
    private String arrTime;

    @Column(nullable = false, length = 10)
    private String gate;

    @Column(length = 30)
    private String status = "Đúng giờ";

    public Integer getFlightId() { return flightId; }
    public void setFlightId(Integer flightId) { this.flightId = flightId; }
    public String getFlightNo() { return flightNo; }
    public void setFlightNo(String flightNo) { this.flightNo = flightNo; }
    public Route getRoute() { return route; }
    public void setRoute(Route route) { this.route = route; }
    public Aircraft getAircraft() { return aircraft; }
    public void setAircraft(Aircraft aircraft) { this.aircraft = aircraft; }
    public String getDepTime() { return depTime; }
    public void setDepTime(String depTime) { this.depTime = depTime; }
    public String getArrTime() { return arrTime; }
    public void setArrTime(String arrTime) { this.arrTime = arrTime; }
    public String getGate() { return gate; }
    public void setGate(String gate) { this.gate = gate; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
