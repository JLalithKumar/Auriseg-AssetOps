package com.assetops.dashboard;

import com.assetops.common.ApiResponse;
import com.assetops.user.*;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {
    private final JdbcTemplate db;
    private final UserRepository users;

    public DashboardController(JdbcTemplate db, UserRepository users) {
        this.db = db;
        this.users = users;
    }

    record Counts(String status, long count) {}
    record Daily(LocalDate day, long count) {}
    record RepeatAsset(long id, String name, String serial, long requests) {}
    record Summary(List<Counts> tickets, List<Counts> assets, List<Daily> daily, List<RepeatAsset> recurring) {}

    @GetMapping("/stats")
    @Transactional(readOnly = true)
    public ApiResponse<Summary> stats(Principal principal) {
        var actor = users.findByEmailIgnoreCase(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        String scope = switch (actor.getRole()) {
            case ADMIN -> "true";
            case EMPLOYEE -> "t.user_id = ?";
            case TECHNICIAN -> """
                    exists (select 1 from assignments a where a.ticket_id = t.id
                            and a.technician_id = ? and a.ended_at is null)
                    """;
        };
        Object[] args = actor.getRole() == Role.ADMIN ? new Object[0] : new Object[]{actor.getId()};
        var tickets = db.query("select status, count(*) from tickets t where " + scope + " group by status",
                (rs, i) -> new Counts(rs.getString(1), rs.getLong(2)), args);
        var daily = db.query("""
                with days as (select current_date - generate_series(0, 6) as day)
                select d.day, count(t.id) from days d left join tickets t
                on t.created_at >= d.day and t.created_at < d.day + 1 and (%s)
                group by d.day order by d.day
                """.formatted(scope), (rs, i) -> new Daily(rs.getObject(1, LocalDate.class), rs.getLong(2)), args);
        List<Counts> assets = actor.getRole() == Role.TECHNICIAN ? List.of() :
                db.query("select status, count(*) from assets group by status",
                        (rs, i) -> new Counts(rs.getString(1), rs.getLong(2)));
        List<RepeatAsset> recurring = actor.getRole() != Role.ADMIN ? List.of() :
                db.query("""
                        select a.id, a.name, a.serial_number, count(*) as requests
                        from assets a join tickets t on t.asset_id = a.id
                        group by a.id having count(*) > 1 order by requests desc, a.id limit 4
                        """, (rs, i) -> new RepeatAsset(rs.getLong(1), rs.getString(2),
                                rs.getString(3), rs.getLong(4)));
        return new ApiResponse<>(new Summary(tickets, assets, daily, recurring));
    }
}
