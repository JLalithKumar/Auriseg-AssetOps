package com.assetops;

import com.assetops.user.*;
import com.jayway.jsonpath.JsonPath;
import java.net.*;
import java.net.http.*;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class SessionHttpTests {
    @LocalServerPort int port;

    @Test
    void rotatesBrowserCookie(@Autowired UserRepository users, @Autowired PasswordEncoder encoder) throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        String password = UUID.randomUUID().toString();
        var account = users.save(new User("HTTP test", email, encoder.encode(password), Role.EMPLOYEE));
        var cookies = new CookieManager();
        var base = URI.create("http://127.0.0.1:" + port + "/api/v1/auth/");
        try (var client = HttpClient.newBuilder().cookieHandler(cookies).build()) {
            var handler = HttpResponse.BodyHandlers.ofString();
            var csrf = client.send(HttpRequest.newBuilder(base.resolve("csrf")).build(), handler);
            String cookie = csrf.headers().firstValue("Set-Cookie").orElseThrow();
            assertThat(cookie).contains("ASSETOPS_SESSION=", "HttpOnly", "SameSite=Lax");
            String token = JsonPath.read(csrf.body(), "$.data.token");
            String before = cookies.getCookieStore().getCookies().getFirst().getValue();
            var login = HttpRequest.newBuilder(base.resolve("login"))
                    .header("X-CSRF-TOKEN", token)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString("email=" + email + "&password=" + password)).build();
            assertThat(client.send(login, handler).statusCode()).isEqualTo(204);
            assertThat(cookies.getCookieStore().getCookies().getFirst().getValue()).isNotEqualTo(before);
            var me = HttpRequest.newBuilder(base.resolve("me")).build();
            var profile = client.send(me, handler);
            assertThat(profile.statusCode()).isEqualTo(200);
            assertThat(profile.body()).doesNotContain("passwordHash", password);
            assertThat(profile.headers().firstValue("Cache-Control").orElseThrow()).contains("no-store");

            var logout = HttpRequest.newBuilder(base.resolve("logout")).POST(HttpRequest.BodyPublishers.noBody());
            assertThat(client.send(logout.build(), handler).statusCode()).isEqualTo(403);
            assertThat(client.send(me, handler).statusCode()).isEqualTo(200);
            var renewed = client.send(HttpRequest.newBuilder(base.resolve("csrf")).build(), handler);
            String current = JsonPath.read(renewed.body(), "$.data.token");
            assertThat(client.send(logout.header("X-CSRF-TOKEN", current).build(), handler).statusCode()).isEqualTo(204);
            assertThat(client.send(me, handler).statusCode()).isEqualTo(401);
        } finally {
            users.deleteById(account.getId());
        }
    }
}
