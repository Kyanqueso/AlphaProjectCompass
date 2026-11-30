package com.alphacompass.api.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.Ed25519Signer;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.OctetKeyPair;
import com.nimbusds.jose.jwk.gen.OctetKeyPairGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;

// Signs tokens like Neon Auth does and serves the key set from a local server
class NeonJwtDecoderTest {

    private static HttpServer server;
    private static OctetKeyPair key;
    private static String origin;
    private static NeonJwtDecoder decoder;

    @BeforeAll
    static void start() throws Exception {
        key = new OctetKeyPairGenerator(Curve.Ed25519).keyID("test-key").generate();
        byte[] jwks = new JWKSet(key.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);

        server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        server.createContext("/neondb/auth/.well-known/jwks.json", exchange -> {
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, jwks.length);
            exchange.getResponseBody().write(jwks);
            exchange.close();
        });
        server.start();

        origin = "http://localhost:" + server.getAddress().getPort();
        decoder = new NeonJwtDecoder(origin + "/neondb/auth");
    }

    @AfterAll
    static void stop() {
        server.stop(0);
    }

    @Test
    void acceptsAValidToken() throws Exception {
        Jwt jwt = decoder.decode(token(claims().build(), key));
        assertEquals("user-123", jwt.getSubject());
        assertEquals("ana@example.com", jwt.getClaimAsString("email"));
        assertTrue(jwt.getClaimAsBoolean("emailVerified"));
    }

    @Test
    void rejectsATamperedSignature() throws Exception {
        OctetKeyPair other = new OctetKeyPairGenerator(Curve.Ed25519).keyID("test-key").generate();
        assertThrows(JwtException.class, () -> decoder.decode(token(claims().build(), other)));
    }

    @Test
    void rejectsAnExpiredToken() throws Exception {
        Instant past = Instant.now().minusSeconds(3600);
        JWTClaimsSet expired = claims().issueTime(Date.from(past)).expirationTime(Date.from(past.plusSeconds(900))).build();
        assertThrows(JwtException.class, () -> decoder.decode(token(expired, key)));
    }

    @Test
    void rejectsExpiryBeforeIssueTime() throws Exception {
        JWTClaimsSet broken = claims().expirationTime(Date.from(Instant.now().minusSeconds(600))).build();
        assertThrows(JwtException.class, () -> decoder.decode(token(broken, key)));
    }

    @Test
    void rejectsAnotherIssuer() throws Exception {
        JWTClaimsSet foreign = claims().issuer("https://evil.example.com").build();
        assertThrows(JwtException.class, () -> decoder.decode(token(foreign, key)));
    }

    @Test
    void rejectsAnUnknownKey() throws Exception {
        OctetKeyPair unknown = new OctetKeyPairGenerator(Curve.Ed25519).keyID("other-key").generate();
        assertThrows(JwtException.class, () -> decoder.decode(token(claims().build(), unknown)));
    }

    private static JWTClaimsSet.Builder claims() {
        Instant now = Instant.now();
        return new JWTClaimsSet.Builder()
                .subject("user-123")
                .issuer(origin)
                .audience(origin)
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(900)))
                .claim("email", "ana@example.com")
                .claim("emailVerified", true)
                .claim("name", "Ana Cruz");
    }

    private static String token(JWTClaimsSet claims, OctetKeyPair signingKey) throws Exception {
        JWSHeader header = new JWSHeader.Builder(JWSAlgorithm.EdDSA).keyID(signingKey.getKeyID()).build();
        SignedJWT jwt = new SignedJWT(header, claims);
        jwt.sign(new Ed25519Signer(signingKey));
        return jwt.serialize();
    }
}
