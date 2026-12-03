package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "airport")
public class Airport {
    @Id
    @Column(name = "airport_code", length = 3)
    private String airportCode;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 80)
    private String city;

    @Column(length = 60)
    private String country = "Việt Nam";

    @Column(name = "gates_count", nullable = false)
    private Integer gatesCount;

    @Column(length = 30)
    private String status = "Hoạt động";

    public String getAirportCode() { return airportCode; }
    public void setAirportCode(String airportCode) { this.airportCode = airportCode; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public Integer getGatesCount() { return gatesCount; }
    public void setGatesCount(Integer gatesCount) { this.gatesCount = gatesCount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
