package com.alphacompass.api.security;

import java.net.MalformedURLException;
import java.net.URI;
import java.text.ParseException;
import java.util.Collection;
import java.util.List;
import java.util.Map;

import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidationException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.MappedJwtClaimSetConverter;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.Ed25519Verifier;
import com.nimbusds.jose.jwk.JWK;
import com.nimbusds.jose.jwk.JWKMatcher;
import com.nimbusds.jose.jwk.JWKSelector;
import com.nimbusds.jose.jwk.KeyType;
import com.nimbusds.jose.jwk.OctetKeyPair;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.jwk.source.JWKSourceBuilder;
import com.nimbusds.jose.proc.SecurityContext;
import com.nimbusds.jwt.SignedJWT;

/** Verifies Neon Auth tokens (EdDSA / Ed25519), which Spring's built-in decoder can't check */
public class NeonJwtDecoder implements JwtDecoder {

    private final JWKSource<SecurityContext> keys;
    private final OAuth2TokenValidator<Jwt> validator;
    private final MappedJwtClaimSetConverter claimConverter = MappedJwtClaimSetConverter.withDefaults(Map.of());

    public NeonJwtDecoder(String authUrl) {
        String base = authUrl.replaceAll("/+$", "");
        URI uri = URI.create(base);
        String origin = uri.getScheme() + "://" + uri.getAuthority();
        try {
            this.keys = JWKSourceBuilder.create(URI.create(base + "/.well-known/jwks.json").toURL()).build();
        } catch (MalformedURLException e) {
            throw new IllegalArgumentException("Invalid Neon Auth URL: " + authUrl, e);
        }
        // Issuer and audience are the auth URL's origin; the full URL is accepted too, just in case
        List<String> accepted = List.of(origin, base);
        OAuth2TokenValidator<Jwt> audience = new JwtClaimValidator<Collection<String>>(JwtClaimNames.AUD,
                aud -> aud != null && aud.stream().anyMatch(accepted::contains));
        OAuth2TokenValidator<Jwt> issuer = new JwtClaimValidator<Object>(JwtClaimNames.ISS,
                iss -> iss != null && accepted.contains(iss.toString()));
        this.validator = new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefault(), issuer, audience);
    }

    @Override
    public Jwt decode(String token) throws JwtException {
        try {
            SignedJWT signed = SignedJWT.parse(token);
            JWSHeader header = signed.getHeader();
            JWSAlgorithm alg = header.getAlgorithm();
            if (!JWSAlgorithm.EdDSA.equals(alg) && !JWSAlgorithm.Ed25519.equals(alg)) {
                throw new BadJwtException("Unsupported token algorithm: " + alg);
            }

            OctetKeyPair key = findKey(header.getKeyID());
            if (!signed.verify(new Ed25519Verifier(key.toPublicJWK()))) {
                throw new BadJwtException("Invalid token signature");
            }

            Map<String, Object> claims = claimConverter.convert(signed.getJWTClaimsSet().getClaims());
            Jwt jwt = Jwt.withTokenValue(token)
                    .headers(h -> h.putAll(header.toJSONObject()))
                    .claims(c -> c.putAll(claims))
                    .build();

            OAuth2TokenValidatorResult result = validator.validate(jwt);
            if (result.hasErrors()) {
                throw new JwtValidationException("Invalid token", result.getErrors());
            }
            return jwt;
        } catch (ParseException | IllegalArgumentException e) {
            throw new BadJwtException("Malformed token", e);
        } catch (JOSEException e) {
            throw new BadJwtException("Couldn't verify token", e);
        }
    }

    // Looks the signing key up by its id (the key set is cached and refreshed by Nimbus)
    private OctetKeyPair findKey(String keyId) throws JOSEException {
        JWKMatcher matcher = new JWKMatcher.Builder().keyType(KeyType.OKP).keyID(keyId).build();
        List<JWK> found;
        try {
            found = keys.get(new JWKSelector(matcher), null);
        } catch (Exception e) {
            throw new JwtException("Couldn't load Neon Auth signing keys", e);
        }
        if (found.isEmpty() || !(found.get(0) instanceof OctetKeyPair key)) {
            throw new BadJwtException("Unknown token signing key");
        }
        return key;
    }
}
