package com.assetops.user;

import com.assetops.assignment.AssignmentRepository;
import com.assetops.common.PageData;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.*;

@Service
class UserAdminService {
    private final UserRepository users;
    private final AssignmentRepository assignments;
    private final JdbcTemplate db;

    UserAdminService(UserRepository users, AssignmentRepository assignments, JdbcTemplate db) {
        this.users = users;
        this.assignments = assignments;
        this.db = db;
    }

    @Transactional(readOnly = true)
    public PageData<UserProfile> list(String q, Role role, Pageable page) {
        return PageData.from(users.search(q, role, page).map(UserProfile::from));
    }

    @Transactional
    public UserProfile change(String email, Long id, Role next) {
        var admin = users.findByEmailIgnoreCase(email).orElseThrow(() -> new ResponseStatusException(UNAUTHORIZED));
        if (admin.getRole() != Role.ADMIN || admin.getId().equals(id) || next == Role.ADMIN)
            throw new ResponseStatusException(FORBIDDEN);

        // Assignment takes the same row lock before checking technician eligibility.
        var target = users.lockById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        Role previous = target.getRole();
        if (previous == Role.ADMIN) throw new ResponseStatusException(FORBIDDEN);
        if (previous == next) throw new ResponseStatusException(CONFLICT);
        if (previous == Role.TECHNICIAN && assignments.existsByTechnicianIdAndEndedAtIsNull(id))
            throw new ResponseStatusException(CONFLICT, "Reassign or close active tickets first.");

        target.changeRole(next);
        db.update("insert into user_role_history(user_id,changed_by,previous_role,new_role) values(?,?,?,?)",
                id, admin.getId(), previous.name(), next.name());
        return UserProfile.from(target);
    }
}
