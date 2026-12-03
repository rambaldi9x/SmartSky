package vn.edu.ptit.smartsky.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.ptit.smartsky.dto.ApiDtos.NotificationSettingRequest;
import vn.edu.ptit.smartsky.service.NotificationPreferenceService;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {
    private final NotificationPreferenceService service;

    public NotificationController(NotificationPreferenceService service) {
        this.service = service;
    }

    private String resolveUsername(Authentication auth) {
        if (auth == null || auth.getName() == null || "demo_operator".equals(auth.getName())) {
            return "admin";
        }
        return auth.getName();
    }

    @GetMapping("/me")
    public Map<String, Object> myNotifications(Authentication auth) {
        return service.getFeedForUser(resolveUsername(auth));
    }

    @PutMapping("/settings")
    public Map<String, Object> updateSettings(@RequestBody NotificationSettingRequest req, Authentication auth) {
        return service.updateSettings(resolveUsername(auth), req);
    }

    @PostMapping("/read-all")
    public Map<String, Object> markAllRead(Authentication auth) {
        return service.markAllRead(resolveUsername(auth));
    }
}
