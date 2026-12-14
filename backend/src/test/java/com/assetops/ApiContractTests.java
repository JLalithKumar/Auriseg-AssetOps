package com.assetops;

import com.assetops.common.*;
import com.assetops.ticket.CreateTicketRequest;
import jakarta.validation.Valid;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.*;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ApiContractTests {
    @RestController
    static class TestEndpoint {
        @PostMapping("/probe")
        ApiResponse<String> probe(@Valid @RequestBody CreateTicketRequest input) {
            if (input.assetId() == 2) throw new DataIntegrityViolationException("private SQL");
            return new ApiResponse<>(input.title());
        }
    }

    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new TestEndpoint())
            .setControllerAdvice(new ApiExceptionHandler()).build();

    @Test
    void invalidFields() throws Exception {
        mvc.perform(post("/probe").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.assetId").exists())
                .andExpect(jsonPath("$.errors.title").exists());
    }

    @Test
    void malformedJson() throws Exception {
        mvc.perform(post("/probe").contentType("application/json").content("{"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void successAndConflict() throws Exception {
        String body = """
                {"assetId":%d,"title":"Screen","description":"Blank","priority":"LOW"}
                """;
        mvc.perform(post("/probe").contentType("application/json").content(body.formatted(1)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data").value("Screen"));
        mvc.perform(post("/probe").contentType("application/json").content(body.formatted(2)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.status").value(409))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("private SQL"))));
    }
}
