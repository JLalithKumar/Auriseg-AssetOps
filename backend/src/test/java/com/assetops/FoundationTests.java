package com.assetops;

import com.assetops.asset.*;
import com.assetops.assignment.*;
import com.assetops.category.*;
import com.assetops.history.*;
import com.assetops.ticket.*;
import com.assetops.user.*;
import jakarta.persistence.EntityManager;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Transactional
class FoundationTests {
    @Autowired UserRepository users;
    @Autowired CategoryRepository categories;
    @Autowired AssetRepository assets;
    @Autowired TicketRepository tickets;
    @Autowired TicketHistoryRepository history;
    @Autowired AssignmentRepository assignments;
    @Autowired EntityManager em;

    private User create(Role role) {
        return users.save(new User("Test", UUID.randomUUID() + "@example.test", "disabled", role));
    }

    @Test
    void reloadsAllRelationshipsFromPostgres() {
        var employee = create(Role.EMPLOYEE);
        var admin = create(Role.ADMIN);
        var technician = create(Role.TECHNICIAN);
        var key = UUID.randomUUID().toString();
        var category = categories.save(new Category(key, null));
        var asset = assets.save(new Asset(category, "Laptop", key, AssetStatus.ACTIVE, "Office"));
        var ticket = tickets.save(new Ticket(employee, asset, "Screen", "Blank display", Priority.HIGH));
        history.save(new TicketHistory(ticket, employee, null, TicketStatus.OPEN, null));
        assignments.save(new Assignment(ticket, technician, admin));
        em.flush();
        em.clear();

        assertThat(users.findByEmailIgnoreCase(employee.getEmail().toUpperCase(java.util.Locale.ROOT))).isPresent();
        assertThat(categories.existsByNameIgnoreCase(key)).isTrue();
        assertThat(assets.existsBySerialNumberIgnoreCase(key)).isTrue();
        var page = tickets.findByReporterId(employee.getId(), PageRequest.of(0, 10));
        assertThat(page.getTotalElements()).isEqualTo(1);
        var loaded = page.getContent().getFirst();
        assertThat(loaded.getAsset().getCategory().getName()).isEqualTo(key);
        assertThat(TicketSummary.from(loaded).status()).isEqualTo(TicketStatus.OPEN);
        var active = assignments.findByTicketIdAndEndedAtIsNull(ticket.getId()).orElseThrow();
        assertThat(active.getTechnician().getId()).isEqualTo(technician.getId());
        assertThat(active.getAssignedBy().getId()).isEqualTo(admin.getId());
        assertThat(history.findByTicketIdOrderByCreatedAtAscIdAsc(ticket.getId()))
                .singleElement().satisfies(event -> assertThat(event.getChangedBy().getId()).isEqualTo(employee.getId()));
    }
}
