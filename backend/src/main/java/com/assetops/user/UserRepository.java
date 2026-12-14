package com.assetops.user;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface UserRepository extends JpaRepository<User, Long> {
    Page<User> findByRoleAndNameContainingIgnoreCaseOrderByNameAscIdAsc(Role role, String name, Pageable page);

    Optional<User> findByEmailIgnoreCase(String email);
}
