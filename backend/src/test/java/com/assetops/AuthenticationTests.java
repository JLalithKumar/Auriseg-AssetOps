package com.assetops;

import com.assetops.user.*;
import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.WebApplicationContext;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
@Import(AuthenticationTests.Probe.class)
class AuthenticationTests {
    @RestController
    static class Probe {
        @GetMapping({"/api/v1/employee/check", "/api/v1/admin/check", "/api/v1/technician/check"})
        String check() { return "ok"; }
    }

    @Autowired UserRepository users;
    @Autowired PasswordEncoder encoder;
    MockMvc mvc;
    MockHttpSession session;
    String token;
    final String email = UUID.randomUUID() + "@example.test";
    final String password = UUID.randomUUID().toString();
    static final String AUTH = "/api/v1/auth/";

    @BeforeEach
    void setup(@Autowired WebApplicationContext context, @Autowired FilterChainProxy security) throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        session = new MockHttpSession();
        refresh();
    }

    void refresh() throws Exception {
        var response = mvc.perform(get(AUTH + "csrf").session(session))
                .andExpect(status().isOk()).andReturn().getResponse();
        token = JsonPath.read(response.getContentAsString(), "$.data.token");
    }

    void login() throws Exception {
        mvc.perform(post(AUTH + "login").session(session)
                .with(request -> {
                    request.setRequestedSessionId(session.getId());
                    request.setRequestedSessionIdValid(true);
                    return request;
                }).header("X-CSRF-TOKEN", token)
                .param("email", email).param("password", password)).andExpect(status().isNoContent());
        refresh();
    }

    @Test
    void employeeLifecycle() throws Exception {
        String body = """
                {"name":"Test","email":"%s","password":"%s","role":"ADMIN"}
                """.formatted(email, password);
        mvc.perform(post(AUTH + "register").session(session).header("X-CSRF-TOKEN", token)
                .contentType("application/json").content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.role").value("EMPLOYEE"))
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist());
        assertThat(encoder.matches(password, users.findByEmailIgnoreCase(email).orElseThrow().getPasswordHash())).isTrue();
        String before = session.getId();
        login();
        assertThat(session.getId()).isNotEqualTo(before);
        mvc.perform(get("/api/v1/employee/check").session(session)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/admin/check").session(session)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/technician/check").session(session)).andExpect(status().isForbidden());
        mvc.perform(patch("/api/v1/users/profile").session(session).header("X-CSRF-TOKEN", token)
                .contentType("application/json").content("{\"name\":\"Updated\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.role").value("EMPLOYEE"));
        mvc.perform(get(AUTH + "me").session(session)).andExpect(jsonPath("$.data.name").value("Updated"));
        mvc.perform(post(AUTH + "logout").session(session).header("X-CSRF-TOKEN", token))
                .andExpect(status().isNoContent());
        assertThat(session.isInvalid()).isTrue();
    }

    @Test
    void rejectsInvalidRequests() throws Exception {
        mvc.perform(get(AUTH + "me")).andExpect(status().isUnauthorized());
        mvc.perform(post(AUTH + "register").session(session)).andExpect(status().isForbidden());
        mvc.perform(post(AUTH + "register").session(session).header("X-CSRF-TOKEN", token)
                .contentType("application/json").content("{}")).andExpect(status().isBadRequest());
        mvc.perform(post(AUTH + "login").session(session)
                .with(request -> {
                    request.setRequestedSessionId(session.getId());
                    request.setRequestedSessionIdValid(true);
                    return request;
                }).header("X-CSRF-TOKEN", token)
                .param("email", email).param("password", password)).andExpect(status().isUnauthorized());
    }

    @Test
    void roleAdministration(@Autowired org.springframework.jdbc.core.JdbcTemplate db) throws Exception {
        var admin = users.save(new User("Admin", email, encoder.encode(password), Role.ADMIN));
        var other = users.save(new User("Owner", "other-"+email, "unused", Role.ADMIN));
        var employee = users.save(new User("Candidate", "new-"+email, "unused", Role.EMPLOYEE));
        login();
        String path = "/api/v1/admin/users";
        mvc.perform(get(path).session(session).param("q", "NEW-"+email).param("role", "EMPLOYEE"))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.items[0].passwordHash").doesNotExist());
        mvc.perform(patch(path + "/" + employee.getId() + "/role").session(session))
                .andExpect(status().isForbidden());
        roleChange(employee, "ADMIN").andExpect(status().isForbidden());
        roleChange(admin, "EMPLOYEE").andExpect(status().isForbidden());
        roleChange(other, "TECHNICIAN").andExpect(status().isForbidden());
        roleChange(employee, "TECHNICIAN").andExpect(jsonPath("$.data.role").value("TECHNICIAN"));
        roleChange(employee, "TECHNICIAN").andExpect(status().isConflict());
        roleChange(employee, "EMPLOYEE").andExpect(jsonPath("$.data.role").value("EMPLOYEE"));
        assertThat(db.queryForObject("select count(*) from user_role_history where changed_by=? and user_id=?",
                Integer.class, admin.getId(), employee.getId())).isEqualTo(2);
    }

    private org.springframework.test.web.servlet.ResultActions roleChange(User target, String role) throws Exception {
        return mvc.perform(patch("/api/v1/admin/users/" + target.getId() + "/role").session(session)
                .header("X-CSRF-TOKEN", token).contentType("application/json")
                .content("{\"role\":\"" + role + "\"}"));
    }

    @Test
    void rejectsNonAdminAndExpiresStaleSession(@Autowired org.springframework.jdbc.core.JdbcTemplate db) throws Exception {
        var user = users.save(new User("New", email, encoder.encode(password), Role.EMPLOYEE));
        login();
        mvc.perform(get("/api/v1/admin/users").session(session)).andExpect(status().isForbidden());
        roleChange(user, "TECHNICIAN").andExpect(status().isForbidden());
        db.update("update users set role='TECHNICIAN' where id=?", user.getId());
        mvc.perform(get(AUTH + "me").session(session)).andExpect(status().isUnauthorized());
        assertThat(session.isInvalid()).isTrue();
    }

    @Test
    void technicianAccess() throws Exception {
        users.save(new User("Tech", email, encoder.encode(password), Role.TECHNICIAN));
        login();
        mvc.perform(get("/api/v1/technician/check").session(session)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/admin/check").session(session)).andExpect(status().isForbidden());
    }

    @Test
    void adminAccess() throws Exception {
        users.save(new User("Admin", email, encoder.encode(password), Role.ADMIN));
        login();
        mvc.perform(get("/api/v1/admin/check").session(session)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/employee/check").session(session)).andExpect(status().isForbidden());
    }
}
