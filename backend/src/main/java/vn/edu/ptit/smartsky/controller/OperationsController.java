package vn.edu.ptit.smartsky.controller;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.ptit.smartsky.dto.ApiDtos.*;
import vn.edu.ptit.smartsky.entity.*;
import vn.edu.ptit.smartsky.service.MasterAndFlightService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class OperationsController {
    private final MasterAndFlightService service;

    public OperationsController(MasterAndFlightService service) {
        this.service = service;
    }

    @GetMapping("/airports")
    public List<Airport> getAirports() { return service.getAllAirports(); }

    @PostMapping("/airports")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public Airport createAirport(@Valid @RequestBody AirportRequest req, Authentication auth) {
        return service.createAirport(req, auth.getName());
    }

    @PutMapping("/airports/{code}")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public Airport updateAirport(@PathVariable String code, @Valid @RequestBody AirportUpdateRequest req, Authentication auth) {
        return service.updateAirport(code, req, auth.getName());
    }

    @PatchMapping("/airports/{code}/toggle-status")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public Airport toggleAirportStatus(@PathVariable String code, Authentication auth) {
        return service.toggleAirportStatus(code, auth.getName());
    }

    @GetMapping("/routes")
    public List<Route> getRoutes() { return service.getAllRoutes(); }

    @PostMapping("/routes")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public Route createRoute(@Valid @RequestBody RouteRequest req, Authentication auth) {
        return service.createRoute(req, auth.getName());
    }

    @GetMapping("/flights")
    public List<Flight> getFlights() { return service.getAllFlights(); }

    @PostMapping("/flights")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public Flight createFlight(@Valid @RequestBody FlightCreateRequest req, Authentication auth) {
        return service.createFlight(req, auth.getName());
    }

    @PatchMapping("/flights/{flightId}/cycle-status")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND')")
    public Flight cycleFlightStatus(@PathVariable Integer flightId, Authentication auth) {
        return service.cycleFlightStatus(flightId, auth.getName());
    }

    @PatchMapping("/flights/{flightId}/status")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND')")
    public Flight updateFlightStatus(@PathVariable Integer flightId, @Valid @RequestBody FlightStatusRequest req, Authentication auth) {
        return service.updateFlightStatus(flightId, req.status(), auth.getName());
    }

    @PatchMapping("/flights/{flightId}/gate")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND')")
    public Flight updateFlightGate(@PathVariable Integer flightId, @Valid @RequestBody FlightGateRequest req, Authentication auth) {
        return service.updateFlightGate(flightId, req.gate(), auth.getName());
    }

    @GetMapping("/aircrafts")
    public List<Aircraft> getAircrafts() { return service.getAllAircrafts(); }

    @PostMapping("/aircrafts")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','MRO')")
    public Aircraft createAircraft(@Valid @RequestBody AircraftCreateRequest req, Authentication auth) {
        return service.createAircraft(req, auth.getName());
    }

    @PatchMapping("/aircrafts/{aircraftId}/add-hours")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','MRO')")
    public Aircraft addAircraftHours(@PathVariable String aircraftId, @Valid @RequestBody AircraftHoursRequest req, Authentication auth) {
        return service.addAircraftHours(aircraftId, req.addHours(), auth.getName());
    }

    @GetMapping("/crew")
    public List<CrewMember> getCrew() { return service.getAllCrew(); }

    @PostMapping("/crew")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public CrewMember createCrew(@Valid @RequestBody CrewCreateRequest req, Authentication auth) {
        return service.createCrewMember(req, auth.getName());
    }

    @PatchMapping("/crew/{crewId}/toggle-leave")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public CrewMember toggleCrewLeave(@PathVariable Integer crewId, Authentication auth) {
        return service.toggleCrewLeave(crewId, auth.getName());
    }

    @PostMapping("/crew/{crewId}/reset-hours")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public CrewMember resetCrewHours(@PathVariable Integer crewId, Authentication auth) {
        return service.resetCrewMonthlyHours(crewId, auth.getName());
    }

    @DeleteMapping("/crew/{crewId}")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> deleteCrew(@PathVariable Integer crewId, Authentication auth) {
        service.deleteCrewMember(crewId, auth.getName());
        return Map.of("deleted", true, "crewId", crewId);
    }

    @GetMapping("/crew/assignments")
    public List<FlightCrewAssignment> getAssignments() { return service.getAllAssignments(); }

    @PostMapping("/crew/assign")
    @PreAuthorize("hasAnyRole('ADMIN','OCC')")
    public FlightCrewAssignment assignCrew(@Valid @RequestBody CrewAssignRequest req, Authentication auth) {
        return service.assignCrew(req, auth.getName());
    }
}
