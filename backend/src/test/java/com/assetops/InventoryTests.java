package com.assetops;

import com.assetops.user.*;
import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class InventoryTests {
    private static final String ASSETS = "/api/v1/assets";
    private static final String CATEGORIES = "/api/v1/categories";
    private final String key = UUID.randomUUID().toString();
    private final String categoryBody = "{\"name\":\"" + key + "\"}";
    @Autowired UserRepository users;
    @Autowired jakarta.persistence.EntityManager entities;
    @Autowired PasswordEncoder encoder;
    private MockMvc mvc;
    private MockHttpSession session;
    private String token;

    @BeforeEach
    void setup(@Autowired WebApplicationContext context, @Autowired FilterChainProxy security) {
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
    }

    private String csrf() throws Exception {
        var response = mvc.perform(get("/api/v1/auth/csrf").session(session)).andReturn().getResponse();
        return JsonPath.read(response.getContentAsString(), "$.data.token");
    }

    private void login(Role role) throws Exception {
        session = new MockHttpSession();
        var email = role + key + "@example.test";
        users.save(new User("Fixture", email, encoder.encode(key), role));
        mvc.perform(post("/api/v1/auth/login").session(session).header("X-CSRF-TOKEN", csrf())
                .param("email", email).param("password", key)).andExpect(status().isNoContent());
        token = csrf();
    }

    private ResultActions send(MockHttpServletRequestBuilder request) throws Exception {
        // Separate HTTP requests normally have independent persistence contexts.
        entities.flush();
        entities.clear();
        return mvc.perform(request.session(session).header("X-CSRF-TOKEN", token).contentType("application/json"));
    }

    private long create(String path, String json) throws Exception {
        var response = send(post(path).content(json)).andExpect(status().isCreated()).andReturn().getResponse();
        Number id = JsonPath.read(response.getContentAsString(), "$.data.id");
        return id.longValue();
    }

    private String asset(long category, String serial) {
        return """
                {"name":"Notebook","serialNumber":"%s","location":"Lab","status":"ACTIVE","categoryId":%d}
                """.formatted(serial, category);
    }

    @Test
    void adminManagesInventory() throws Exception {
        login(Role.ADMIN);
        long category = create(CATEGORIES, categoryBody);
        long id = create(ASSETS, asset(category, key));
        send(put(CATEGORIES + "/" + category).content(categoryBody.replace(key, "New" + key)))
                .andExpect(status().isOk());
        send(get(CATEGORIES).param("q", key)).andExpect(jsonPath("$.data.totalElements").value(1));
        send(get(CATEGORIES + "/" + category)).andExpect(jsonPath("$.data.name").value("New" + key));
        send(put(ASSETS + "/" + id).content(asset(category, key).replace("ACTIVE", "MAINTENANCE")))
                .andExpect(jsonPath("$.data.status").value("MAINTENANCE"));
        send(get(ASSETS + "/" + id)).andExpect(jsonPath("$.data.categoryName").value("New" + key));
        send(delete(ASSETS + "/" + id)).andExpect(status().isNoContent());
        send(get(ASSETS + "/" + id)).andExpect(status().isNotFound());
        send(delete(CATEGORIES + "/" + category)).andExpect(status().isNoContent());
    }

    @Test
    void employeeSearchesButCannotWrite() throws Exception {
        login(Role.ADMIN);
        long category = create(CATEGORIES, categoryBody);
        long first = create(ASSETS, asset(category, key));
        long second = create(ASSETS, asset(category, key + "-B"));
        login(Role.EMPLOYEE);
        send(get(ASSETS).param("categoryId", "" + category).param("status", "ACTIVE")
                .param("q", key.toUpperCase()).param("page", "1").param("size", "1"))
                .andExpect(jsonPath("$.data.totalPages").value(2))
                .andExpect(jsonPath("$.data.items[0].id").value((int) second));
        send(get(ASSETS).param("categoryId", "" + category).param("status", "RETIRED"))
                .andExpect(jsonPath("$.data.totalElements").value(0));
        send(get(ASSETS + "/" + first)).andExpect(status().isOk());
        send(get(CATEGORIES)).andExpect(status().isOk());
        send(post(CATEGORIES).content(categoryBody)).andExpect(status().isForbidden());
        send(delete(ASSETS + "/" + first)).andExpect(status().isForbidden());
    }

    @Test
    void validatesInputAndAccess() throws Exception {
        mvc.perform(get(ASSETS)).andExpect(status().isUnauthorized());
        login(Role.TECHNICIAN);
        send(get(ASSETS)).andExpect(status().isForbidden());
        login(Role.ADMIN);
        send(get(ASSETS).param("size", "101")).andExpect(status().isBadRequest());
        send(post(ASSETS).content("{}")).andExpect(status().isBadRequest());
        send(post(ASSETS).content(asset(Long.MAX_VALUE, key))).andExpect(status().isNotFound());
    }

    @Test
    void duplicateSerialConflicts() throws Exception {
        login(Role.ADMIN);
        long category = create(CATEGORIES, categoryBody);
        create(ASSETS, asset(category, "a" + key));
        send(post(ASSETS).content(asset(category, "A" + key))).andExpect(status().isConflict());
    }

    @Test
    void referencedCategoryConflicts() throws Exception {
        login(Role.ADMIN);
        long category = create(CATEGORIES, categoryBody);
        create(ASSETS, asset(category, key));
        send(delete(CATEGORIES + "/" + category)).andExpect(status().isConflict());
    }
}
