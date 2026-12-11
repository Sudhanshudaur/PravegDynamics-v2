package com.pravegdynamics.auth;

import com.pravegdynamics.common.BadRequestException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Auth", description = "Pilot registration and login (MySQL-backed)")
public class AuthController {

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(
            UserRepository userRepo,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @NotBlank @Size(min = 6, max = 100) String password) {
    }

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password) {
    }

    public record UserProfile(Long id, String email, String fullName) {}

    public record AuthResponse(String token, UserProfile user) {}

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register a new pilot account")
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();
        if (userRepo.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new BadRequestException("email-exists", "An account with this email already exists.");
        }
        UserEntity user = new UserEntity();
        user.setEmail(normalizedEmail);
        user.setFullName(req.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        UserEntity saved = userRepo.save(user);

        String token = jwtService.issueToken(saved);
        return new AuthResponse(token, new UserProfile(saved.getId(), saved.getEmail(), saved.getFullName()));
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate pilot and return JWT")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        UserEntity user = userRepo.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> new BadRequestException("invalid-credentials", "Invalid email or password."));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new BadRequestException("invalid-credentials", "Invalid email or password.");
        }

        String token = jwtService.issueToken(user);
        return new AuthResponse(token, new UserProfile(user.getId(), user.getEmail(), user.getFullName()));
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated pilot profile")
    public UserProfile me(Authentication auth) {
        if (auth == null || auth.getName() == null) {
            throw new BadRequestException("unauthenticated", "Not signed in.");
        }
        UserEntity user = userRepo.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> new BadRequestException("user-not-found", "User not found."));
        return new UserProfile(user.getId(), user.getEmail(), user.getFullName());
    }
}
