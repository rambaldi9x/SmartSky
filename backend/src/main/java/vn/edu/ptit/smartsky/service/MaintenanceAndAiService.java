package vn.edu.ptit.smartsky.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.ptit.smartsky.dto.ApiDtos.*;
import vn.edu.ptit.smartsky.entity.*;
import vn.edu.ptit.smartsky.repository.*;

import java.util.*;

@Service
public class MaintenanceAndAiService {
    private final MaintenanceScheduleRepository maintRepo;
    private final AircraftRepository aircraftRepo;
    private final FlightRepository flightRepo;
    private final BookingRepository bookingRepo;
    private final TicketQrRepository ticketRepo;
    private final GroundServiceIotRepository iotRepo;
    private final AiPredictionLogRepository aiLogRepo;
    private final AuditLogRepository auditRepo;
    private final BaggageQrRepository baggageRepo;
    private final PassengerRepository passengerRepo;
    private final CrewMemberRepository crewRepo;
    private final BaggageAndIotService baggageIotService;
    private final KafkaEventStreamService kafkaStream;

    public MaintenanceAndAiService(
            MaintenanceScheduleRepository maintRepo, AircraftRepository aircraftRepo,
            FlightRepository flightRepo, BookingRepository bookingRepo,
            TicketQrRepository ticketRepo, GroundServiceIotRepository iotRepo,
            AiPredictionLogRepository aiLogRepo, AuditLogRepository auditRepo,
            BaggageQrRepository baggageRepo, PassengerRepository passengerRepo,
            CrewMemberRepository crewRepo,
            BaggageAndIotService baggageIotService, KafkaEventStreamService kafkaStream) {
        this.maintRepo = maintRepo;
        this.aircraftRepo = aircraftRepo;
        this.flightRepo = flightRepo;
        this.bookingRepo = bookingRepo;
        this.ticketRepo = ticketRepo;
        this.iotRepo = iotRepo;
        this.aiLogRepo = aiLogRepo;
        this.auditRepo = auditRepo;
        this.baggageRepo = baggageRepo;
        this.passengerRepo = passengerRepo;
        this.crewRepo = crewRepo;
        this.baggageIotService = baggageIotService;
        this.kafkaStream = kafkaStream;
    }

