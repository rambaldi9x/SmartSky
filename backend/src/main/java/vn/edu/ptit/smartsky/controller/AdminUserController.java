package vn.edu.ptit.smartsky.controller;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.ptit.smartsky.dto.ApiDtos.AdminUserCreateRequest;
import vn.edu.ptit.smartsky.dto.ApiDtos.AdminUserDto;
import vn.edu.ptit.smartsky.service.AuthService;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {
    private final AuthService authService;

    public AdminUserController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping
    public List<AdminUserDto> listUsers() {
        return authService.listUsersForAdmin();
    }

    @PostMapping
    public AdminUserDto createUser(@Valid @RequestBody AdminUserCreateRequest req, Authentication auth) {
        return authService.createUserByAdmin(req, auth != null ? auth.getName() : "admin");
    }

    @PatchMapping("/{username}/toggle-active")
    public AdminUserDto toggleActive(@PathVariable String username, Authentication auth) {
        return authService.toggleUserActive(username, auth != null ? auth.getName() : "admin");
    }

    @PostMapping("/{username}/unlock")
    public AdminUserDto unlockUser(@PathVariable String username, Authentication auth) {
        return authService.unlockUserByAdmin(username, auth != null ? auth.getName() : "admin");
    }
}
