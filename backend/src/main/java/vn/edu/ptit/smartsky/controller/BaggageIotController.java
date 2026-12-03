package vn.edu.ptit.smartsky.controller;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.ptit.smartsky.dto.ApiDtos.BaggageCreateRequest;
import vn.edu.ptit.smartsky.entity.BaggageQr;
import vn.edu.ptit.smartsky.entity.GroundServiceIot;
import vn.edu.ptit.smartsky.service.BaggageAndIotService;
import vn.edu.ptit.smartsky.service.KafkaEventStreamService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class BaggageIotController {
    private final BaggageAndIotService service;
    private final KafkaEventStreamService kafkaStream;

    public BaggageIotController(BaggageAndIotService service, KafkaEventStreamService kafkaStream) {
        this.service = service;
        this.kafkaStream = kafkaStream;
    }

    @GetMapping("/baggage")
    public List<BaggageQr> getBaggages() { return service.getAllBaggages(); }

    @PostMapping("/baggage")
    @PreAuthorize("hasAnyRole('ADMIN','GROUND','OCC')")
    public BaggageQr registerBaggage(@Valid @RequestBody BaggageCreateRequest req, Authentication auth) {
        return service.registerBaggage(req, auth != null ? auth.getName() : "ground");
    }

    @PostMapping("/baggage/{tag}/scan-next")
    @PreAuthorize("hasAnyRole('ADMIN','GROUND','OCC')")
    public Map<String, Object> scanNext(@PathVariable String tag, Authentication auth) {
        return service.advanceBaggageStage(tag, auth != null ? auth.getName() : "ground");
    }

    @GetMapping("/iot/sensors")
    public Map<String, Object> getSensors() {
        return Map.of(
                "running", service.isSimulatorRunning(),
                "sensors", service.getAllSensors()
        );
    }

    @PostMapping("/iot/toggle")
    @PreAuthorize("hasAnyRole('ADMIN','GROUND','OCC','MRO')")
    public Map<String, Object> toggleIot(@RequestParam(required = false) Boolean enabled, Authentication auth) {
        boolean running = service.toggleSimulator(enabled, auth != null ? auth.getName() : "ground");
        return Map.of("running", running);
    }

    @PostMapping("/iot/sensors/{sensorId}/normalize")
    @PreAuthorize("hasAnyRole('ADMIN','GROUND','OCC','MRO')")
    public GroundServiceIot normalize(@PathVariable String sensorId, Authentication auth) {
        return service.normalizeSensor(sensorId, auth != null ? auth.getName() : "ground");
    }

    @GetMapping("/events/recent")
    public List<Map<String, Object>> recentEvents() {
        return kafkaStream.getRecentEvents();
    }
}
