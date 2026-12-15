package com.assetops;

import com.assetops.asset.*;
import com.assetops.category.*;
import com.assetops.user.*;
import com.jayway.jsonpath.JsonPath;
import jakarta.persistence.EntityManager;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class TicketWorkflowTests {
    @Autowired UserRepository users;
    @Autowired AssetRepository assets;
    @Autowired CategoryRepository categories;
    @Autowired PasswordEncoder encoder;
    @Autowired EntityManager em;
    @Autowired JdbcTemplate sql;
    private MockMvc mvc;
    private final String key = UUID.randomUUID().toString();
    private static final String BASE = "/api/v1/tickets";

    record Client(Long id, MockHttpSession session, String token) {}

    private String csrf(MockHttpSession session) throws Exception {
        return JsonPath.read(mvc.perform(get("/api/v1/auth/csrf").session(session))
                .andReturn().getResponse().getContentAsString(), "$.data.token");
    }

    private Client login(Role role, String hash) throws Exception {
        var session = new MockHttpSession();
        var email = UUID.randomUUID() + "@example.test";
        var user = users.save(new User(key, email, hash, role));
        mvc.perform(post("/api/v1/auth/login").session(session).header("X-CSRF-TOKEN", csrf(session))
                .param("email", email).param("password", key)).andExpect(status().isNoContent());
        return new Client(user.getId(), session, csrf(session));
    }

    private ResultActions send(Client client, MockHttpServletRequestBuilder request) throws Exception {
        em.flush();
        em.clear();
        return mvc.perform(request.session(client.session()).header("X-CSRF-TOKEN", client.token())
                .contentType("application/json"));
    }

    private MockHttpServletRequestBuilder assign(String path, Client target, int version) {
        return post(path + "/assign").content("""
                {"technicianId":%d,"version":%d}
                """.formatted(target.id(), version));
    }

    private MockHttpServletRequestBuilder change(String path, String state, int version) {
        return patch(path + "/status").content("""
                {"status":"%s","version":%d,"notes":"Test action"}
                """.formatted(state, version));
    }

    @Test
    void enforcesWorkflowAcrossIndependentSessions(@Autowired WebApplicationContext context,
                                                    @Autowired FilterChainProxy security) throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        var hash = encoder.encode(key);
        var owner = login(Role.EMPLOYEE, hash);
        var other = login(Role.EMPLOYEE, hash);
        var admin = login(Role.ADMIN, hash);
        var first = login(Role.TECHNICIAN, hash);
        var second = login(Role.TECHNICIAN, hash);
        var category = categories.save(new Category(key, null));
        var asset = assets.save(new Asset(category, "Notebook", key, AssetStatus.ACTIVE, "Lab"));
        String body = """
                {"assetId":%d,"title":"Display","description":"Flickers","priority":"HIGH"}
                """.formatted(asset.getId());
        send(admin, post(BASE).content(body)).andExpect(status().isForbidden());
        var opened = send(owner, post(BASE).content(body)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.ticket.version").value(0)).andReturn().getResponse();
        Number id = JsonPath.read(opened.getContentAsString(), "$.data.ticket.id");
        String path = BASE + "/" + id;
        send(other, get(path)).andExpect(status().isForbidden());
        send(other, get(BASE)).andExpect(jsonPath("$.data.totalElements").value(0));
        send(owner, get(BASE)).andExpect(jsonPath("$.data.totalElements").value(1));
        send(admin, get("/api/v1/users/technicians").param("q", key))
                .andExpect(jsonPath("$.data.totalElements").value(2));
        send(owner, get("/api/v1/users/technicians")).andExpect(status().isForbidden());
        send(owner, assign(path, first, 0)).andExpect(status().isForbidden());
        send(admin, assign(path, owner, 0)).andExpect(status().isBadRequest());
        send(admin, assign(path, first, 0)).andExpect(jsonPath("$.data.ticket.version").value(1));
        send(admin, patch("/api/v1/admin/users/" + first.id() + "/role").content("{\"role\":\"EMPLOYEE\"}"))
                .andExpect(status().isConflict());
        send(admin, assign(path, second, 0)).andExpect(status().isConflict());
        send(first, change(path, "RESOLVED", 1)).andExpect(status().isConflict());
        send(first, change(path, "IN_PROGRESS", 1)).andExpect(status().isOk());
        send(admin, assign(path, second, 2)).andExpect(jsonPath("$.data.ticket.version").value(3));
        String dashboard = "/api/v1/dashboard/stats";
        send(other, get(dashboard)).andExpect(jsonPath("$.data.tickets").isEmpty());
        send(owner, get(dashboard)).andExpect(jsonPath("$.data.tickets[0].count").value(1))
                .andExpect(jsonPath("$.data.daily.length()").value(7))
                .andExpect(jsonPath("$.data.recurring").isEmpty());
        send(first, get(dashboard)).andExpect(jsonPath("$.data.tickets").isEmpty());
        send(second, get(dashboard)).andExpect(jsonPath("$.data.tickets[0].status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.data.assets").isEmpty());
        send(first, get(path)).andExpect(status().isForbidden());
        send(first, change(path, "RESOLVED", 3)).andExpect(status().isForbidden());
        send(first, get(BASE)).andExpect(jsonPath("$.data.totalElements").value(0));
        send(second, get(BASE).param("status","IN_PROGRESS").param("priority","HIGH").param("q",key))
                .andExpect(jsonPath("$.data.totalElements").value(1));
        send(second, post(path + "/notes").content("""
                {"version":3,"notes":"Testing cable"}
                """)).andExpect(jsonPath("$.data.ticket.version").value(4));
        send(second, change(path, "RESOLVED", 3)).andExpect(status().isConflict());
        send(second, change(path, "RESOLVED", 4)).andExpect(status().isOk());
        send(second, change(path, "CLOSED", 5)).andExpect(status().isForbidden());
        send(admin, change(path, "CLOSED", 5)).andExpect(status().isOk());
        send(admin, assign(path, first, 6)).andExpect(status().isConflict());
        send(owner, get(path)).andExpect(jsonPath("$.data.ticket.status").value("CLOSED"))
                .andExpect(jsonPath("$.data.history[4].notes").value("Testing cable"));
        assertThat(sql.queryForList("select new_status from ticket_history where ticket_id=? order by id",
                String.class, id)).containsExactly("OPEN","ASSIGNED","IN_PROGRESS","IN_PROGRESS",
                "IN_PROGRESS","RESOLVED","CLOSED");
        assertThat(sql.queryForObject("select count(*) from assignments where ticket_id=? and ended_at is not null",
                Integer.class, id)).isEqualTo(2);
    }
}
