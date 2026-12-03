package vn.edu.ptit.smartsky.controller;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.ptit.smartsky.dto.ApiDtos.AddBaggageRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.BookingCreateRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.ChangeSeatRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.QrCheckinRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.RescheduleBookingRequest;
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

    @GetMapping("/tickets")
    public List<TicketQr> getTickets() { return service.getAllTickets(); }

    @PostMapping("/bookings")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND','PASSENGER')")
    public TicketQr createBooking(@Valid @RequestBody BookingCreateRequest req, Authentication auth) {
        return service.createBookingAndIssueQr(req, auth != null ? auth.getName() : "pax");
    }

    @PostMapping("/qr/checkin")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND')")
    public TicketQr checkinQr(@Valid @RequestBody QrCheckinRequest req, Authentication auth) {
        return service.verifyAndCheckinQr(req, auth != null ? auth.getName() : "ground");
    }

    @PostMapping("/bookings/{pnrCode}/cancel")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND','PASSENGER')")
    public TicketQr cancelBooking(@PathVariable String pnrCode, Authentication auth) {
        return service.cancelBooking(pnrCode, auth != null ? auth.getName() : "pax");
    }

    @PostMapping("/bookings/{pnrCode}/change-seat")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND','PASSENGER')")
    public TicketQr changeSeat(@PathVariable String pnrCode, @Valid @RequestBody ChangeSeatRequest req, Authentication auth) {
        return service.changeSeat(pnrCode, req, auth != null ? auth.getName() : "pax");
    }

    @PostMapping("/bookings/{pnrCode}/reschedule")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND','PASSENGER')")
    public TicketQr reschedule(@PathVariable String pnrCode, @RequestBody RescheduleBookingRequest req, Authentication auth) {
        return service.rescheduleBooking(pnrCode, req, auth != null ? auth.getName() : "pax");
    }

    @PostMapping("/bookings/{pnrCode}/add-baggage")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','GROUND','PASSENGER')")
    public TicketQr addBaggage(@PathVariable String pnrCode, @Valid @RequestBody AddBaggageRequest req, Authentication auth) {
        return service.addExtraBaggage(pnrCode, req, auth != null ? auth.getName() : "pax");
    }
}