    public List<MaintenanceSchedule> getAllMaintenance() {
        return maintRepo.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "maintId"));
    }
    public List<AiPredictionLog> getRecentAiLogs() {
        return aiLogRepo.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "logId"));
    }

    // UC-09: Lập lịch bảo dưỡng A-Check / C-Check -> Tự động khóa trạng thái khai thác của tàu bay
    @Transactional
    public MaintenanceSchedule scheduleMaintenance(MaintenanceCreateRequest req, String actor) {
        Aircraft ac = aircraftRepo.findById(req.aircraftId().trim().toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tàu bay"));
        if ("Đang bảo dưỡng".equalsIgnoreCase(ac.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Tàu bay " + ac.getAircraftId() + " hiện đang có phiếu bảo dưỡng mở, vui lòng nghiệm thu CRS trước khi lập phiếu mới!");
        }

        ac.setStatus("Đang bảo dưỡng");
        aircraftRepo.save(ac);

        MaintenanceSchedule ms = new MaintenanceSchedule();
        ms.setAircraft(ac);
        ms.setCheckType(req.checkType());
        ms.setScheduledDate(req.scheduledDate());
        ms.setStatus("Đang bảo dưỡng");
        ms.setNotes(req.notes() != null ? req.notes() : "Khóa tự động gán lịch bay theo BR-04");
        MaintenanceSchedule saved = maintRepo.save(ms);

        auditRepo.save(new AuditLog(actor, "MRO_LOCK_AIRCRAFT",
                "Lập phiếu " + req.checkType() + " -> Tự động khóa khai thác tàu bay " + ac.getAircraftId()));
        return saved;
    }

    // UC-09 & BR-05: Hoàn tất bảo dưỡng (CRS) -> Mở khóa tàu bay về "Sẵn sàng" và giảm 300h chu kỳ
    @Transactional
    public MaintenanceSchedule completeMaintenance(Integer maintId, String actor) {
        MaintenanceSchedule ms = maintRepo.findById(maintId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phiếu bảo dưỡng"));
        if ("Hoàn tất".equalsIgnoreCase(ms.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phiếu bảo dưỡng này đã được nghiệm thu đóng trước đó!");
        }
        ms.setStatus("Hoàn tất");
        MaintenanceSchedule saved = maintRepo.save(ms);

        Aircraft ac = ms.getAircraft();
        ac.setStatus("Sẵn sàng");
        ac.setFlightHours(Math.max(0.0, Math.round((ac.getFlightHours() - 300.0) * 10.0) / 10.0));
        aircraftRepo.save(ac);

        auditRepo.save(new AuditLog(actor, "MRO_RELEASE_CRS",
                "Nghiệm thu hoàn tất bảo dưỡng -> Mở khóa tàu bay " + ac.getAircraftId() + " về Sẵn sàng"));
        return saved;
    }

    // UC-10: Động cơ Hybrid AI Dự báo nguy cơ trễ chuyến P = clamp(10 + W_weather + W_traffic + 0.35*(100 - Ground%), 5, 96)
    @Transactional
    public AiPredictResponse predictFlightDelay(AiPredictRequest req, String actor) {
        Flight flight = flightRepo.findById(req.flightId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay"));

        int wWeather = switch (req.weather()) {
            case "Bão gió mạnh" -> 38;
            case "Mưa vừa" -> 18;
            default -> 4;
        };
        int wTraffic = switch (req.trafficDensity()) {
            case "Cao điểm" -> 22;
            case "Trung bình" -> 10;
            default -> 3;
        };
        int rawProb = (int) Math.round(10 + wWeather + wTraffic + 0.35 * (100 - req.groundPct()));
        int prob = Math.max(5, Math.min(96, rawProb));

        String riskLevel;
        List<String> recs = new ArrayList<>();
        if (prob >= 60) {
            riskLevel = "Rủi ro Cao";
            recs.add("Điều động bổ sung ngay 01 xe tiếp nhiên liệu & đội bốc xếp ưu tiên tại Gate " + flight.getGate() + ".");
            recs.add("Chuẩn bị phương án đổi tàu bay dự bị và gửi thông báo sớm ETD cho hành khách qua Email/App.");
            recs.add("Xin cấp lại slot cất cánh ưu tiên với Đài kiểm soát không lưu để tránh trễ dây chuyền.");
        } else if (prob >= 30) {
            riskLevel = "Rủi ro Trung bình";
            recs.add("Đôn đốc hoàn tất dịch vụ mặt đất trước giờ đóng cửa khởi hành 15 phút.");
            recs.add("Mở thêm 01 làn quét QR Boarding nhanh tại cửa " + flight.getGate() + ".");
        } else {
            riskLevel = "Rủi ro Thấp (An toàn)";
            recs.add("Duy trì tiến độ quay đầu tiêu chuẩn; chuyến bay dự kiến khởi hành đúng giờ (On-Time).");
            recs.add("Tiếp tục giám sát tự động thông số nhiệt độ động cơ qua cảm biến IoT.");
        }

        AiPredictionLog logEntry = new AiPredictionLog();
        logEntry.setFlight(flight);
        logEntry.setWeather(req.weather());
        logEntry.setTrafficDensity(req.trafficDensity());
        logEntry.setGroundPct(req.groundPct());
        logEntry.setDelayProb(prob);
        logEntry.setRiskLevel(riskLevel);
        logEntry.setAdvice(String.join(" | ", recs));
        aiLogRepo.save(logEntry);

        auditRepo.save(new AuditLog(actor, "AI_DELAY_PREDICT",
                "Dự báo AI chuyến " + flight.getFlightNo() + ": Xác suất trễ = " + prob + "% (" + riskLevel + ")"));
        return new AiPredictResponse(flight.getFlightNo(), prob, riskLevel, recs);
    }

    // UC-10: Tổng hợp dữ liệu BI Analytics thời gian thực (OTP, Doanh thu theo tuyến, Cảnh báo kỹ thuật, Luồng sự kiện)
    public DashboardSummary getDashboardSummary() {
        List<Flight> flights = flightRepo.findAll();
        long totalFlights = flights.size();
        long onTimeCount = flights.stream().filter(f -> !"Trễ chuyến".equalsIgnoreCase(f.getStatus())).count();
        double otp = totalFlights == 0 ? 100.0 : Math.round((onTimeCount * 1000.0 / totalFlights)) / 10.0;

        List<Booking> bookings = bookingRepo.findAll();
        long totalRev = bookings.stream()
                .filter(b -> !"Đã hủy".equalsIgnoreCase(b.getStatus()))
                .mapToLong(Booking::getFareVnd).sum();

        long maintAlerts = maintRepo.findAll().stream()
                .filter(m -> "Đang bảo dưỡng".equalsIgnoreCase(m.getStatus())).count();
        long iotAlerts = iotRepo.findAll().stream()
                .filter(s -> s.getStatus() != null && s.getStatus().contains("Cảnh báo")).count();
        long highHourAircrafts = aircraftRepo.findAll().stream()
                .filter(a -> a.getFlightHours() >= 0.9 * a.getHourLimit()).count();

        Map<String, Long> revMap = new LinkedHashMap<>();
        for (Flight f : flights) {
            String rKey = f.getRoute().getOriginCode() + " → " + f.getRoute().getDestCode();
            revMap.putIfAbsent(rKey, 0L);
        }
        for (Booking b : bookings) {
            if (!"Đã hủy".equalsIgnoreCase(b.getStatus())) {
                String rKey = b.getFlight().getRoute().getOriginCode() + " → " + b.getFlight().getRoute().getDestCode();
                revMap.put(rKey, revMap.getOrDefault(rKey, 0L) + b.getFareVnd());
            }
        }
        List<Map<String, Object>> revByRoute = revMap.entrySet().stream()
                .map(e -> Map.<String, Object>of("route", e.getKey(), "revenueMillion", Math.round(e.getValue() / 100_000.0) / 10.0))
                .toList();

        long safeTotalRev = Math.max(1L, totalRev);
        Map<String, Long> flightCountByRoute = new HashMap<>();
        for (Flight f : flights) {
            String rKey = f.getRoute().getOriginCode() + " → " + f.getRoute().getDestCode();
            flightCountByRoute.put(rKey, flightCountByRoute.getOrDefault(rKey, 0L) + 1L);
        }
        List<Map<String, Object>> routeShares = revMap.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .map(e -> {
                    double revM = Math.round(e.getValue() / 100_000.0) / 10.0;
                    double pct = totalRev == 0 ? 0.0 : Math.round((e.getValue() * 1000.0 / safeTotalRev)) / 10.0;
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("route", e.getKey());
                    row.put("revenueMillion", revM);
                    row.put("sharePercent", pct);
                    row.put("flightCount", flightCountByRoute.getOrDefault(e.getKey(), 0L));
                    return row;
                })
                .toList();

        List<Map<String, Object>> otpTrend = List.of(
                Map.of("day", "T2", "otp", 88.0),
                Map.of("day", "T3", "otp", 91.0),
                Map.of("day", "T4", "otp", 86.0),
                Map.of("day", "T5", "otp", 93.0),
                Map.of("day", "T6", "otp", 89.0),
                Map.of("day", "T7", "otp", 90.0),
                Map.of("day", "Hôm nay", "otp", otp)
        );

        List<Map<String, Object>> events = new ArrayList<>();
        for (AuditLog a : auditRepo.findTop25ByOrderByCreatedAtDesc()) {
            events.add(Map.of(
                    "time", a.getCreatedAt().toLocalTime().withNano(0).toString(),
                    "topic", a.getActionType(),
                    "key", a.getActor(),
                    "message", a.getDetail()
            ));
        }
        if (events.isEmpty()) {
            events.addAll(kafkaStream.getRecentEvents());
        }

        // AI Highlight cho card nổi bật trên Dashboard
        List<AiPredictionLog> recentAi = getRecentAiLogs();
        Map<String, Object> aiHighlight = new LinkedHashMap<>();
        if (!recentAi.isEmpty()) {
            AiPredictionLog topAi = recentAi.get(0);
            aiHighlight.put("flightId", topAi.getFlight().getFlightId());
            aiHighlight.put("flightNo", topAi.getFlight().getFlightNo());
            aiHighlight.put("destCode", topAi.getFlight().getRoute().getDestCode());
            aiHighlight.put("delayProb", topAi.getDelayProb());
            aiHighlight.put("riskLevel", topAi.getRiskLevel());
            aiHighlight.put("advice", topAi.getAdvice().split("\\|")[0].trim());
        } else {
            Flight focus = flights.stream()
                    .filter(f -> "Trễ chuyến".equalsIgnoreCase(f.getStatus()))
                    .findFirst()
                    .orElse(flights.isEmpty() ? null : flights.get(0));
            if (focus != null) {
                boolean isDelayed = "Trễ chuyến".equalsIgnoreCase(focus.getStatus());
                aiHighlight.put("flightId", focus.getFlightId());
                aiHighlight.put("flightNo", focus.getFlightNo());
                aiHighlight.put("destCode", focus.getRoute().getDestCode());
                aiHighlight.put("delayProb", isDelayed ? 68 : 22);
                aiHighlight.put("riskLevel", isDelayed ? "Rủi ro Cao" : "Rủi ro Thấp (An toàn)");
                aiHighlight.put("advice", isDelayed
                        ? "Đề xuất: điều chỉnh phương án mặt đất tại " + focus.getRoute().getDestCode() + " để giảm thời gian quay đầu."
                        : "Duy trì nhịp phục vụ mặt đất tiêu chuẩn tại cửa " + focus.getGate() + ".");
            }
        }

        List<Map<String, Object>> upcomingFlights = flights.stream()
                .sorted(Comparator.comparing(Flight::getDepTime))
                .limit(6)
                .map(f -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("flightId", f.getFlightId());
                    row.put("flightNo", f.getFlightNo());
                    row.put("origin", f.getRoute().getOriginCode());
                    row.put("dest", f.getRoute().getDestCode());
                    row.put("depTime", f.getDepTime());
                    row.put("arrTime", f.getArrTime());
                    row.put("gate", f.getGate());
                    row.put("status", f.getStatus());
                    row.put("aircraftId", f.getAircraft().getAircraftId());
                    return row;
                })
                .toList();

        long activeTicketCount = ticketRepo.findAll().stream()
                .filter(t -> !"Đã hủy".equalsIgnoreCase(t.getCheckinStatus())).count();
        long checkedInCount = ticketRepo.findAll().stream()
                .filter(t -> "Đã Check-in".equalsIgnoreCase(t.getCheckinStatus())).count();

        return new DashboardSummary(
                totalFlights, otp, totalRev, activeTicketCount,
                maintAlerts + iotAlerts + highHourAircrafts,
                baggageIotService.isSimulatorRunning(),
                revByRoute, otpTrend, events,
                routeShares, aiHighlight, upcomingFlights,
                checkedInCount, baggageRepo.count()
        );
    }

    public Map<String, Object> getDetailedAnalyticsReport() {
        List<Booking> bookings = bookingRepo.findAll();
        long businessRev = bookings.stream()
                .filter(b -> !"Đã hủy".equalsIgnoreCase(b.getStatus()) && "Thương gia".equalsIgnoreCase(b.getCabinClass()))
                .mapToLong(Booking::getFareVnd).sum();
        long economyRev = bookings.stream()
                .filter(b -> !"Đã hủy".equalsIgnoreCase(b.getStatus()) && !"Thương gia".equalsIgnoreCase(b.getCabinClass()))
                .mapToLong(Booking::getFareVnd).sum();
        long cancelledCount = bookings.stream().filter(b -> "Đã hủy".equalsIgnoreCase(b.getStatus())).count();

        List<TicketQr> tks = ticketRepo.findAll();
        long checkedIn = tks.stream().filter(t -> "Đã Check-in".equalsIgnoreCase(t.getCheckinStatus())).count();
        long waiting = tks.stream().filter(t -> "Chờ Check-in".equalsIgnoreCase(t.getCheckinStatus())).count();

        List<BaggageQr> bags = baggageRepo.findAll();
        long overweightBags = bags.stream().filter(b -> Boolean.TRUE.equals(b.getIsOverweight()) || b.getWeightKg() > 23.0).count();
        double totalBagWeight = Math.round(bags.stream().mapToDouble(BaggageQr::getWeightKg).sum() * 10.0) / 10.0;

        List<Aircraft> acs = aircraftRepo.findAll();
        double avgAcUtil = acs.isEmpty() ? 0 : Math.round(
                acs.stream().mapToDouble(a -> (a.getFlightHours() * 100.0) / Math.max(1.0, a.getHourLimit())).average().orElse(0.0) * 10.0
        ) / 10.0;
        long readyAircrafts = acs.stream().filter(a -> "Sẵn sàng".equalsIgnoreCase(a.getStatus())).count();

        List<CrewMember> crews = crewRepo.findAll();
        double avgCrewHours = crews.isEmpty() ? 0 : Math.round(
                crews.stream().mapToDouble(CrewMember::getMonthlyHours).average().orElse(0.0) * 10.0
        ) / 10.0;

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("businessRevenueMillion", Math.round(businessRev / 100_000.0) / 10.0);
        report.put("economyRevenueMillion", Math.round(economyRev / 100_000.0) / 10.0);
        report.put("cancelledBookings", cancelledCount);
        report.put("checkedInTickets", checkedIn);
        report.put("waitingTickets", waiting);
        report.put("totalPassengers", passengerRepo.count());
        report.put("totalBaggages", bags.size());
        report.put("overweightBaggages", overweightBags);
        report.put("totalBaggageWeightKg", totalBagWeight);
        report.put("readyAircrafts", readyAircrafts);
        report.put("totalAircrafts", acs.size());
        report.put("avgAircraftUtilPercent", avgAcUtil);
        report.put("avgCrewMonthlyHours", avgCrewHours);
        report.put("totalAiPredictions", aiLogRepo.count());
        report.put("totalAuditLogs", auditRepo.count());
        return report;
    }

    public Map<String, Object> searchGlobal(String query) {
        String q = query == null ? "" : query.trim().toLowerCase();
        Map<String, Object> result = new LinkedHashMap<>();
        if (q.isEmpty()) {
            result.put("flights", List.of());
            result.put("tickets", List.of());
            result.put("aircrafts", List.of());
            return result;
        }
        var matchedFlights = flightRepo.findAll().stream()
                .filter(f -> f.getFlightNo().toLowerCase().contains(q)
                        || f.getRoute().getOriginCode().toLowerCase().contains(q)
                        || f.getRoute().getDestCode().toLowerCase().contains(q)
                        || f.getGate().toLowerCase().contains(q))
                .limit(6)
                .map(f -> Map.of(
                        "flightId", f.getFlightId(),
                        "flightNo", f.getFlightNo(),
                        "route", f.getRoute().getOriginCode() + " → " + f.getRoute().getDestCode(),
                        "depTime", f.getDepTime(),
                        "gate", f.getGate(),
                        "status", f.getStatus()
                )).toList();

        var matchedTickets = ticketRepo.findAll().stream()
                .filter(t -> t.getBooking().getPnrCode().toLowerCase().contains(q)
                        || t.getBooking().getPassenger().getFullName().toLowerCase().contains(q)
                        || t.getBooking().getFlight().getFlightNo().toLowerCase().contains(q))
                .limit(6)
                .map(t -> Map.of(
                        "pnrCode", t.getBooking().getPnrCode(),
                        "passenger", t.getBooking().getPassenger().getFullName(),
                        "flightNo", t.getBooking().getFlight().getFlightNo(),
                        "seatNo", t.getBooking().getSeatNo(),
                        "checkinStatus", t.getCheckinStatus()
                )).toList();

        var matchedAircrafts = aircraftRepo.findAll().stream()
                .filter(a -> a.getAircraftId().toLowerCase().contains(q) || a.getModel().toLowerCase().contains(q))
                .limit(5)
                .map(a -> Map.of(
                        "aircraftId", a.getAircraftId(),
                        "model", a.getModel(),
                        "status", a.getStatus()
                )).toList();

        result.put("flights", matchedFlights);
        result.put("tickets", matchedTickets);
        result.put("aircrafts", matchedAircrafts);
        return result;
    }
}
