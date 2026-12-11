package com.pravegdynamics.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;

/**
 * Lightweight HMAC-SHA256 JWT issuer and verifier.
 */
@Service
public class JwtService {

    private static final long EXPIRY_SECONDS = 86_400; // 24 hours
    private final byte[] secretBytes;
    private final ObjectMapper objectMapper;

    public JwtService(
            @Value("${praveg.auth.jwt-secret:dev-only-local-jwt-secret-change-in-prod-32bytes}") String secret,
            ObjectMapper objectMapper) {
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.objectMapper = objectMapper;
    }

    public record Claims(String sub, String name, long exp) {}

    public String issueToken(UserEntity user) {
        try {
            long exp = Instant.now().getEpochSecond() + EXPIRY_SECONDS;
            String header = b64Url(objectMapper.writeValueAsBytes(Map.of("alg", "HS256", "typ", "JWT")));
            String payload = b64Url(objectMapper.writeValueAsBytes(Map.of(
                    "sub", user.getEmail(),
                    "name", user.getFullName(),
                    "exp", exp)));
            String signingInput = header + "." + payload;
            String sig = b64Url(hmacSha256(signingInput));
            return signingInput + "." + sig;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to issue JWT", e);
        }
    }

    public Claims verify(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) return null;

            byte[] expectedSig = hmacSha256(parts[0] + "." + parts[1]);
            byte[] actualSig = Base64.getUrlDecoder().decode(parts[2]);
            if (!MessageDigest.isEqual(expectedSig, actualSig)) return null;

            byte[] payloadBytes = Base64.getUrlDecoder().decode(parts[1]);
            Claims claims = objectMapper.readValue(payloadBytes, Claims.class);
            if (claims.exp() < Instant.now().getEpochSecond()) return null;
            return claims;
        } catch (Exception e) {
            return null;
        }
    }

    private byte[] hmacSha256(String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secretBytes, "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }

    private static String b64Url(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
