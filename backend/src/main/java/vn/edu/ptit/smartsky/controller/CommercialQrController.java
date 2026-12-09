package vn.edu.ptit.smartsky.controller;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.ptit.smartsky.dto.ApiDtos.BookingCreateRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.PassengerRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.QrCheckinRequest;
import vn.edu.ptit.smartsky.entity.Passenger;
import vn.edu.ptit.smartsky.entity.TicketQr;
import vn.edu.ptit.smartsky.service.BookingAndQrService;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class CommercialQrController {
    private final BookingAndQrService service;

    public CommercialQrController(BookingAndQrService service) {
        this.service = service;
    }

    @GetMapping("/passengers")
    public List<Passenger> getPassengers() { return service.getAllPassengers(); }

    @PostMapping("/passengers")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND')")
    public Passenger createPassenger(@Valid @RequestBody PassengerRequest req, Authentication auth) {
        return service.createPassenger(req, auth.getName());
    }

    @GetMapping("/tickets")
    public List<TicketQr> getTickets() { return service.getAllTickets(); }

    @PostMapping("/bookings")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND','PASSENGER')")
    public TicketQr createBooking(@Valid @RequestBody BookingCreateRequest req, Authentication auth) {
        return service.createBookingAndIssueQr(req, auth.getName());
    }

    @PostMapping("/qr/checkin")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND')")
    public TicketQr checkinQr(@Valid @RequestBody QrCheckinRequest req, Authentication auth) {
        return service.verifyAndCheckinQr(req, auth.getName());
    }

    @PostMapping("/bookings/{pnrCode}/cancel")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND','PASSENGER')")
    public TicketQr cancelBooking(@PathVariable String pnrCode, Authentication auth) {
        return service.cancelBooking(pnrCode, auth.getName());
    }
}
