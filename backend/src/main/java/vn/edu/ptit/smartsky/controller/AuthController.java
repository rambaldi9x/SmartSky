package vn.edu.ptit.smartsky.controller;

import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.ptit.smartsky.dto.ApiDtos.ForgotPasswordRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.LoginRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.LoginResponse;
import vn.edu.ptit.smartsky.service.AuthService;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        return authService.login(req);
    }

    @PostMapping("/recover")
    public Map<String, Object> recover(@Valid @RequestBody ForgotPasswordRequest req) {
        return authService.recoverPassword(req.username());
    }

    @GetMapping("/me")
    public Map<String, Object> me(Authentication auth) {
        if (auth == null) {
            return Map.of("authenticated", false);
        }
        return Map.of(
                "authenticated", true,
                "username", auth.getName(),
                "authorities", auth.getAuthorities()
        );
    }
}
