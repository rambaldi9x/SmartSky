package vn.edu.ptit.smartsky.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.ptit.smartsky.config.KafkaTopicConfig;
import vn.edu.ptit.smartsky.dto.ApiDtos.BaggageCreateRequest;
import vn.edu.ptit.smartsky.entity.*;
import vn.edu.ptit.smartsky.repository.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class BaggageAndIotService {
    public static final List<String> BAGGAGE_STAGES = List.of(
            "Đã Check-in quầy",
            "Qua băng chuyền BHS",
            "Đã lên hầm tàu bay",
            "Băng chuyền trả hành lý"
    );

    private final BaggageQrRepository baggageRepo;
    private final BookingRepository bookingRepo;
    private final TicketQrRepository ticketRepo;
    private final GroundServiceIotRepository iotRepo;
    private final AuditLogRepository auditRepo;
    private final KafkaEventStreamService kafkaStream;
    private final AtomicBoolean simulatorRunning;
    private final AtomicLong lastOverheatKafkaMs = new AtomicLong(0);

    public BaggageAndIotService(
            BaggageQrRepository baggageRepo, BookingRepository bookingRepo,
            TicketQrRepository ticketRepo, GroundServiceIotRepository iotRepo,
            AuditLogRepository auditRepo, KafkaEventStreamService kafkaStream,
            @Value("${smartsky.iot.simulator-enabled-on-startup:true}") boolean startEnabled) {
        this.baggageRepo = baggageRepo;
        this.bookingRepo = bookingRepo;
        this.ticketRepo = ticketRepo;
        this.iotRepo = iotRepo;
        this.auditRepo = auditRepo;
        this.kafkaStream = kafkaStream;
        this.simulatorRunning = new AtomicBoolean(startEnabled);
    }

    public List<BaggageQr> getAllBaggages() { return baggageRepo.findAll(Sort.by(Sort.Direction.DESC, "baggageTag")); }
    public List<GroundServiceIot> getAllSensors() { return iotRepo.findAll(Sort.by(Sort.Direction.ASC, "sensorId")); }
    public boolean isSimulatorRunning() { return simulatorRunning.get(); }

    public boolean toggleSimulator(Boolean forceState, String actor) {
        boolean next = (forceState != null) ? forceState : !simulatorRunning.get();
        simulatorRunning.set(next);
        auditRepo.save(new AuditLog(actor, "IOT_SIM_TOGGLE",
                "Chuyển bộ phát cảm biến IoT 2,5s sang trạng thái: " + (next ? "ĐANG CHẠY" : "TẠM DỪNG")));
        return next;
    }

    // UC-07: Đăng ký kiện hành lý gắn thẻ QR/RFID + Tự động cảnh báo quá cước (> 23kg)
    @Transactional
    public BaggageQr registerBaggage(BaggageCreateRequest req, String actor) {
        Booking bk = bookingRepo.findById(req.pnrCode().trim().toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy mã PNR: " + req.pnrCode()));

        int nextSeq = baggageRepo.findAll().stream()
                .map(BaggageQr::getBaggageTag)
                .filter(t -> t != null && t.startsWith("BAG-"))
                .mapToInt(t -> {
                    try {
                        return Integer.parseInt(t.substring(4));
                    } catch (NumberFormatException e) {
                        return 800;
                    }
                })
                .max()
                .orElse(800) + 1;
        String tag = "BAG-" + nextSeq;
        boolean overweight = req.weightKg() > 23.0;

        BaggageQr bag = new BaggageQr();
        bag.setBaggageTag(tag);
        bag.setBooking(bk);
        bag.setWeightKg(Math.round(req.weightKg() * 10.0) / 10.0);
        bag.setIsOverweight(overweight);
        bag.setStageIdx(0);
        bag.setRfidEpc("E28011702026" + tag.replace("BAG-", ""));
        bag.setUpdatedAt(LocalDateTime.now());
        BaggageQr saved = baggageRepo.save(bag);

        String msg = "Cấp thẻ hành lý " + tag + " (" + bag.getWeightKg() + "kg" + (overweight ? " - QUÁ CƯỚC >23kg" : "") + ") cho PNR " + bk.getPnrCode();
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BAGGAGE_RFID, tag, msg);
        auditRepo.save(new AuditLog(actor, "BAGGAGE_REGISTER", msg));
        return saved;
    }

    // UC-07 & BR-03 (ICAO PPBM): Quét chuyển chặng hành lý + Kiểm tra hành khách đã Check-in trước khi chất lên tàu!
    @Transactional
    public Map<String, Object> advanceBaggageStage(String baggageTag, String actor) {
        BaggageQr bag = baggageRepo.findById(baggageTag)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thẻ hành lý: " + baggageTag));

        int nextStage = Math.min(3, bag.getStageIdx() + 1);
        String ppbmWarning = null;

        // Quy tắc an ninh hàng không ICAO PPBM khi chất xếp lên hầm tàu bay (Stage 2)
        if (nextStage == 2) {
            TicketQr tk = ticketRepo.findByBooking_PnrCodeIgnoreCase(bag.getBooking().getPnrCode()).orElse(null);
            if (tk != null && !"Đã Check-in".equalsIgnoreCase(tk.getCheckinStatus())) {
                ppbmWarning = "CẢNH BÁO AN NINH ICAO PPBM: Hành khách vé " + bag.getBooking().getPnrCode()
                        + " chưa quét QR Check-in! Yêu cầu xác nhận khách có mặt hoặc dỡ hành lý " + baggageTag + "!";
                kafkaStream.publish(KafkaTopicConfig.TOPIC_BAGGAGE_RFID, baggageTag, ppbmWarning);
            }
        }

        bag.setStageIdx(nextStage);
        bag.setUpdatedAt(LocalDateTime.now());
        BaggageQr saved = baggageRepo.save(bag);

        String stageName = BAGGAGE_STAGES.get(nextStage);
        kafkaStream.publish(KafkaTopicConfig.TOPIC_BAGGAGE_RFID, baggageTag,
                "Quét RFID/QR kiện " + baggageTag + " -> Chặng " + (nextStage + 1) + "/4: " + stageName);
        auditRepo.save(new AuditLog(actor, "BAGGAGE_SCAN", baggageTag + " -> " + stageName));

        return Map.of(
                "baggage", saved,
                "stageName", stageName,
                "ppbmAlert", ppbmWarning != null ? ppbmWarning : ""
        );
    }

    // UC-08: Bộ phát Telemetry IoT tự động mỗi 2,5 giây đẩy vào Kafka `ground.iot`
    @Scheduled(fixedRate = 2500)
    @Transactional
    public void simulateIotTelemetryTick() {
        if (!simulatorRunning.get()) {
            return;
        }
        List<GroundServiceIot> sensors = iotRepo.findAll();
        for (GroundServiceIot s : sensors) {
            double val = s.getTelemetryVal();
            if ("ENGINE_TEMP".equalsIgnoreCase(s.getServiceType())) {
                String prevStatus = s.getStatus();
                double delta = ThreadLocalRandom.current().nextDouble(-3.0, 3.2);
                val = Math.max(76.0, Math.min(101.5, Math.round((val + delta) * 10.0) / 10.0));
                s.setTelemetryVal(val);
                if (val > s.getAlertThreshold()) {
                    s.setStatus("Cảnh báo đỏ!");
                    long now = System.currentTimeMillis();
                    if (!"Cảnh báo đỏ!".equals(prevStatus) || now - lastOverheatKafkaMs.get() > 30_000) {
                        lastOverheatKafkaMs.set(now);
                        kafkaStream.publish(KafkaTopicConfig.TOPIC_GROUND_IOT, s.getSensorId(),
                                "CẢNH BÁO QUÁ NHIỆT ĐỘNG CƠ: " + s.getSensorId() + " đạt " + val + "°C (> " + s.getAlertThreshold() + "°C)!");
                    }
                } else {
                    s.setStatus("Bình thường");
                }
            } else {
                if (val < 100.0) {
                    val = Math.min(100.0, Math.round((val + ThreadLocalRandom.current().nextDouble(2.0, 6.0)) * 10.0) / 10.0);
                } else if ("FUEL".equalsIgnoreCase(s.getServiceType()) || "CATERING".equalsIgnoreCase(s.getServiceType())) {
                    val = 55.0;
                }
                s.setTelemetryVal(val);
                s.setStatus(val >= 100.0 ? "Hoàn tất" : "Đang phục vụ");
            }
            s.setUpdatedAt(LocalDateTime.now());
            iotRepo.save(s);
        }
    }

    @Transactional
    public GroundServiceIot normalizeSensor(String sensorId, String actor) {
        GroundServiceIot s = iotRepo.findById(sensorId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy cảm biến IoT"));
        if ("ENGINE_TEMP".equalsIgnoreCase(s.getServiceType())) {
            s.setTelemetryVal(85.0);
            s.setStatus("Bình thường");
        } else {
            s.setTelemetryVal(100.0);
            s.setStatus("Hoàn tất");
        }
        s.setUpdatedAt(LocalDateTime.now());
        GroundServiceIot saved = iotRepo.save(s);
        auditRepo.save(new AuditLog(actor, "IOT_NORMALIZE", "Chuẩn hóa an toàn cảm biến " + sensorId));
        return saved;
    }
}
