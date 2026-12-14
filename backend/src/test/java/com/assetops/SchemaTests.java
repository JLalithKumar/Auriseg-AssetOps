package com.assetops;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest
@Transactional
class SchemaTests {
    @Autowired JdbcTemplate db;
    private final String key = UUID.randomUUID().toString();
    private long employee, admin, tech, ticket, asset;

    private long user(String role) {
        return db.queryForObject("insert into users(name,email,password_hash,role) values (?,?,?,?) returning id",
                Long.class, role, role + UUID.randomUUID() + "@example.test", "disabled-test-hash", role);
    }

    @BeforeEach
    void fixture() {
        employee = user("EMPLOYEE");
        admin = user("ADMIN");
        tech = user("TECHNICIAN");
        long category = db.queryForObject("insert into categories(name) values (?) returning id", Long.class, key);
        asset = db.queryForObject("insert into assets(category_id,name,serial_number,location) values (?,'Laptop',?,'Lab') returning id",
                Long.class, category, key);
        ticket = db.queryForObject("insert into tickets(user_id,asset_id,title,description) values (?,?,'Display','Blank screen') returning id",
                Long.class, employee, asset);
    }

    private void assign(long technician) {
        db.update("insert into assignments(ticket_id,technician_id,assigned_by) values (?,?,?)", ticket, technician, admin);
    }

    @Test
    void preventsDuplicateAssignment() {
        assign(tech);
        long other = user("TECHNICIAN");
        assertThatThrownBy(() -> assign(other)).isInstanceOf(DuplicateKeyException.class)
                .hasMessageContaining("assignments_one_active");
    }

    @Test
    void keepsPreviousAssignment() {
        assign(tech);
        db.update("update assignments set ended_at=now() where ticket_id=?", ticket);
        assign(user("TECHNICIAN"));
        assertThat(db.queryForObject("select count(*) from assignments where ticket_id=?", Integer.class, ticket)).isEqualTo(2);
    }

    @Test
    void protectsReferencedAsset() {
        assertThatThrownBy(() -> db.update("delete from assets where id=?", asset))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void rejectsDuplicateEmailIgnoringCase() {
        assertThatThrownBy(() -> db.update("""
                insert into users(name,email,password_hash)
                select name, lower(email), password_hash from users where id=?
                """, employee))
                .isInstanceOf(DuplicateKeyException.class);
    }

    private void record(String from, String to, long actor, String note) {
        db.update("insert into ticket_history(ticket_id,changed_by,old_status,new_status,notes) values (?,?,?,?,?)",
                ticket, actor, from, to, note);
    }

    @Test
    void rejectsSkippedStageInHistory() {
        assertThatThrownBy(() -> record("OPEN", "CLOSED", admin, null))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void supportsAllStagesAndNotes() {
        record(null, "OPEN", employee, null);
        assign(tech);
        record("OPEN", "ASSIGNED", admin, null);
        record("ASSIGNED", "IN_PROGRESS", tech, null);
        record("IN_PROGRESS", "IN_PROGRESS", tech, "Testing display");
        record("IN_PROGRESS", "RESOLVED", tech, null);
        record("RESOLVED", "CLOSED", admin, null);
        assertThat(db.queryForList("select new_status from ticket_history where ticket_id=? order by created_at,id",
                String.class, ticket)).containsExactly("OPEN","ASSIGNED","IN_PROGRESS","IN_PROGRESS","RESOLVED","CLOSED");
    }
}
