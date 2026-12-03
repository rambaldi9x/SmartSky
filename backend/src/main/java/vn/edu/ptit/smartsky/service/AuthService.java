package vn.edu.ptit.smartsky.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.ptit.smartsky.config.JwtService;
import vn.edu.ptit.smartsky.dto.ApiDtos.AdminUserCreateRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.AdminUserDto;
import vn.edu.ptit.smartsky.dto.ApiDtos.LoginRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.LoginResponse;
import vn.edu.ptit.smartsky.entity.AppUser;
import vn.edu.ptit.smartsky.entity.AuditLog;
import vn.edu.ptit.smartsky.repository.AppUserRepository;
import vn.edu.ptit.smartsky.repository.AuditLogRepository;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class AuthService {
    private final AppUserRepository userRepo;
    private final AuditLogRepository auditRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final int maxFailedAttempts;
    private final int lockDurationMinutes;
    private final long jwtExpirationMinutes;

    public AuthService(
            AppUserRepository userRepo,
            AuditLogRepository auditRepo,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${smartsky.security.max-failed-attempts:5}") int maxFailedAttempts,
            @Value("${smartsky.security.lock-duration-minutes:15}") int lockDurationMinutes,
            @Value("${smartsky.security.jwt-expiration-minutes:30}") long jwtExpirationMinutes) {
        this.userRepo = userRepo;
        this.auditRepo = auditRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.maxFailedAttempts = maxFailedAttempts;
        this.lockDurationMinutes = lockDurationMinutes;
        this.jwtExpirationMinutes = jwtExpirationMinutes;
    }

    // UC-01: Đăng nhập & Phân quyền RBAC 5 vai trò + Tạm khóa 15 phút nếu sai mật khẩu 5 lần
    public LoginResponse login(LoginRequest req) {
        AppUser user = userRepo.findByUsername(req.username().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tài khoản không tồn tại trong hệ thống SmartSky"));

        if (Boolean.FALSE.equals(user.getActive())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản đã bị vô hiệu hóa");
        }

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.LOCKED,
                    "Tài khoản đang tạm khóa an ninh đến " + user.getLockedUntil().toLocalTime() + " do nhập sai quá 5 lần (UC-01)");
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            int fails = (user.getFailedAttempts() == null ? 0 : user.getFailedAttempts()) + 1;
            user.setFailedAttempts(fails);
            if (fails >= maxFailedAttempts) {
                user.setLockedUntil(LocalDateTime.now().plusMinutes(lockDurationMinutes));
                userRepo.save(user);
                auditRepo.save(new AuditLog(user.getUsername(), "AUTH_LOCKED",
                        "Tạm khóa 15 phút do nhập sai mật khẩu " + fails + " lần liên tiếp"));
                throw new ResponseStatusException(HttpStatus.LOCKED,
                        "Sai mật khẩu " + fails + " lần liên tiếp! Tài khoản bị khóa tạm thời 15 phút.");
            }
            userRepo.save(user);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Mật khẩu không chính xác (Lần thử " + fails + "/" + maxFailedAttempts + ")");
        }

        user.setFailedAttempts(0);
        user.setLockedUntil(null);
        userRepo.save(user);

        String token = jwtService.generateToken(user.getUsername(), user.getRole(), user.getFullName());
        auditRepo.save(new AuditLog(user.getUsername(), "AUTH_LOGIN",
                "Đăng nhập thành công với vai trò RBAC: " + user.getRole()));
        return new LoginResponse(token, user.getUsername(), user.getFullName(), user.getRole(), jwtExpirationMinutes);
    }

    // UC-01 Luồng thay thế A1: Khôi phục mật khẩu & mở khóa tài khoản
    public java.util.Map<String, Object> recoverPassword(String username) {
        AppUser user = userRepo.findByUsername(username.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản '" + username + "' trong hệ thống"));
        user.setFailedAttempts(0);
        user.setLockedUntil(null);
        user.setPasswordHash(passwordEncoder.encode("SmartSky@2026"));
        userRepo.save(user);
        auditRepo.save(new AuditLog(user.getUsername(), "AUTH_RECOVERY",
                "Khôi phục mật khẩu & mở khóa phiên đăng nhập cho tài khoản " + user.getUsername()));
        return java.util.Map.of(
                "message", "Đã đặt lại mật khẩu và mở khóa phiên đăng nhập cho tài khoản " + user.getUsername() + ". Vui lòng kiểm tra thông tin đăng nhập từ quản trị viên.",
                "username", user.getUsername()
        );
    }

    private AdminUserDto toAdminDto(AppUser u) {
        return new AdminUserDto(
                u.getUserId(),
                u.getUsername(),
                u.getFullName(),
                u.getRole(),
                !Boolean.FALSE.equals(u.getActive()),
                u.getFailedAttempts() == null ? 0 : u.getFailedAttempts(),
                u.getLockedUntil() != null && u.getLockedUntil().isAfter(LocalDateTime.now())
                        ? u.getLockedUntil().toLocalTime().withNano(0).toString()
                        : null
        );
    }

    public List<AdminUserDto> listUsersForAdmin() {
        return userRepo.findAll(Sort.by(Sort.Direction.ASC, "userId"))
                .stream()
                .map(this::toAdminDto)
                .toList();
    }

    public AdminUserDto createUserByAdmin(AdminUserCreateRequest req, String actor) {
        String cleanUser = req.username().trim().toLowerCase();
        if (userRepo.findByUsername(cleanUser).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập '" + cleanUser + "' đã tồn tại!");
        }
        String role = req.role().trim().toUpperCase();
        if (!List.of("ADMIN", "OCC", "GROUND", "MRO", "PASSENGER").contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò RBAC không hợp lệ: " + role);
        }
        AppUser u = new AppUser();
        u.setUsername(cleanUser);
        u.setFullName(req.fullName().trim());
        u.setRole(role);
        u.setPasswordHash(passwordEncoder.encode(req.password()));
        u.setActive(true);
        AppUser saved = userRepo.save(u);
        auditRepo.save(new AuditLog(actor, "ADMIN_USER_CREATE",
                "Quản trị viên tạo tài khoản @" + saved.getUsername() + " (Vai trò: " + saved.getRole() + ")"));
        return toAdminDto(saved);
    }

    public AdminUserDto toggleUserActive(String username, String actor) {
        String cleanUser = username.trim().toLowerCase();
        if ("admin".equals(cleanUser) || cleanUser.equalsIgnoreCase(actor)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tự vô hiệu hóa tài khoản quản trị đang hoạt động!");
        }
        AppUser u = userRepo.findByUsername(cleanUser)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản: " + cleanUser));
        boolean next = Boolean.FALSE.equals(u.getActive());
        u.setActive(next);
        AppUser saved = userRepo.save(u);
        auditRepo.save(new AuditLog(actor, "ADMIN_USER_STATUS",
                "Quản trị viên " + (next ? "kích hoạt lại" : "tạm khóa") + " tài khoản @" + saved.getUsername()));
        return toAdminDto(saved);
    }

    public AdminUserDto unlockUserByAdmin(String username, String actor) {
        String cleanUser = username.trim().toLowerCase();
        AppUser u = userRepo.findByUsername(cleanUser)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản: " + cleanUser));
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        u.setActive(true);
        AppUser saved = userRepo.save(u);
        auditRepo.save(new AuditLog(actor, "ADMIN_USER_UNLOCK",
                "Quản trị viên mở khóa an ninh cho tài khoản @" + saved.getUsername()));
        return toAdminDto(saved);
    }
}
