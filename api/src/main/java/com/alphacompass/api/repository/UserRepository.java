package com.alphacompass.api.repository;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import com.alphacompass.api.entity.User;

// "Active" = not removed (removedAt is null)
public interface UserRepository extends JpaRepository<User, String> {

    Page<User> findByRemovedAtIsNull(Pageable pageable);

    List<User> findByRemovedAtIsNull();

    boolean existsByEmailAndRemovedAtIsNull(String email);

    long countByRoleAndRemovedAtIsNull(User.Role role);
}
