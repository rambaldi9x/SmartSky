package vn.edu.ptit.smartsky.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import vn.edu.ptit.smartsky.dto.ApiDtos.BaggageCreateRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.BookingCreateRequest;
import vn.edu.ptit.smartsky.entity.*;
import vn.edu.ptit.smartsky.repository.*;
import vn.edu.ptit.smartsky.service.BaggageAndIotService;
import vn.edu.ptit.smartsky.service.BookingAndQrService;

import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {
    private final AppUserRepository userRepo;
    private final AirportRepository airportRepo;
    private final RouteRepository routeRepo;
    private final AircraftRepository aircraftRepo;
    private final CrewMemberRepository crewRepo;
    private final FlightRepository flightRepo;
    private final TicketQrRepository ticketRepo;
    private final GroundServiceIotRepository iotRepo;
    private final MaintenanceScheduleRepository maintRepo;
    private final BookingAndQrService bookingService;
    private final BaggageAndIotService baggageService;
    private final PasswordEncoder encoder;
    private final JdbcTemplate jdbcTemplate;

    public DataInitializer(
            AppUserRepository userRepo, AirportRepository airportRepo, RouteRepository routeRepo,
            AircraftRepository aircraftRepo, CrewMemberRepository crewRepo, FlightRepository flightRepo,
            TicketQrRepository ticketRepo, GroundServiceIotRepository iotRepo,
            MaintenanceScheduleRepository maintRepo, BookingAndQrService bookingService,
            BaggageAndIotService baggageService, PasswordEncoder encoder, JdbcTemplate jdbcTemplate) {
        this.userRepo = userRepo;
        this.airportRepo = airportRepo;
        this.routeRepo = routeRepo;
        this.aircraftRepo = aircraftRepo;
        this.crewRepo = crewRepo;
        this.flightRepo = flightRepo;
        this.ticketRepo = ticketRepo;
        this.iotRepo = iotRepo;
        this.maintRepo = maintRepo;
        this.bookingService = bookingService;
        this.baggageService = baggageService;
        this.encoder = encoder;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        // Đảm bảo chỉ mục ghế trống chỉ áp dụng với các đặt chỗ chưa hủy (hỗ trợ trả ghế TC-24)
        try {
            jdbcTemplate.execute("ALTER TABLE booking DROP CONSTRAINT IF EXISTS uq_flight_seat");
            jdbcTemplate.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_active_flight_seat ON booking (flight_id, seat_no) WHERE status <> 'Đã hủy'");
        } catch (Exception ignored) {
        }

        if (userRepo.count() == 0) {
            seedUser("admin", "SmartSky@2026", "Điền Văn Công", "ADMIN");
            seedUser("occ", "SmartSky@2026", "Phạm Thị Thanh Huyền", "OCC");
            seedUser("ground", "SmartSky@2026", "Nguyễn Thị Anh Đào", "GROUND");
            seedUser("mro", "SmartSky@2026", "Nguyễn Khánh", "MRO");
            seedUser("pax", "SmartSky@2026", "Cao Hồng Sơn", "PASSENGER");
        }

        if (airportRepo.count() == 0) {
            saveAp("HAN", "Cảng HKQT Nội Bài", "Hà Nội", 24);
            saveAp("SGN", "Cảng HKQT Tân Sơn Nhất", "TP. Hồ Chí Minh", 28);
            saveAp("DAD", "Cảng HKQT Đà Nẵng", "Đà Nẵng", 16);
            saveAp("CXR", "Cảng HKQT Cam Ranh", "Khánh Hòa", 12);
            saveAp("PQC", "Cảng HKQT Phú Quốc", "Kiên Giang", 10);
            saveAp("VCA", "Cảng HKQT Cần Thơ", "Cần Thơ", 8);

            Route r1 = saveRt("HAN", "SGN", 1160, 130);
            Route r2 = saveRt("SGN", "HAN", 1160, 130);
            Route r3 = saveRt("HAN", "DAD", 630, 80);
            Route r4 = saveRt("SGN", "DAD", 610, 80);
            saveRt("HAN", "PQC", 1240, 135);
            saveRt("SGN", "CXR", 320, 60);

            Aircraft a1 = saveAc("VN-A881", "Boeing 787-9 Dreamliner", 274, 1390.0, "Sẵn sàng");
            Aircraft a2 = saveAc("VN-A882", "Airbus A350-900", 305, 860.0, "Sẵn sàng");
            Aircraft a3 = saveAc("VN-A883", "Airbus A321neo", 203, 1120.0, "Sẵn sàng");
            Aircraft a4 = saveAc("VN-A884", "Airbus A321ceo", 184, 640.0, "Sẵn sàng");
            Aircraft a5 = saveAc("VN-A885", "Airbus A321neo", 203, 1485.0, "Đang bảo dưỡng");

            saveCrew("Cơ trưởng Lê Hoàng Nam", "Cơ trưởng", "VN-ATPL-1088", 78.0, "Đang trực");
            saveCrew("Cơ trưởng Vũ Minh Quân", "Cơ trưởng", "VN-ATPL-1092", 94.0, "Sắp chạm trần");
            saveCrew("Cơ phó Trần Quốc Bảo", "Cơ phó", "VN-CPL-2041", 66.0, "Đang trực");
            saveCrew("TV Trưởng Nguyễn Mai Lan", "Tiếp viên trưởng", "VN-CAB-3015", 72.0, "Đang trực");
            saveCrew("Tiếp viên Phạm Thu Hà", "Tiếp viên", "VN-CAB-3089", 92.5, "Sắp chạm trần");
            saveCrew("Cơ phó Đặng Hải Đăng", "Cơ phó", "VN-CPL-2099", 45.0, "Đang nghỉ");

            Flight f1 = saveFl("SS801", r1, a1, "08:00", "10:10", "G04", "Đúng giờ");
            Flight f2 = saveFl("SS802", r2, a2, "09:30", "11:40", "G12", "Đang lên tàu");
            saveFl("SS803", r3, a3, "11:15", "12:35", "G06", "Đúng giờ");
            saveFl("SS804", r4, a4, "14:00", "15:20", "G09", "Trễ chuyến");

            saveFlightSensors(f1);
            saveFlightSensors(f2);

            MaintenanceSchedule ms = new MaintenanceSchedule();
            ms.setAircraft(a5);
            ms.setCheckType("C-Check (Bảo dưỡng định kỳ 1500h)");
            ms.setScheduledDate("2026-11-20");
            ms.setStatus("Đang bảo dưỡng");
            maintRepo.save(ms);
        }

        if (ticketRepo.count() == 0) {
            List<Flight> fls = flightRepo.findAll();
            if (!fls.isEmpty()) {
                var t1 = bookingService.createBookingAndIssueQr(new BookingCreateRequest(
                        "Điền Văn Công", "001098012420", "cong.dv@smartsky.vn",
                        "0337752555", fls.get(0).getFlightId(), "12A", "Thương gia"), "system-seed");
                var t2 = bookingService.createBookingAndIssueQr(new BookingCreateRequest(
                        "Phạm Thị Thanh Huyền", "001195005005", "huyen.ptt@smartsky.vn",
                        "0965842633", fls.get(0).getFlightId(), "14B", "Phổ thông"), "system-seed");
                if (fls.size() > 1) {
                    bookingService.createBookingAndIssueQr(new BookingCreateRequest(
                            "Nguyễn Văn Toàn", "001091045800", "toan.nv@smartsky.vn",
                            "0976650734", fls.get(1).getFlightId(), "02C", "Thương gia"), "system-seed");
                }
                baggageService.registerBaggage(new BaggageCreateRequest(t1.getBooking().getPnrCode(), 19.5), "system-seed");
                baggageService.registerBaggage(new BaggageCreateRequest(t2.getBooking().getPnrCode(), 26.5), "system-seed");
            }
        }
    }

    private void saveFlightSensors(Flight f) {
        String code = f.getFlightNo().replaceAll("[^A-Za-z0-9]", "");
        saveSensor("IOT-" + code + "-FUEL", f, "Xe tiếp nhiên liệu Jet A-1", "FUEL", 82.0, "%", 100.0);
        saveSensor("IOT-" + code + "-ENG", f, "Cảm biến nhiệt động cơ", "ENGINE_TEMP", 88.5, "°C", 95.0);
        saveSensor("IOT-" + code + "-STR", f, "Xe thang / Cầu ống lồng " + f.getGate(), "STAIR", 100.0, "%", 100.0);
        saveSensor("IOT-" + code + "-CAT", f, "Xe cung ứng suất ăn mặt đất", "CATERING", 64.0, "%", 100.0);
    }

    private void seedUser(String u, String rawPass, String name, String role) {
        AppUser user = new AppUser();
        user.setUsername(u);
        user.setPasswordHash(encoder.encode(rawPass));
        user.setFullName(name);
        user.setRole(role);
        userRepo.save(user);
    }

    private void saveAp(String c, String n, String city, int g) {
        Airport a = new Airport(); a.setAirportCode(c); a.setName(n); a.setCity(city); a.setGatesCount(g); airportRepo.save(a);
    }
    private Route saveRt(String o, String d, int km, int dur) {
        Route r = new Route(); r.setOriginCode(o); r.setDestCode(d); r.setDistanceKm(km); r.setStdDurationMin(dur); return routeRepo.save(r);
    }
    private Aircraft saveAc(String id, String m, int cap, double h, String st) {
        Aircraft a = new Aircraft(); a.setAircraftId(id); a.setModel(m); a.setSeatCapacity(cap); a.setFlightHours(h); a.setStatus(st); return aircraftRepo.save(a);
    }
    private void saveCrew(String n, String r, String lic, double h, String st) {
        CrewMember c = new CrewMember(); c.setFullName(n); c.setRole(r); c.setLicenseNo(lic); c.setMonthlyHours(h); c.setStatus(st); crewRepo.save(c);
    }
    private Flight saveFl(String no, Route r, Aircraft a, String dep, String arr, String g, String st) {
        Flight f = new Flight(); f.setFlightNo(no); f.setRoute(r); f.setAircraft(a); f.setDepTime(dep); f.setArrTime(arr); f.setGate(g); f.setStatus(st); return flightRepo.save(f);
    }
    private void saveSensor(String id, Flight f, String n, String t, double v, String u, double th) {
        GroundServiceIot s = new GroundServiceIot(); s.setSensorId(id); s.setFlight(f); s.setSensorName(n); s.setServiceType(t); s.setTelemetryVal(v); s.setUnit(u); s.setAlertThreshold(th); iotRepo.save(s);
    }
}
