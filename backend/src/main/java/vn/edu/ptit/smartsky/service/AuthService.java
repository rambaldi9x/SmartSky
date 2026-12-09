package vn.edu.ptit.smartsky.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.ptit.smartsky.config.JwtService;
import vn.edu.ptit.smartsky.dto.ApiDtos.LoginRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.LoginResponse;
import vn.edu.ptit.smartsky.entity.AppUser;
import vn.edu.ptit.smartsky.entity.AuditLog;
import vn.edu.ptit.smartsky.repository.AppUserRepository;
import vn.edu.ptit.smartsky.repository.AuditLogRepository;

import java.time.LocalDateTime;
import java.util.Map;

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

    // UC-01: Đăng nhập RBAC 5 vai trò + Tạm khóa 15 phút nếu sai mật khẩu 5 lần
    public LoginResponse login(LoginRequest req) {
        AppUser user = userRepo.findByUsername(req.username().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tài khoản không tồn tại trong hệ thống SmartSky"));

        if (Boolean.FALSE.equals(user.getActive())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản đã bị vô hiệu hóa");
        }

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.LOCKED,
                    "Tài khoản đang tạm khóa an ninh đến " + user.getLockedUntil().toLocalTime().withNano(0) + " do nhập sai quá 5 lần (UC-01)");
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

    // UC-01 Luồng thay thế: Khôi phục mật khẩu & mở khóa tài khoản
    public Map<String, Object> recoverPassword(String username) {
        AppUser user = userRepo.findByUsername(username.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản '" + username + "' trong hệ thống"));
        user.setFailedAttempts(0);
        user.setLockedUntil(null);
        user.setPasswordHash(passwordEncoder.encode("SmartSky@2026"));
        userRepo.save(user);
        auditRepo.save(new AuditLog(user.getUsername(), "AUTH_RECOVERY",
                "Khôi phục mật khẩu & mở khóa phiên đăng nhập cho tài khoản " + user.getUsername()));
        return Map.of(
                "message", "Đã đặt lại mật khẩu và mở khóa tài khoản " + user.getUsername() + " (mật khẩu mặc định: SmartSky@2026).",
                "username", user.getUsername()
        );
    }
}
