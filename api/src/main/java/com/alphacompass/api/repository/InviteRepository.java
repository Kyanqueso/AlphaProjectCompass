package com.alphacompass.api.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.alphacompass.api.entity.Invite;

public interface InviteRepository extends JpaRepository<Invite, Integer> {

    // Invites not accepted yet
    List<Invite> findByAcceptedAtIsNull();

    // Newest unaccepted invite for an email
    Optional<Invite> findFirstByEmailAndAcceptedAtIsNullOrderByExpiresAtDesc(String email);

    Optional<Invite> findByToken(String token);

    // Clears old (expired) invites for an email before "Invite again" creates a new one
    void deleteByEmailAndAcceptedAtIsNull(String email);
}
