package vn.edu.ptit.smartsky.service;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.ptit.smartsky.config.KafkaTopicConfig;
import vn.edu.ptit.smartsky.dto.ApiDtos.*;
import vn.edu.ptit.smartsky.entity.*;
import vn.edu.ptit.smartsky.repository.*;

import java.util.List;

@Service
public class MasterAndFlightService {
    private final AirportRepository airportRepo;
    private final RouteRepository routeRepo;
    private final AircraftRepository aircraftRepo;
    private final CrewMemberRepository crewRepo;
    private final FlightRepository flightRepo;
    private final FlightCrewRepository flightCrewRepo;
    private final AuditLogRepository auditRepo;
    private final KafkaEventStreamService kafkaStream;

    public MasterAndFlightService(
            AirportRepository airportRepo, RouteRepository routeRepo,
            AircraftRepository aircraftRepo, CrewMemberRepository crewRepo,
            FlightRepository flightRepo, FlightCrewRepository flightCrewRepo,
            AuditLogRepository auditRepo, KafkaEventStreamService kafkaStream) {
        this.airportRepo = airportRepo;
        this.routeRepo = routeRepo;
        this.aircraftRepo = aircraftRepo;
        this.crewRepo = crewRepo;
        this.flightRepo = flightRepo;
        this.flightCrewRepo = flightCrewRepo;
        this.auditRepo = auditRepo;
        this.kafkaStream = kafkaStream;
    }

    public List<Airport> getAllAirports() { return airportRepo.findAll(Sort.by(Sort.Direction.ASC, "airportCode")); }
    public List<Route> getAllRoutes() { return routeRepo.findAll(Sort.by(Sort.Direction.ASC, "routeId")); }
    public List<Aircraft> getAllAircrafts() { return aircraftRepo.findAll(Sort.by(Sort.Direction.ASC, "aircraftId")); }
    public List<CrewMember> getAllCrew() { return crewRepo.findAll(Sort.by(Sort.Direction.ASC, "crewId")); }
    public List<Flight> getAllFlights() { return flightRepo.findAll(Sort.by(Sort.Direction.ASC, "flightId")); }
    public List<FlightCrewAssignment> getAllAssignments() { return flightCrewRepo.findAll(Sort.by(Sort.Direction.DESC, "assignmentId")); }

