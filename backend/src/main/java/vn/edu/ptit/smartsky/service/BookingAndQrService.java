package vn.edu.ptit.smartsky.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.ptit.smartsky.config.KafkaTopicConfig;
import vn.edu.ptit.smartsky.dto.ApiDtos.BookingCreateRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.PassengerRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.QrCheckinRequest;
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
    private static final long FARE_ECONOMY_VND = 1_850_000L;
    private static final long FARE_BUSINESS_VND = 4_200_000L;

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
        return ticketRepo.findAll(Sort.by(Sort.Direction.DESC, "booking.bookedAt"));
    }

    public List<Passenger> getAllPassengers() {
        return passengerRepo.findAll(Sort.by(Sort.Direction.ASC, "passengerId"));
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

    public static String normalizeSeatNo(String seatNo) {
        if (seatNo == null) return "";
        return seatNo.trim().toUpperCase().replaceFirst("^0+([1-9][0-9]*[A-Z]+)$", "$1");
    }

    public long calculateFareVnd(String cabinClass) {
        return "Thương gia".equalsIgnoreCase(cabinClass) ? FARE_BUSINESS_VND : FARE_ECONOMY_VND;
    }

    // TC-15: Tạo hồ sơ hành khách mới (chặn trùng CCCD/Hộ chiếu)
    @Transactional
    public Passenger createPassenger(PassengerRequest req, String actor) {
        String cleanIdCard = req.idCard().trim();
        if (passengerRepo.findByIdCard(cleanIdCard).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Số CCCD/Hộ chiếu '" + cleanIdCard + "' đã tồn tại trong danh sách hành khách!");
        }
        Passenger p = new Passenger();
        p.setFullName(req.fullName().trim());
        p.setIdCard(cleanIdCard);
        p.setEmail(req.email() != null && !req.email().isBlank() ? req.email().trim() : null);
        p.setPhone(req.phone() != null && !req.phone().isBlank() ? req.phone().trim() : null);
        String tier = (req.loyaltyTier() != null && !req.loyaltyTier().isBlank()) ? req.loyaltyTier().trim() : "Bạc";
        p.setLoyaltyTier(tier);
        Passenger saved = passengerRepo.save(p);
        auditRepo.save(new AuditLog(actor, "PASSENGER_CREATE",
                "Tạo hồ sơ hành khách: " + saved.getFullName() + " (Hạng " + saved.getLoyaltyTier() + ")"));
        return saved;
    }

    // UC-05: Đặt chỗ khóa ghế Redis SETNX + Sinh vé điện tử QR ký số HMAC-SHA256 (BUG-04: trim & uppercase seatNo)
    @Transactional
    public TicketQr createBookingAndIssueQr(BookingCreateRequest req, String actor) {
        Flight flight = flightRepo.findById(req.flightId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay"));

        String cleanSeat = normalizeSeatNo(req.seatNo());
        String cleanIdCard = req.idCard().trim();
        String zeroPaddedSeat = cleanSeat.matches("^[1-9][A-Z]+$") ? "0" + cleanSeat : cleanSeat;

        if (bookingRepo.existsByFlight_FlightIdAndSeatNoIgnoreCaseAndStatusNot(flight.getFlightId(), cleanSeat, "Đã hủy")
                || (!zeroPaddedSeat.equals(cleanSeat)
                        && bookingRepo.existsByFlight_FlightIdAndSeatNoIgnoreCaseAndStatusNot(flight.getFlightId(), zeroPaddedSeat, "Đã hủy"))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ghế " + cleanSeat + " trên chuyến " + flight.getFlightNo() + " đã có người đặt!");
        }
        if (!redisLock.tryLockSeat(flight.getFlightId(), cleanSeat, cleanIdCard)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ghế " + cleanSeat + " trên chuyến " + flight.getFlightNo() + " đang được hành khách khác giữ trên Redis!");
        }

        Passenger pax = passengerRepo.findByIdCard(cleanIdCard)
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
                    p.setIdCard(cleanIdCard);
                    p.setEmail(req.email() != null ? req.email().trim() : null);
                    p.setPhone(req.phone() != null ? req.phone().trim() : null);
                    p.setLoyaltyTier("Thương gia".equalsIgnoreCase(req.cabinClass()) ? "Vàng" : "Bạc");
                    return passengerRepo.save(p);
                });

        String pnr = "PNR" + (801 + bookingRepo.count() + (int) (Math.random() * 90));
        while (bookingRepo.existsById(pnr)) {
            pnr = "PNR" + UUID.randomUUID().toString().substring(0, 5).toUpperCase();
        }

        long fare = calculateFareVnd(req.cabinClass());

        Booking bk = new Booking();
        bk.setPnrCode(pnr);
        bk.setPassenger(pax);
        bk.setFlight(flight);
        bk.setSeatNo(cleanSeat);
        bk.setCabinClass(req.cabinClass());
        bk.setFareVnd(fare);
        bk.setStatus("Đã xác nhận");
        bk.setBookedAt(LocalDateTime.now());
        bookingRepo.save(bk);

        String payload = String.join("|", "SMARTSKY", "TICKET", pnr, flight.getFlightNo(), cleanSeat, pax.getIdCard());
        String sig = computeHmacSha256(payload);

        TicketQr tk = new TicketQr();
        tk.setTicketId("TK-" + pnr + "-" + (10 + (int) (Math.random() * 89)));
        tk.setBooking(bk);
        tk.setQrPayload(payload + "|SIG:" + sig.substring(0, 24));
        tk.setHmacSig(sig);
        tk.setCheckinStatus("Chờ Check-in");
        TicketQr saved = ticketRepo.save(tk);

        String msg = "Phát hành E-Ticket QR " + pnr + " (Ghế " + cleanSeat + ", chuyến " + flight.getFlightNo() + ") cho " + pax.getFullName();
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BOOKING_QR, pnr, msg);
        auditRepo.save(new AuditLog(actor, "BOOKING_QR_ISSUED", msg));
        return saved;
    }

    // UC-06: Quét xác thực mã QR một lần tại Gate (HMAC-SHA256 + Redis One-Time Scan)
    @Transactional
    public TicketQr verifyAndCheckinQr(QrCheckinRequest req, String actor) {
        String raw = req.qrOrPnr().trim();
        String pnr = raw;
        boolean isQrPayload = raw.startsWith("SMARTSKY|TICKET|");
        String[] qrParts = null;
        String providedSigPrefix = null;

        if (isQrPayload) {
            qrParts = raw.split("\\|", -1);
            if (qrParts.length != 7 || !qrParts[6].startsWith("SIG:")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "CẢNH BÁO AN NINH (BR-01): Định dạng chuỗi mã QR ký số không hợp lệ!");
            }
            pnr = qrParts[2];
            providedSigPrefix = qrParts[6].substring(4);
            if (providedSigPrefix.length() < 16) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "CẢNH BÁO AN NINH (BR-01): Chữ ký số HMAC-SHA256 trên mã QR không hợp lệ hoặc bị cắt xén!");
            }
        }

        TicketQr tk = ticketRepo.findByBooking_PnrCodeIgnoreCase(pnr)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy vé điện tử ứng với mã QR / PNR: " + raw));

        if (isQrPayload) {
            boolean fieldsMatch = tk.getBooking().getFlight().getFlightNo().equalsIgnoreCase(qrParts[3])
                    && normalizeSeatNo(tk.getBooking().getSeatNo()).equals(normalizeSeatNo(qrParts[4]))
                    && tk.getBooking().getPassenger().getIdCard().equalsIgnoreCase(qrParts[5]);
            if (!fieldsMatch) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "CẢNH BÁO AN NINH (BR-01): Dữ liệu chuyến bay / số ghế / CCCD trên mã QR đã bị chỉnh sửa!");
            }
        }

        String corePayload = String.join("|", "SMARTSKY", "TICKET",
                tk.getBooking().getPnrCode(),
                tk.getBooking().getFlight().getFlightNo(),
                tk.getBooking().getSeatNo(),
                tk.getBooking().getPassenger().getIdCard());
        String expectedSig = computeHmacSha256(corePayload);
        if (!expectedSig.equals(tk.getHmacSig()) ||
                (isQrPayload && !expectedSig.startsWith(providedSigPrefix))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "CẢNH BÁO AN NINH (BR-01): Chữ ký số HMAC-SHA256 trên mã QR bị giả mạo!");
        }

        if ("Đã hủy".equalsIgnoreCase(tk.getCheckinStatus()) || "Đã hủy".equalsIgnoreCase(tk.getBooking().getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Vé " + tk.getBooking().getPnrCode() + " đã bị hủy trước đó, không thể Check-in!");
        }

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

    // TC-24: Hủy đặt chỗ trước giờ bay & trả lại ghế trống
    @Transactional
    public TicketQr cancelBooking(String pnrCode, String actor) {
        TicketQr tk = ticketRepo.findByBooking_PnrCodeIgnoreCase(pnrCode.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đặt chỗ PNR: " + pnrCode));
        Booking bk = tk.getBooking();
        if ("Đã hủy".equalsIgnoreCase(bk.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đặt chỗ " + bk.getPnrCode() + " đã được hủy trước đó!");
        }
        if ("Đã Check-in".equalsIgnoreCase(tk.getCheckinStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Vé " + bk.getPnrCode() + " đã hoàn tất Check-in tại cửa khởi hành, không thể hủy!");
        }

        String seat = bk.getSeatNo();
        bk.setStatus("Đã hủy");
        bookingRepo.save(bk);

        tk.setCheckinStatus("Đã hủy");
        TicketQr saved = ticketRepo.save(tk);

        redisLock.releaseSeatLock(bk.getFlight().getFlightId(), seat);
        redisLock.releaseQrUsedOnce(bk.getPnrCode());

        String msg = "Hủy đặt chỗ " + bk.getPnrCode() + " (giải phóng ghế " + seat + " trên chuyến " + bk.getFlight().getFlightNo() + ")";
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BOOKING_QR, bk.getPnrCode(), msg);
        auditRepo.save(new AuditLog(actor, "BOOKING_CANCEL", msg));
        return saved;
    }
}
