package vn.edu.ptit.smartsky.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "flight_crew")
public class FlightCrewAssignment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "assignment_id")
    private Integer assignmentId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "flight_id", nullable = false)
    private Flight flight;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "crew_id", nullable = false)
    private CrewMember crew;

    @Column(name = "assigned_role", nullable = false, length = 40)
    private String assignedRole;

    @Column(name = "duty_hours")
    private Double dutyHours = 2.5;

    public Integer getAssignmentId() { return assignmentId; }
    public void setAssignmentId(Integer assignmentId) { this.assignmentId = assignmentId; }
    public Flight getFlight() { return flight; }
    public void setFlight(Flight flight) { this.flight = flight; }
    public CrewMember getCrew() { return crew; }
    public void setCrew(CrewMember crew) { this.crew = crew; }
    public String getAssignedRole() { return assignedRole; }
    public void setAssignedRole(String assignedRole) { this.assignedRole = assignedRole; }
    public Double getDutyHours() { return dutyHours; }
    public void setDutyHours(Double dutyHours) { this.dutyHours = dutyHours; }
}
