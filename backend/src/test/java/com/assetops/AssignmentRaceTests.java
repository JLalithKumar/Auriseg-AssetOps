package com.assetops;

import com.assetops.asset.*;
import com.assetops.category.*;
import com.assetops.ticket.*;
import com.assetops.user.*;
import java.util.UUID;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class AssignmentRaceTests {
    @Autowired TicketService service;
    @Autowired UserRepository users;
    @Autowired CategoryRepository categories;
    @Autowired AssetRepository assets;
    @Autowired JdbcTemplate sql;
    private final String key = UUID.randomUUID().toString();

    private User account(String name, Role role) {
        return users.save(new User(key, name + key + "@example.test", "disabled", role));
    }

    private int attempt(CyclicBarrier start, String email, long id, long tech) throws Exception {
        start.await(10, TimeUnit.SECONDS);
        try {
            service.assign(email, id, 0, tech);
            return 200;
        } catch (ResponseStatusException ex) {
            return ex.getStatusCode().value();
        }
    }

    @Test
    void onlyOneAdminCanClaimTheSameVersion() throws Exception {
        Long ticketId = null;
        try (var pool = Executors.newFixedThreadPool(2)) {
            var owner = account("owner", Role.EMPLOYEE);
            var admin1 = account("one", Role.ADMIN);
            var admin2 = account("two", Role.ADMIN);
            var tech1 = account("first", Role.TECHNICIAN);
            var tech2 = account("second", Role.TECHNICIAN);
            var category = categories.save(new Category(key, null));
            var asset = assets.save(new Asset(category, key, key, AssetStatus.ACTIVE, "Test"));
            long id = service.create(owner.getEmail(), new CreateTicketRequest(
                    asset.getId(), "Test", "Concurrent assignment", Priority.MEDIUM)).ticket().id();
            ticketId = id;
            var start = new CyclicBarrier(2);
            var first = pool.submit(() -> attempt(start, admin1.getEmail(), id, tech1.getId()));
            var second = pool.submit(() -> attempt(start, admin2.getEmail(), id, tech2.getId()));
            assertThat(java.util.List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
            assertThat(service.details(owner.getEmail(), id).history()).hasSize(2);
            assertThat(sql.queryForObject("select count(*) from assignments where ticket_id=?", Integer.class, id))
                    .isEqualTo(1);
        } finally {
            if (ticketId != null) {
                sql.update("delete from ticket_history where ticket_id=?", ticketId);
                sql.update("delete from assignments where ticket_id=?", ticketId);
                sql.update("delete from tickets where id=?", ticketId);
            }
            sql.update("delete from assets where serial_number=?", key);
            sql.update("delete from categories where name=?", key);
            sql.update("delete from users where name=? and email like ?", key, "%" + key + "@example.test");
        }
    }
}