    // UC-02: Thêm sân bay chuẩn IATA 3 ký tự (chặn trùng mã)
    @Transactional
    public Airport createAirport(AirportRequest req, String actor) {
        String code = req.airportCode().trim().toUpperCase();
        if (airportRepo.existsById(code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Mã sân bay IATA '" + code + "' đã tồn tại trong hệ thống!");
        }
        Airport ap = new Airport();
        ap.setAirportCode(code);
        ap.setName(req.name().trim());
        ap.setCity(req.city().trim());
        ap.setGatesCount(req.gatesCount());
        ap.setStatus("Hoạt động");
        Airport saved = airportRepo.save(ap);
        auditRepo.save(new AuditLog(actor, "AIRPORT_CREATE", "Thêm sân bay chuẩn IATA: " + code + " - " + saved.getName()));
        return saved;
    }

    // UC-02 Luồng thay thế A2: Cập nhật hoặc Tạm đóng / Mở lại sân bay
    @Transactional
    public Airport toggleAirportStatus(String code, String actor) {
        String clean = code.trim().toUpperCase();
        Airport ap = airportRepo.findById(clean)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy sân bay: " + clean));
        String nextStatus = "Hoạt động".equalsIgnoreCase(ap.getStatus()) ? "Tạm ngưng" : "Hoạt động";
        ap.setStatus(nextStatus);
        Airport saved = airportRepo.save(ap);
        auditRepo.save(new AuditLog(actor, "AIRPORT_STATUS", "Chuyển sân bay " + clean + " sang trạng thái: " + nextStatus));
        kafkaStream.publish(KafkaTopicConfig.TOPIC_FLIGHT_STATUS, clean,
                "Cảng hàng không " + clean + " chuyển trạng thái: " + nextStatus);
        return saved;
    }

    @Transactional
    public Airport updateAirport(String code, AirportUpdateRequest req, String actor) {
        String clean = code.trim().toUpperCase();
        Airport ap = airportRepo.findById(clean)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy sân bay: " + clean));
        ap.setName(req.name().trim());
        ap.setCity(req.city().trim());
        ap.setGatesCount(req.gatesCount());
        if (req.status() != null && !req.status().isBlank()) {
            ap.setStatus(req.status().trim());
        }
        Airport saved = airportRepo.save(ap);
        auditRepo.save(new AuditLog(actor, "AIRPORT_UPDATE", "Cập nhật thông tin sân bay " + clean));
        return saved;
    }

    // UC-02: Tạo đường bay mới (chặn điểm đi trùng điểm đến)
    @Transactional
    public Route createRoute(RouteRequest req, String actor) {
        String orig = req.originCode().trim().toUpperCase();
        String dest = req.destCode().trim().toUpperCase();
        if (orig.equals(dest)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Điểm khởi hành và điểm đến không được trùng nhau (" + orig + " -> " + dest + ")!");
        }
        if (!airportRepo.existsById(orig) || !airportRepo.existsById(dest)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Mã sân bay đi/đến chưa tồn tại trong danh mục IATA (" + orig + " / " + dest + ")!");
        }
        if (routeRepo.existsByOriginCodeAndDestCode(orig, dest)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đường bay " + orig + " -> " + dest + " đã tồn tại!");
        }
        Route r = new Route();
        r.setOriginCode(orig);
        r.setDestCode(dest);
        r.setDistanceKm(req.distanceKm());
        r.setStdDurationMin(req.stdDurationMin());
        Route saved = routeRepo.save(r);
        auditRepo.save(new AuditLog(actor, "ROUTE_CREATE", "Tạo tuyến bay mới: " + orig + " -> " + dest));
        return saved;
    }

    // UC-03 & BR-04: Lập lịch bay mới - Tự động chặn gán tàu bay đang bảo dưỡng hoặc sân bay Tạm ngưng!
    @Transactional
    public Flight createFlight(FlightCreateRequest req, String actor) {
        String fno = req.flightNo().trim().toUpperCase();
        if (flightRepo.existsByFlightNo(fno)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Số hiệu chuyến bay " + fno + " đã tồn tại!");
        }
        Route route = routeRepo.findById(req.routeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tuyến bay"));

        Airport origAp = airportRepo.findById(route.getOriginCode()).orElse(null);
        Airport destAp = airportRepo.findById(route.getDestCode()).orElse(null);
        if ((origAp != null && "Tạm ngưng".equalsIgnoreCase(origAp.getStatus()))
                || (destAp != null && "Tạm ngưng".equalsIgnoreCase(destAp.getStatus()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "CẢNH BÁO SÂN BAY TẠM NGƯNG (UC-02): Không thể lập lịch trên tuyến "
                            + route.getOriginCode() + " → " + route.getDestCode() + " do có sân bay đang tạm đóng!");
        }

        Aircraft ac = aircraftRepo.findById(req.aircraftId().trim().toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tàu bay"));

        if ("Đang bảo dưỡng".equalsIgnoreCase(ac.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "TỪ CHỐI GÁN LỊCH (BR-04): Tàu bay " + ac.getAircraftId() + " đang trong kỳ Bảo dưỡng kỹ thuật!");
        }

        Flight f = new Flight();
        f.setFlightNo(fno);
        f.setRoute(route);
        f.setAircraft(ac);
        f.setDepTime(req.depTime().trim());
        f.setArrTime(req.arrTime().trim());
        f.setGate(req.gate().trim().toUpperCase());
        f.setStatus("Đúng giờ");
        Flight saved = flightRepo.save(f);

        String msg = "Khởi tạo chuyến bay " + fno + " (" + route.getOriginCode() + "->" + route.getDestCode() + ") tàu " + ac.getAircraftId() + " tại Gate " + saved.getGate();
        kafkaStream.publish(KafkaTopicConfig.TOPIC_FLIGHT_STATUS, fno, msg);
        auditRepo.save(new AuditLog(actor, "FLIGHT_CREATE", msg));
        return saved;
    }

    // UC-03: Chuyển trạng thái chuyến bay thời gian thực
    @Transactional
    public Flight cycleFlightStatus(Integer flightId, String actor) {
        Flight f = flightRepo.findById(flightId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay"));
        List<String> order = List.of("Đúng giờ", "Đang lên tàu", "Trễ chuyến", "Đã hạ cánh");
        int idx = order.indexOf(f.getStatus());
        String next = order.get((idx + 1) % order.size());
        f.setStatus(next);
        if ("Đã hạ cánh".equals(next)) {
            Aircraft ac = f.getAircraft();
            double hrs = Math.round((ac.getFlightHours() + f.getRoute().getStdDurationMin() / 60.0) * 10.0) / 10.0;
            ac.setFlightHours(hrs);
            aircraftRepo.save(ac);
        }
        Flight saved = flightRepo.save(f);
        kafkaStream.publish(KafkaTopicConfig.TOPIC_FLIGHT_STATUS, f.getFlightNo(),
                "Chuyến bay " + f.getFlightNo() + " chuyển trạng thái -> " + next);
        auditRepo.save(new AuditLog(actor, "FLIGHT_STATUS", f.getFlightNo() + " -> " + next));
        return saved;
    }

    @Transactional
    public Flight updateFlightStatus(Integer flightId, String targetStatus, String actor) {
        Flight f = flightRepo.findById(flightId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay"));
        List<String> valid = List.of("Đúng giờ", "Đang lên tàu", "Trễ chuyến", "Đã hạ cánh");
        if (!valid.contains(targetStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái không hợp lệ: " + targetStatus);
        }
        String prev = f.getStatus();
        f.setStatus(targetStatus);
        if (!"Đã hạ cánh".equals(prev) && "Đã hạ cánh".equals(targetStatus)) {
            Aircraft ac = f.getAircraft();
            double hrs = Math.round((ac.getFlightHours() + f.getRoute().getStdDurationMin() / 60.0) * 10.0) / 10.0;
            ac.setFlightHours(hrs);
            aircraftRepo.save(ac);
        }
        Flight saved = flightRepo.save(f);
        kafkaStream.publish(KafkaTopicConfig.TOPIC_FLIGHT_STATUS, f.getFlightNo(),
                "Chuyến bay " + f.getFlightNo() + " cập nhật trạng thái -> " + targetStatus);
        auditRepo.save(new AuditLog(actor, "FLIGHT_STATUS", f.getFlightNo() + " -> " + targetStatus));
        return saved;
    }

    @Transactional
    public Flight updateFlightGate(Integer flightId, String rawGate, String actor) {
        Flight f = flightRepo.findById(flightId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay"));
        String nextGate = rawGate.trim().toUpperCase();
        if (nextGate.isEmpty() || nextGate.length() > 10) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã cửa khởi hành không hợp lệ (1–10 ký tự)");
        }
        String prevGate = f.getGate();
        f.setGate(nextGate);
        Flight saved = flightRepo.save(f);
        String msg = "Điều chuyển cửa khởi hành chuyến " + f.getFlightNo() + ": " + prevGate + " -> " + nextGate;
        kafkaStream.publish(KafkaTopicConfig.TOPIC_FLIGHT_STATUS, f.getFlightNo(), msg);
        auditRepo.save(new AuditLog(actor, "FLIGHT_GATE", msg));
        return saved;
    }

    @Transactional
    public Aircraft createAircraft(AircraftCreateRequest req, String actor) {
        String id = req.aircraftId().trim().toUpperCase();
        if (aircraftRepo.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tàu bay " + id + " đã tồn tại trong đội bay!");
        }
        Aircraft ac = new Aircraft();
        ac.setAircraftId(id);
        ac.setModel(req.model().trim());
        ac.setSeatCapacity(req.seatCapacity());
        ac.setFlightHours(0.0);
        ac.setHourLimit(req.hourLimit());
        ac.setStatus("Sẵn sàng");
        Aircraft saved = aircraftRepo.save(ac);
        auditRepo.save(new AuditLog(actor, "AIRCRAFT_CREATE", "Bổ sung tàu bay mới: " + id + " (" + saved.getModel() + ")"));
        return saved;
    }

    // UC-04: Phân công Tổ bay có kiểm soát trần giờ bay an toàn FDP <= 100h/tháng
    @Transactional
    public FlightCrewAssignment assignCrew(CrewAssignRequest req, String actor) {
        Flight f = flightRepo.findById(req.flightId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay"));
        CrewMember crew = crewRepo.findById(req.crewId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhân sự tổ bay"));

        if ("Đang nghỉ".equalsIgnoreCase(crew.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Nhân sự " + crew.getFullName() + " đang trong kỳ nghỉ phép bắt buộc!");
        }
        double dutyHrs = Math.round((f.getRoute().getStdDurationMin() / 60.0 + 1.0) * 10.0) / 10.0;
        if (crew.getMonthlyHours() + dutyHrs > 100.0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "CHẶN AN TOÀN BAY (FDP): " + crew.getFullName() + " sẽ vượt trần 100 giờ/tháng (" + crew.getMonthlyHours() + "h + " + dutyHrs + "h)!");
        }

        crew.setMonthlyHours(Math.round((crew.getMonthlyHours() + dutyHrs) * 10.0) / 10.0);
        if (crew.getMonthlyHours() >= 90.0) {
            crew.setStatus("Sắp chạm trần");
        } else {
            crew.setStatus("Đang trực");
        }
        crewRepo.save(crew);

        FlightCrewAssignment asg = new FlightCrewAssignment();
        asg.setFlight(f);
        asg.setCrew(crew);
        asg.setAssignedRole(crew.getRole());
        asg.setDutyHours(dutyHrs);
        FlightCrewAssignment saved = flightCrewRepo.save(asg);

        auditRepo.save(new AuditLog(actor, "CREW_ASSIGN",
                "Phân công " + crew.getFullName() + " vào chuyến " + f.getFlightNo() + " (Tổng giờ tháng: " + crew.getMonthlyHours() + "h)"));
        return saved;
    }
}
