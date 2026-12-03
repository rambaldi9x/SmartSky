package vn.edu.ptit.smartsky.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.ptit.smartsky.config.KafkaTopicConfig;
import vn.edu.ptit.smartsky.dto.ApiDtos.*;
import vn.edu.ptit.smartsky.entity.*;
import vn.edu.ptit.smartsky.repository.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class BookingAndQrService {
    private final PassengerRepository passengerRepo;
    private final BookingRepository bookingRepo;
    private final TicketQrRepository ticketRepo;
    private final FlightRepository flightRepo;
    private final AuditLogRepository auditRepo;
    private final RedisLockService redisLock;
    private final KafkaEventStreamService kafkaStream;
    private final String qrHmacSecret;

    public BookingAndQrService(
            PassengerRepository passengerRepo, BookingRepository bookingRepo,
            TicketQrRepository ticketRepo, FlightRepository flightRepo,
            AuditLogRepository auditRepo, RedisLockService redisLock,
            KafkaEventStreamService kafkaStream,
            @Value("${smartsky.security.qr-hmac-secret}") String qrHmacSecret) {
        this.passengerRepo = passengerRepo;
        this.bookingRepo = bookingRepo;
        this.ticketRepo = ticketRepo;
        this.flightRepo = flightRepo;
        this.auditRepo = auditRepo;
        this.redisLock = redisLock;
        this.kafkaStream = kafkaStream;
        this.qrHmacSecret = qrHmacSecret;
    }

    public List<TicketQr> getAllTickets() {
        return ticketRepo.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "ticketId"));
    }
    public List<Passenger> getAllPassengers() {
        return passengerRepo.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.ASC, "passengerId"));
    }

    public String computeHmacSha256(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(qrHmacSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(raw);
        } catch (Exception e) {
            throw new IllegalStateException("HMAC-SHA256 error", e);
        }
    }

    // UC-05: Đặt chỗ có khóa ghế phân tán Redis SETNX + Sinh vé điện tử QR ký số HMAC-SHA256 (Hỗ trợ Một chiều / Khứ hồi & Gói vé)
    @Transactional
    public TicketQr createBookingAndIssueQr(BookingCreateRequest req, String actor) {
        Flight outboundFlight = flightRepo.findById(req.flightId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay chiều đi"));

        boolean isRoundTrip = "Khứ hồi".equalsIgnoreCase(req.tripType()) && req.returnFlightId() != null;
        if (isRoundTrip && (req.returnSeatNo() == null || req.returnSeatNo().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn số ghế cho chuyến bay chiều về!");
        }

        Passenger pax = passengerRepo.findByIdCard(req.idCard().trim())
                .map(existing -> {
                    boolean changed = false;
                    if (req.email() != null && !req.email().isBlank() && (existing.getEmail() == null || existing.getEmail().isBlank())) {
                        existing.setEmail(req.email().trim());
                        changed = true;
                    }
                    if (req.phone() != null && !req.phone().isBlank() && (existing.getPhone() == null || existing.getPhone().isBlank())) {
                        existing.setPhone(req.phone().trim());
                        changed = true;
                    }
                    return changed ? passengerRepo.save(existing) : existing;
                })
                .orElseGet(() -> {
                    Passenger p = new Passenger();
                    p.setFullName(req.fullName().trim());
                    p.setIdCard(req.idCard().trim());
                    p.setEmail(req.email());
                    p.setPhone(req.phone());
                    p.setLoyaltyTier("Thương gia".equalsIgnoreCase(req.cabinClass()) ? "Vàng" : "Bạc");
                    return passengerRepo.save(p);
                });

        String depDate = (req.departureDate() != null && !req.departureDate().isBlank())
                ? req.departureDate().trim()
                : java.time.LocalDate.now().toString();
        String retDate = (req.returnDate() != null && !req.returnDate().isBlank())
                ? req.returnDate().trim()
                : null;
        String resolvedTicketType = resolveTicketType(req.cabinClass(), req.ticketType());
        int extraBag = req.extraBaggageKg() != null ? Math.max(0, req.extraBaggageKg()) : 0;
        String tripMode = isRoundTrip ? "Khứ hồi" : (req.tripType() != null && !req.tripType().isBlank() ? req.tripType() : "Một chiều");
        String paxTitle = (req.passengerTitle() != null && !req.passengerTitle().isBlank()) ? req.passengerTitle().trim() : "Ông";
        int adults = req.adultCount() != null ? Math.max(1, req.adultCount()) : 1;
        int children = req.childCount() != null ? Math.max(0, req.childCount()) : 0;
        int infants = req.infantCount() != null ? Math.max(0, req.infantCount()) : 0;
        String promo = req.promoCode() != null && !req.promoCode().isBlank() ? req.promoCode().trim().toUpperCase() : null;

        TicketQr outboundTicket = issueSingleLeg(
                outboundFlight, pax, req.seatNo(), req.cabinClass(), resolvedTicketType,
                tripMode, depDate, retDate, extraBag, paxTitle, adults, children, infants, promo, actor);

        if (isRoundTrip) {
            Flight returnFlight = flightRepo.findById(req.returnFlightId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay chiều về"));
            String retEffectiveDate = retDate != null ? retDate : depDate;
            TicketQr returnTicket = issueSingleLeg(
                    returnFlight, pax, req.returnSeatNo(), req.cabinClass(), resolvedTicketType,
                    "Khứ hồi", retEffectiveDate, depDate, extraBag, paxTitle, adults, children, infants, promo, actor);
            outboundTicket.getBooking().setPairedPnr(returnTicket.getBooking().getPnrCode());
            returnTicket.getBooking().setPairedPnr(outboundTicket.getBooking().getPnrCode());
            bookingRepo.save(outboundTicket.getBooking());
            bookingRepo.save(returnTicket.getBooking());
        }

        return outboundTicket;
    }

    private String resolveTicketType(String cabinClass, String requestedType) {
        if (requestedType != null && !requestedType.isBlank()) {
            return requestedType.trim();
        }
        return "Thương gia".equalsIgnoreCase(cabinClass) ? "Thương gia" : "Phổ thông Tiết kiệm";
    }

    private long computeBaggageFee(int extraBagKg) {
        return switch (extraBagKg) {
            case 0 -> 0L;
            case 15 -> 250_000L;
            case 20 -> 320_000L;
            case 30 -> 480_000L;
            default -> extraBagKg * 20_000L;
        };
    }

    private long computePromoDiscount(String promoCode, long grossFare, String tripType, String cabinClass, String ticketType) {
        if (promoCode == null || promoCode.isBlank()) return 0L;
        return switch (promoCode.trim().toUpperCase()) {
            case "SMARTSKY10" -> Math.min(500_000L, Math.round(grossFare * 0.10));
            case "BAYKHUHOI" -> {
                if (!"Khứ hồi".equalsIgnoreCase(tripType)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Mã ưu đãi BAYKHUHOI chỉ áp dụng cho hành trình Khứ hồi!");
                }
                yield Math.min(grossFare, 150_000L);
            }
            case "PTITVIP" -> {
                if (!"Phổ thông Linh hoạt".equalsIgnoreCase(ticketType) && !"Thương gia".equalsIgnoreCase(cabinClass)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Mã ưu đãi PTITVIP áp dụng cho vé Phổ thông Linh hoạt hoặc Thương gia!");
                }
                yield Math.min(grossFare, 200_000L);
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Mã ưu đãi '" + promoCode + "' không hợp lệ hoặc đã hết hạn!");
        };
    }

    private long computeLegGrossFare(String cabinClass, String ticketType, int extraBagKg, int adults, int children, int infants) {
        long base;
        if ("Thương gia".equalsIgnoreCase(cabinClass) || "Thương gia".equalsIgnoreCase(ticketType)) {
            base = 4_200_000L;
        } else if ("Phổ thông Linh hoạt".equalsIgnoreCase(ticketType)) {
            base = 2_450_000L;
        } else {
            base = 1_850_000L;
        }
        long paxFare = base * adults + Math.round(base * 0.75) * children + Math.round(base * 0.10) * infants;
        long bagFee = computeBaggageFee(extraBagKg) * (adults + children);
        return paxFare + bagFee;
    }

    private int computeIncludedBaggage(String cabinClass, String ticketType) {
        if ("Thương gia".equalsIgnoreCase(cabinClass) || "Thương gia".equalsIgnoreCase(ticketType)) return 32;
        if ("Phổ thông Linh hoạt".equalsIgnoreCase(ticketType)) return 20;
        return 7;
    }

    private void regenerateQrToken(Booking bk, TicketQr tk) {
        String payload = String.join("|", "SMARTSKY", "TICKET",
                bk.getPnrCode(), bk.getFlight().getFlightNo(), bk.getSeatNo(), bk.getPassenger().getIdCard());
        String sig = computeHmacSha256(payload);
        tk.setQrPayload(payload + "|SIG:" + sig.substring(0, 24));
        tk.setHmacSig(sig);
    }

    private TicketQr issueSingleLeg(
            Flight flight, Passenger pax, String rawSeat, String cabinClass, String ticketType,
            String tripType, String depDate, String retDate, int extraBagKg, String paxTitle,
            int adults, int children, int infants, String promoCode, String actor) {
        String cleanSeat = rawSeat.trim().toUpperCase();
        long gross = computeLegGrossFare(cabinClass, ticketType, extraBagKg, adults, children, infants);
        long discount = computePromoDiscount(promoCode, gross, tripType, cabinClass, ticketType);
        long finalFare = Math.max(0L, gross - discount);
        int includedBag = computeIncludedBaggage(cabinClass, ticketType);

        if (bookingRepo.existsByFlight_FlightIdAndSeatNoIgnoreCaseAndStatusNot(flight.getFlightId(), cleanSeat, "Đã hủy")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ghế " + cleanSeat + " trên chuyến " + flight.getFlightNo() + " đã có người đặt!");
        }
        if (!redisLock.tryLockSeat(flight.getFlightId(), cleanSeat, pax.getIdCard())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ghế " + cleanSeat + " trên chuyến " + flight.getFlightNo() + " đang được hành khách khác giữ trên Redis!");
        }

        String pnr = "PNR" + (801 + bookingRepo.count() + (int) (Math.random() * 90));
        while (bookingRepo.existsById(pnr)) {
            pnr = "PNR" + UUID.randomUUID().toString().substring(0, 5).toUpperCase();
        }

        Booking bk = new Booking();
        bk.setPnrCode(pnr);
        bk.setPassenger(pax);
        bk.setFlight(flight);
        bk.setSeatNo(cleanSeat);
        bk.setCabinClass(cabinClass);
        bk.setTicketType(ticketType);
        bk.setTripType(tripType);
        bk.setDepartureDate(depDate);
        bk.setReturnDate(retDate);
        bk.setBaggageKg(includedBag + extraBagKg);
        bk.setExtraBaggageKg(extraBagKg);
        bk.setPassengerTitle(paxTitle);
        bk.setAdultCount(adults);
        bk.setChildCount(children);
        bk.setInfantCount(infants);
        bk.setPromoCode(promoCode);
        bk.setDiscountVnd(discount);
        bk.setFareVnd(finalFare);
        bk.setStatus("Đã xác nhận");
        bookingRepo.save(bk);

        TicketQr tk = new TicketQr();
        tk.setTicketId("TK-" + pnr);
        tk.setBooking(bk);
        regenerateQrToken(bk, tk);
        tk.setCheckinStatus("Chờ Check-in");
        TicketQr saved = ticketRepo.save(tk);

        String msg = "Phát hành E-Ticket QR " + pnr + " (" + tripType + " · " + ticketType + " · Ghế "
                + cleanSeat + ", chuyến " + flight.getFlightNo() + " ngày " + depDate
                + (promoCode != null ? " · Mã " + promoCode : "") + ") cho " + pax.getFullName();
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BOOKING_QR, pnr, msg);
        auditRepo.save(new AuditLog(actor, "BOOKING_QR_ISSUED", msg));
        return saved;
    }

    // UC-06: Quét xác thực mã QR tại Quầy / Cửa khởi hành (Kiểm tra chữ ký HMAC + One-Time Scan trên Redis)
    @Transactional
    public TicketQr verifyAndCheckinQr(QrCheckinRequest req, String actor) {
        String raw = req.qrOrPnr().trim();
        String pnr = raw;
        String providedSigPrefix = null;

        if (raw.startsWith("SMARTSKY|TICKET|")) {
            String[] parts = raw.split("\\|");
            if (parts.length < 6) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Định dạng chuỗi mã QR không hợp lệ!");
            }
            pnr = parts[2];
            if (parts.length >= 7 && parts[6].startsWith("SIG:")) {
                providedSigPrefix = parts[6].substring(4);
            }
        }

        final String lookupPnr = pnr;
        TicketQr tk = ticketRepo.findByBooking_PnrCodeIgnoreCase(lookupPnr)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy vé điện tử ứng với mã QR / PNR: " + lookupPnr));

        // Kiểm tra tính toàn vẹn chữ ký số HMAC-SHA256 (BR-01)
        String corePayload = String.join("|", "SMARTSKY", "TICKET",
                tk.getBooking().getPnrCode(),
                tk.getBooking().getFlight().getFlightNo(),
                tk.getBooking().getSeatNo(),
                tk.getBooking().getPassenger().getIdCard());
        String expectedSig = computeHmacSha256(corePayload);
        if (!expectedSig.equals(tk.getHmacSig()) ||
                (providedSigPrefix != null && !expectedSig.startsWith(providedSigPrefix))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "CẢNH BÁO AN NINH (BR-01): Chữ ký số HMAC-SHA256 trên mã QR bị giả mạo!");
        }

        if ("Đã hủy".equalsIgnoreCase(tk.getCheckinStatus()) || "Đã hủy".equalsIgnoreCase(tk.getBooking().getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Vé " + tk.getBooking().getPnrCode() + " đã bị hủy trước đó, không thể Check-in!");
        }

        // Chống quét trùng lặp One-Time Scan (BR-02)
        if ("Đã Check-in".equalsIgnoreCase(tk.getCheckinStatus()) || !redisLock.markQrUsedOnce(tk.getBooking().getPnrCode())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "CHẶN QUÉT LẶP (BR-02): Vé " + tk.getBooking().getPnrCode() + " đã được Check-in sử dụng trước đó!");
        }

        tk.setCheckinStatus("Đã Check-in");
        tk.setCheckinTime(LocalDateTime.now());
        TicketQr saved = ticketRepo.save(tk);

        String msg = "Xác thực QR Check-in thành công vé " + tk.getBooking().getPnrCode() + " (" + tk.getBooking().getPassenger().getFullName() + ")";
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BOOKING_QR, tk.getBooking().getPnrCode(), msg);
        auditRepo.save(new AuditLog(actor, "QR_CHECKIN_PASS", msg));
        return saved;
    }

    // UC-05 Luồng thay thế: Hủy đặt chỗ & giải phóng khóa ghế Redis
    @Transactional
    public TicketQr cancelBooking(String pnrCode, String actor) {
        TicketQr tk = ticketRepo.findByBooking_PnrCodeIgnoreCase(pnrCode.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đặt chỗ PNR: " + pnrCode));
        Booking bk = tk.getBooking();
        if ("Đã hủy".equalsIgnoreCase(bk.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đặt chỗ " + bk.getPnrCode() + " đã được hủy trước đó!");
        }
        String originalSeat = bk.getSeatNo();
        bk.setStatus("Đã hủy");
        String freedSeat = "X" + (10000 + java.util.concurrent.ThreadLocalRandom.current().nextInt(89999));
        bk.setSeatNo(freedSeat);
        bookingRepo.save(bk);

        tk.setCheckinStatus("Đã hủy");
        TicketQr saved = ticketRepo.save(tk);

        redisLock.releaseSeatLock(bk.getFlight().getFlightId(), originalSeat);
        redisLock.releaseQrUsedOnce(bk.getPnrCode());

        String msg = "Hủy đặt chỗ " + bk.getPnrCode() + " (giải phóng ghế " + originalSeat + " trên chuyến " + bk.getFlight().getFlightNo() + ")";
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BOOKING_QR, bk.getPnrCode(), msg);
        auditRepo.save(new AuditLog(actor, "BOOKING_CANCEL", msg));
        return saved;
    }

    // Traveloka My Booking: Đổi ghế ngồi sau đặt chỗ (cập nhật khóa Redis + tái ký HMAC QR)
    @Transactional
    public TicketQr changeSeat(String pnrCode, ChangeSeatRequest req, String actor) {
        TicketQr tk = ticketRepo.findByBooking_PnrCodeIgnoreCase(pnrCode.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đặt chỗ PNR: " + pnrCode));
        Booking bk = tk.getBooking();
        if ("Đã hủy".equalsIgnoreCase(bk.getStatus()) || "Đã hủy".equalsIgnoreCase(tk.getCheckinStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vé đã bị hủy, không thể đổi ghế!");
        }
        if ("Đã Check-in".equalsIgnoreCase(tk.getCheckinStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vé đã Check-in tại cửa, vui lòng liên hệ tiếp viên/quầy để hỗ trợ đổi ghế!");
        }
        String oldSeat = bk.getSeatNo();
        String newSeat = req.seatNo().trim().toUpperCase();
        if (oldSeat.equalsIgnoreCase(newSeat)) {
            return tk;
        }
        Integer fid = bk.getFlight().getFlightId();
        if (bookingRepo.existsByFlight_FlightIdAndSeatNoIgnoreCaseAndStatusNot(fid, newSeat, "Đã hủy")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ghế " + newSeat + " đã có người đặt trên chuyến " + bk.getFlight().getFlightNo());
        }
        if (!redisLock.tryLockSeat(fid, newSeat, bk.getPassenger().getIdCard())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ghế " + newSeat + " đang được giữ bởi hành khách khác!");
        }
        bk.setSeatNo(newSeat);
        bookingRepo.save(bk);
        regenerateQrToken(bk, tk);
        TicketQr saved = ticketRepo.save(tk);
        redisLock.releaseSeatLock(fid, oldSeat);

        String msg = "Đổi ghế đặt chỗ " + bk.getPnrCode() + ": " + oldSeat + " -> " + newSeat + " (" + bk.getFlight().getFlightNo() + ")";
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BOOKING_QR, bk.getPnrCode(), msg);
        auditRepo.save(new AuditLog(actor, "BOOKING_CHANGE_SEAT", msg));
        return saved;
    }

    // Traveloka My Booking: Đổi lịch / Đổi chuyến bay (Miễn phí cho Phổ thông Linh hoạt & Thương gia)
    @Transactional
    public TicketQr rescheduleBooking(String pnrCode, RescheduleBookingRequest req, String actor) {
        TicketQr tk = ticketRepo.findByBooking_PnrCodeIgnoreCase(pnrCode.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đặt chỗ PNR: " + pnrCode));
        Booking bk = tk.getBooking();
        if ("Đã hủy".equalsIgnoreCase(bk.getStatus()) || "Đã hủy".equalsIgnoreCase(tk.getCheckinStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vé đã bị hủy, không thể đổi lịch bay!");
        }
        if ("Đã Check-in".equalsIgnoreCase(tk.getCheckinStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vé đã Check-in, không thể đổi chuyến bay trực tuyến!");
        }

        Flight oldFlight = bk.getFlight();
        String oldSeat = bk.getSeatNo();
        Flight targetFlight = (req.flightId() != null)
                ? flightRepo.findById(req.flightId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay mới"))
                : oldFlight;
        String targetSeat = (req.seatNo() != null && !req.seatNo().isBlank())
                ? req.seatNo().trim().toUpperCase()
                : oldSeat;
        String targetDate = (req.departureDate() != null && !req.departureDate().isBlank())
                ? req.departureDate().trim()
                : bk.getDepartureDate();

        boolean changingFlightOrSeat = !targetFlight.getFlightId().equals(oldFlight.getFlightId())
                || !targetSeat.equalsIgnoreCase(oldSeat);
        if (changingFlightOrSeat) {
            if (bookingRepo.existsByFlight_FlightIdAndSeatNoIgnoreCaseAndStatusNot(targetFlight.getFlightId(), targetSeat, "Đã hủy")) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Ghế " + targetSeat + " trên chuyến " + targetFlight.getFlightNo() + " đã có người đặt!");
            }
            if (!redisLock.tryLockSeat(targetFlight.getFlightId(), targetSeat, bk.getPassenger().getIdCard())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Ghế " + targetSeat + " trên chuyến " + targetFlight.getFlightNo() + " đang có người giữ!");
            }
        }

        boolean isFreeChange = "Phổ thông Linh hoạt".equalsIgnoreCase(bk.getTicketType())
                || "Thương gia".equalsIgnoreCase(bk.getCabinClass());
        long changeFee = isFreeChange ? 0L : 300_000L;

        bk.setFlight(targetFlight);
        bk.setSeatNo(targetSeat);
        bk.setDepartureDate(targetDate);
        if (changeFee > 0) {
            bk.setFareVnd((bk.getFareVnd() != null ? bk.getFareVnd() : 0L) + changeFee);
        }
        bookingRepo.save(bk);

        regenerateQrToken(bk, tk);
        TicketQr saved = ticketRepo.save(tk);
        if (changingFlightOrSeat) {
            redisLock.releaseSeatLock(oldFlight.getFlightId(), oldSeat);
        }

        String msg = "Đổi lịch bay " + bk.getPnrCode() + " -> " + targetFlight.getFlightNo()
                + " (Ghế " + targetSeat + ", ngày " + targetDate + (changeFee == 0 ? ", miễn phí đổi lịch" : ", phí 300.000đ") + ")";
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BOOKING_QR, bk.getPnrCode(), msg);
        auditRepo.save(new AuditLog(actor, "BOOKING_RESCHEDULE", msg));
        return saved;
    }

    // Traveloka My Booking: Mua thêm hành lý ký gửi sau khi đặt chỗ
    @Transactional
    public TicketQr addExtraBaggage(String pnrCode, AddBaggageRequest req, String actor) {
        TicketQr tk = ticketRepo.findByBooking_PnrCodeIgnoreCase(pnrCode.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đặt chỗ PNR: " + pnrCode));
        Booking bk = tk.getBooking();
        if ("Đã hủy".equalsIgnoreCase(bk.getStatus()) || "Đã hủy".equalsIgnoreCase(tk.getCheckinStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vé đã bị hủy, không thể bổ sung hành lý!");
        }
        int addedKg = req.extraBaggageKg();
        long fee = computeBaggageFee(addedKg) * (bk.getAdultCount() + bk.getChildCount());
        bk.setExtraBaggageKg(bk.getExtraBaggageKg() + addedKg);
        bk.setBaggageKg(bk.getBaggageKg() + addedKg);
        bk.setFareVnd((bk.getFareVnd() != null ? bk.getFareVnd() : 0L) + fee);
        bookingRepo.save(bk);

        String msg = "Mua thêm +" + addedKg + "kg hành lý ký gửi cho vé " + bk.getPnrCode() + " (Tổng: " + bk.getBaggageKg() + "kg)";
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BOOKING_QR, bk.getPnrCode(), msg);
        auditRepo.save(new AuditLog(actor, "BOOKING_ADD_BAGGAGE", msg));
        return tk;
    }
}
