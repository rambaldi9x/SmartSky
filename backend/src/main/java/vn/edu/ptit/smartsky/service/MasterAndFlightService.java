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
    private static final List<String> VALID_FLIGHT_STATUSES = List.of(
            "Đúng giờ", "Đang lên tàu", "Trễ chuyến", "Đã hạ cánh"
    );

    private final AirportRepository airportRepo;
    private final RouteRepository routeRepo;
    private final AircraftRepository aircraftRepo;
    private final CrewMemberRepository crewRepo;
    private final FlightRepository flightRepo;
    private final FlightCrewRepository flightCrewRepo;
    private final GroundServiceIotRepository iotRepo;
    private final AuditLogRepository auditRepo;
    private final KafkaEventStreamService kafkaStream;

    public MasterAndFlightService(
            AirportRepository airportRepo, RouteRepository routeRepo,
            AircraftRepository aircraftRepo, CrewMemberRepository crewRepo,
            FlightRepository flightRepo, FlightCrewRepository flightCrewRepo,
            GroundServiceIotRepository iotRepo,
            AuditLogRepository auditRepo, KafkaEventStreamService kafkaStream) {
        this.airportRepo = airportRepo;
        this.routeRepo = routeRepo;
        this.aircraftRepo = aircraftRepo;
        this.crewRepo = crewRepo;
        this.flightRepo = flightRepo;
        this.flightCrewRepo = flightCrewRepo;
        this.iotRepo = iotRepo;
        this.auditRepo = auditRepo;
        this.kafkaStream = kafkaStream;
    }

    public List<Airport> getAllAirports() { return airportRepo.findAll(Sort.by(Sort.Direction.ASC, "airportCode")); }
    public List<Route> getAllRoutes() { return routeRepo.findAll(Sort.by(Sort.Direction.ASC, "routeId")); }
    public List<Aircraft> getAllAircrafts() { return aircraftRepo.findAll(Sort.by(Sort.Direction.ASC, "aircraftId")); }
    public List<CrewMember> getAllCrew() { return crewRepo.findAll(Sort.by(Sort.Direction.ASC, "crewId")); }
    public List<Flight> getAllFlights() { return flightRepo.findAll(Sort.by(Sort.Direction.ASC, "flightId")); }
    public List<FlightCrewAssignment> getAllAssignments() { return flightCrewRepo.findAll(Sort.by(Sort.Direction.DESC, "assignmentId")); }

    // UC-02: Thêm sân bay chuẩn IATA 3 ký tự (tự động chuẩn hóa in hoa & chặn trùng mã - BUG-01)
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

    // UC-03 & BR-04: Lập lịch bay mới (chặn tàu bay đang bảo dưỡng, sân bay tạm ngưng) + Khởi tạo 4 cảm biến mặt đất IoT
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
                            + route.getOriginCode() + " -> " + route.getDestCode() + " do có sân bay đang tạm đóng!");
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

        provisionDefaultIotSensors(saved);

        String msg = "Khởi tạo chuyến bay " + fno + " (" + route.getOriginCode() + "->" + route.getDestCode() + ") tàu " + ac.getAircraftId() + " tại Gate " + saved.getGate();
        kafkaStream.publish(KafkaTopicConfig.TOPIC_FLIGHT_STATUS, fno, msg);
        auditRepo.save(new AuditLog(actor, "FLIGHT_CREATE", msg));
        return saved;
    }

    private void provisionDefaultIotSensors(Flight flight) {
        String code = flight.getFlightNo().replaceAll("[^A-Za-z0-9]", "");
        if (code.length() > 8) code = code.substring(0, 8);
        saveDefaultSensor("IOT-" + code + "-FUEL", flight, "Xe tiếp nhiên liệu Jet A-1", "FUEL", 65.0, "%", 100.0, "Đang phục vụ");
        saveDefaultSensor("IOT-" + code + "-ENG", flight, "Cảm biến nhiệt động cơ", "ENGINE_TEMP", 84.0, "°C", 95.0, "Bình thường");
        saveDefaultSensor("IOT-" + code + "-STR", flight, "Xe thang / Cầu ống lồng " + flight.getGate(), "STAIR", 80.0, "%", 100.0, "Đang phục vụ");
        saveDefaultSensor("IOT-" + code + "-CAT", flight, "Xe cung ứng suất ăn mặt đất", "CATERING", 70.0, "%", 100.0, "Đang phục vụ");
    }

    private void saveDefaultSensor(String id, Flight flight, String name, String type, double val, String unit, double threshold, String status) {
        if (iotRepo.existsById(id)) return;
        GroundServiceIot s = new GroundServiceIot();
        s.setSensorId(id);
        s.setFlight(flight);
        s.setSensorName(name);
        s.setServiceType(type);
        s.setTelemetryVal(val);
        s.setUnit(unit);
        s.setAlertThreshold(threshold);
        s.setStatus(status);
        iotRepo.save(s);
    }

    private void addAircraftFlightHours(Flight f) {
        Aircraft ac = f.getAircraft();
        double hrs = Math.round((ac.getFlightHours() + f.getRoute().getStdDurationMin() / 60.0) * 10.0) / 10.0;
        ac.setFlightHours(hrs);
        aircraftRepo.save(ac);
    }

    @Transactional
    public Flight cycleFlightStatus(Integer flightId, String actor) {
        Flight f = flightRepo.findById(flightId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay"));
        int idx = VALID_FLIGHT_STATUSES.indexOf(f.getStatus());
        String next = VALID_FLIGHT_STATUSES.get((idx + 1) % VALID_FLIGHT_STATUSES.size());
        return applyFlightStatus(f, next, actor);
    }

    @Transactional
    public Flight updateFlightStatus(Integer flightId, String targetStatus, String actor) {
        Flight f = flightRepo.findById(flightId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến bay"));
        if (!VALID_FLIGHT_STATUSES.contains(targetStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái không hợp lệ: " + targetStatus);
        }
        return applyFlightStatus(f, targetStatus, actor);
    }

    private Flight applyFlightStatus(Flight f, String targetStatus, String actor) {
        String prev = f.getStatus();
        f.setStatus(targetStatus);
        if (!"Đã hạ cánh".equals(prev) && "Đã hạ cánh".equals(targetStatus)) {
            addAircraftFlightHours(f);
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

    // TC-11: Cập nhật giờ bay tích lũy tàu bay
    @Transactional
    public Aircraft addAircraftHours(String aircraftId, double addHours, String actor) {
        String cleanId = aircraftId.trim().toUpperCase();
        Aircraft ac = aircraftRepo.findById(cleanId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tàu bay: " + cleanId));
        double updatedHours = Math.round((ac.getFlightHours() + addHours) * 10.0) / 10.0;
        ac.setFlightHours(updatedHours);
        Aircraft saved = aircraftRepo.save(ac);
        auditRepo.save(new AuditLog(actor, "AIRCRAFT_HOURS",
                "Cộng +" + addHours + "h cho tàu bay " + cleanId + " (Tổng tích lũy: " + updatedHours + "/" + ac.getHourLimit() + "h)"));
        return saved;
    }

    // UC-04: Phân công Tổ bay có kiểm soát trần giờ bay an toàn FDP <= 100h/tháng (BUG-03: >= 90h -> Sắp chạm trần)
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
        crew.setStatus(crew.getMonthlyHours() >= 90.0 ? "Sắp chạm trần" : "Đang trực");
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

    @Transactional
    public CrewMember createCrewMember(CrewCreateRequest req, String actor) {
        String lic = req.licenseNo().trim().toUpperCase();
        if (crewRepo.existsByLicenseNoIgnoreCase(lic)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã chứng chỉ bay '" + lic + "' đã tồn tại!");
        }
        CrewMember c = new CrewMember();
        c.setFullName(req.fullName().trim());
        c.setRole(req.role().trim());
        c.setLicenseNo(lic);
        double hrs = req.monthlyHours() != null ? Math.max(0.0, Math.min(100.0, req.monthlyHours())) : 0.0;
        c.setMonthlyHours(hrs);
        String st = (req.status() != null && !req.status().isBlank())
                ? req.status().trim()
                : (hrs >= 90.0 ? "Sắp chạm trần" : "Đang trực");
        c.setStatus(st);
        CrewMember saved = crewRepo.save(c);
        auditRepo.save(new AuditLog(actor, "CREW_CREATE",
                "Thêm nhân sự tổ bay mới: " + saved.getFullName() + " (" + saved.getRole() + " · " + lic + ")"));
        return saved;
    }

    // TC-14: Chuyển trạng thái nghỉ phép tổ bay (Đang trực/Sắp chạm trần <-> Đang nghỉ)
    @Transactional
    public CrewMember toggleCrewLeave(Integer crewId, String actor) {
        CrewMember c = crewRepo.findById(crewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhân sự tổ bay"));
        String nextStatus;
        if ("Đang nghỉ".equalsIgnoreCase(c.getStatus())) {
            nextStatus = (c.getMonthlyHours() != null && c.getMonthlyHours() >= 90.0) ? "Sắp chạm trần" : "Đang trực";
        } else {
            nextStatus = "Đang nghỉ";
        }
        c.setStatus(nextStatus);
        CrewMember saved = crewRepo.save(c);
        auditRepo.save(new AuditLog(actor, "CREW_STATUS",
                "Chuyển trạng thái tổ bay " + saved.getFullName() + " -> " + nextStatus));
        return saved;
    }

    @Transactional
    public CrewMember resetCrewMonthlyHours(Integer crewId, String actor) {
        CrewMember c = crewRepo.findById(crewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhân sự tổ bay"));
        c.setMonthlyHours(0.0);
        if (!"Đang nghỉ".equalsIgnoreCase(c.getStatus())) {
            c.setStatus("Đang trực");
        }
        CrewMember saved = crewRepo.save(c);
        auditRepo.save(new AuditLog(actor, "CREW_RESET_FDP",
                "Reset giờ bay FDP đầu tháng về 0h cho " + saved.getFullName()));
        return saved;
    }

    @Transactional
    public void deleteCrewMember(Integer crewId, String actor) {
        CrewMember c = crewRepo.findById(crewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhân sự tổ bay"));
        flightCrewRepo.deleteByCrew_CrewId(crewId);
        crewRepo.delete(c);
        auditRepo.save(new AuditLog(actor, "CREW_DELETE",
                "Xóa hồ sơ nhân sự tổ bay: " + c.getFullName() + " (" + c.getLicenseNo() + ")"));
    }
}
