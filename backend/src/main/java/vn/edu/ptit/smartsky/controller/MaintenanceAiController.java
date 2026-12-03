package vn.edu.ptit.smartsky.controller;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.ptit.smartsky.dto.ApiDtos.*;
import vn.edu.ptit.smartsky.entity.AiPredictionLog;
import vn.edu.ptit.smartsky.entity.MaintenanceSchedule;
import vn.edu.ptit.smartsky.service.MaintenanceAndAiService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class MaintenanceAiController {
    private final MaintenanceAndAiService service;

    public MaintenanceAiController(MaintenanceAndAiService service) {
        this.service = service;
    }

    @GetMapping("/maintenance")
    public List<MaintenanceSchedule> getMaintenance() { return service.getAllMaintenance(); }

    @PostMapping("/maintenance")
    @PreAuthorize("hasAnyRole('ADMIN','MRO','OCC')")
    public MaintenanceSchedule schedule(@Valid @RequestBody MaintenanceCreateRequest req, Authentication auth) {
        return service.scheduleMaintenance(req, auth != null ? auth.getName() : "mro");
    }

    @PostMapping("/maintenance/{maintId}/complete")
    @PreAuthorize("hasAnyRole('ADMIN','MRO')")
    public MaintenanceSchedule complete(@PathVariable Integer maintId, Authentication auth) {
        return service.completeMaintenance(maintId, auth != null ? auth.getName() : "mro");
    }

    @PostMapping("/ai/predict-delay")
    @PreAuthorize("hasAnyRole('ADMIN','OCC','MRO')")
    public AiPredictResponse predictDelay(@Valid @RequestBody AiPredictRequest req, Authentication auth) {
        return service.predictFlightDelay(req, auth != null ? auth.getName() : "occ");
    }

    @GetMapping("/ai/logs")
    public List<AiPredictionLog> getAiLogs() { return service.getRecentAiLogs(); }

    @GetMapping("/analytics/dashboard")
    public DashboardSummary getDashboard() { return service.getDashboardSummary(); }

    @GetMapping("/analytics/report")
    public Map<String, Object> getDetailedReport() { return service.getDetailedAnalyticsReport(); }

    @GetMapping("/search")
    public Map<String, Object> globalSearch(@RequestParam(defaultValue = "") String q) {
        return service.searchGlobal(q);
    }
}
