package com.assetops.user;

import org.springframework.data.jpa.repository.*;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface UserRepository extends JpaRepository<User, Long> {
    Page<User> findByRoleAndNameContainingIgnoreCaseOrderByNameAscIdAsc(Role role, String name, Pageable page);

    @Query("select u.role from User u where lower(u.email) = lower(:email)")
    Role currentRole(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> lockById(Long id);

    @Query("""
            select u from User u where (:role is null or u.role = :role)
              and (locate(lower(:q),lower(u.name)) > 0 or locate(lower(:q),lower(u.email)) > 0)
            order by lower(u.name), u.id
            """)
    Page<User> search(String q, Role role, Pageable page);

    Optional<User> findByEmailIgnoreCase(String email);
}
