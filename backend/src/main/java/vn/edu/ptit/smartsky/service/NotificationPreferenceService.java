package vn.edu.ptit.smartsky.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ptit.smartsky.dto.ApiDtos.NotificationSettingRequest;
import vn.edu.ptit.smartsky.entity.AppUser;
import vn.edu.ptit.smartsky.entity.AuditLog;
import vn.edu.ptit.smartsky.entity.UserNotificationSetting;
import vn.edu.ptit.smartsky.repository.AppUserRepository;
import vn.edu.ptit.smartsky.repository.AuditLogRepository;
import vn.edu.ptit.smartsky.repository.UserNotificationSettingRepository;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class NotificationPreferenceService {
    private final UserNotificationSettingRepository settingRepo;
    private final AppUserRepository userRepo;
    private final AuditLogRepository auditRepo;

    public NotificationPreferenceService(
            UserNotificationSettingRepository settingRepo,
            AppUserRepository userRepo,
            AuditLogRepository auditRepo) {
        this.settingRepo = settingRepo;
        this.userRepo = userRepo;
        this.auditRepo = auditRepo;
    }

    @Transactional
    public UserNotificationSetting getOrInitSettings(String username) {
        String cleanUser = (username == null || username.isBlank()) ? "admin" : username.trim();
        return settingRepo.findById(cleanUser).orElseGet(() -> {
            AppUser user = userRepo.findByUsername(cleanUser).orElse(null);
            String role = user != null ? user.getRole() : "ADMIN";
            UserNotificationSetting s = new UserNotificationSetting();
            s.setUsername(cleanUser);
            switch (role) {
                case "PASSENGER" -> {
                    s.setEnableFlightAlerts(true);
                    s.setEnableBookingQr(true);
                    s.setEnableBaggageIot(false);
                    s.setEnableMaintenanceAi(false);
                    s.setEnableSystemSecurity(false);
                    s.setEmailDigest(true);
                }
                case "GROUND" -> {
                    s.setEnableFlightAlerts(true);
                    s.setEnableBookingQr(true);
                    s.setEnableBaggageIot(true);
                    s.setEnableMaintenanceAi(false);
                    s.setEnableSystemSecurity(false);
                }
                case "MRO" -> {
                    s.setEnableFlightAlerts(false);
                    s.setEnableBookingQr(false);
                    s.setEnableBaggageIot(true);
                    s.setEnableMaintenanceAi(true);
                    s.setEnableSystemSecurity(false);
                }
                case "OCC" -> {
                    s.setEnableFlightAlerts(true);
                    s.setEnableBookingQr(false);
                    s.setEnableBaggageIot(false);
                    s.setEnableMaintenanceAi(true);
                    s.setEnableSystemSecurity(false);
                }
                default -> {
                    s.setEnableFlightAlerts(true);
                    s.setEnableBookingQr(true);
                    s.setEnableBaggageIot(true);
                    s.setEnableMaintenanceAi(true);
                    s.setEnableSystemSecurity(true);
                }
            }
            s.setSoundAlert(true);
            s.setUpdatedAt(LocalDateTime.now());
            return settingRepo.save(s);
        });
    }

    private String classifyCategory(String actionType) {
        String t = actionType == null ? "" : actionType.toUpperCase();
        if (t.contains("FLIGHT") || t.contains("AIRPORT") || t.contains("ROUTE")) return "FLIGHT";
        if (t.contains("BOOKING") || t.contains("QR_CHECKIN")) return "BOOKING";
        if (t.contains("BAGGAGE") || t.contains("IOT")) return "BAGGAGE_IOT";
        if (t.contains("MAINT") || t.contains("AI_")) return "MAINT_AI";
        if (t.contains("AUTH")) return "SECURITY";
        return "FLIGHT";
    }

    private boolean isCategoryEnabled(UserNotificationSetting s, String category) {
        return switch (category) {
            case "FLIGHT" -> Boolean.TRUE.equals(s.getEnableFlightAlerts());
            case "BOOKING" -> Boolean.TRUE.equals(s.getEnableBookingQr());
            case "BAGGAGE_IOT" -> Boolean.TRUE.equals(s.getEnableBaggageIot());
            case "MAINT_AI" -> Boolean.TRUE.equals(s.getEnableMaintenanceAi());
            case "SECURITY" -> Boolean.TRUE.equals(s.getEnableSystemSecurity());
            default -> true;
        };
    }

    @Transactional
    public Map<String, Object> getFeedForUser(String username) {
        UserNotificationSetting s = getOrInitSettings(username);
        AppUser user = userRepo.findByUsername(s.getUsername()).orElse(null);
        String role = user != null ? user.getRole() : "ADMIN";
        String cleanFullName = user != null && user.getFullName() != null
                ? user.getFullName().replaceAll("\\s*\\([^)]*\\)\\s*$", "").trim().toLowerCase()
                : "";

        List<Map<String, Object>> items = new ArrayList<>();
        long unread = 0;

        for (AuditLog log : auditRepo.findTop50ByOrderByCreatedAtDesc()) {
            String cat = classifyCategory(log.getActionType());
            if (!isCategoryEnabled(s, cat)) continue;

            if ("PASSENGER".equals(role)) {
                if ("BOOKING".equals(cat) || "BAGGAGE_IOT".equals(cat)) {
                    String detailLower = (log.getDetail() != null ? log.getDetail() : "").toLowerCase();
                    boolean belongsToMe = s.getUsername().equalsIgnoreCase(log.getActor())
                            || (!cleanFullName.isEmpty() && detailLower.contains(cleanFullName));
                    if (!belongsToMe) continue;
                } else if ("SECURITY".equals(cat) && !s.getUsername().equalsIgnoreCase(log.getActor())) {
                    continue;
                }
            }

            boolean isUnread = s.getLastReadAt() == null
                    || (log.getCreatedAt() != null && log.getCreatedAt().isAfter(s.getLastReadAt()));
            if (isUnread) unread++;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", log.getAuditId());
            row.put("time", log.getCreatedAt() != null ? log.getCreatedAt().toLocalTime().withNano(0).toString() : "--:--");
            row.put("topic", log.getActionType());
            row.put("category", cat);
            row.put("key", log.getActor());
            row.put("message", log.getDetail());
            row.put("unread", isUnread);
            items.add(row);
            if (items.size() >= 15) break;
        }

        Map<String, Object> settingsDto = new LinkedHashMap<>();
        settingsDto.put("username", s.getUsername());
        settingsDto.put("enableFlightAlerts", Boolean.TRUE.equals(s.getEnableFlightAlerts()));
        settingsDto.put("enableBookingQr", Boolean.TRUE.equals(s.getEnableBookingQr()));
        settingsDto.put("enableBaggageIot", Boolean.TRUE.equals(s.getEnableBaggageIot()));
        settingsDto.put("enableMaintenanceAi", Boolean.TRUE.equals(s.getEnableMaintenanceAi()));
        settingsDto.put("enableSystemSecurity", Boolean.TRUE.equals(s.getEnableSystemSecurity()));
        settingsDto.put("emailDigest", Boolean.TRUE.equals(s.getEmailDigest()));
        settingsDto.put("soundAlert", Boolean.TRUE.equals(s.getSoundAlert()));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("username", s.getUsername());
        res.put("role", role);
        res.put("unreadCount", unread);
        res.put("settings", settingsDto);
        res.put("items", items);
        return res;
    }

    @Transactional
    public Map<String, Object> updateSettings(String username, NotificationSettingRequest req) {
        UserNotificationSetting s = getOrInitSettings(username);
        if (req.enableFlightAlerts() != null) s.setEnableFlightAlerts(req.enableFlightAlerts());
        if (req.enableBookingQr() != null) s.setEnableBookingQr(req.enableBookingQr());
        if (req.enableBaggageIot() != null) s.setEnableBaggageIot(req.enableBaggageIot());
        if (req.enableMaintenanceAi() != null) s.setEnableMaintenanceAi(req.enableMaintenanceAi());
        if (req.enableSystemSecurity() != null) s.setEnableSystemSecurity(req.enableSystemSecurity());
        if (req.emailDigest() != null) s.setEmailDigest(req.emailDigest());
        if (req.soundAlert() != null) s.setSoundAlert(req.soundAlert());
        s.setUpdatedAt(LocalDateTime.now());
        settingRepo.save(s);
        return getFeedForUser(s.getUsername());
    }

    @Transactional
    public Map<String, Object> markAllRead(String username) {
        UserNotificationSetting s = getOrInitSettings(username);
        s.setLastReadAt(LocalDateTime.now());
        s.setUpdatedAt(LocalDateTime.now());
        settingRepo.save(s);
        return getFeedForUser(s.getUsername());
    }
}
