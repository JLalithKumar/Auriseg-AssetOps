package com.assetops.auth;

import com.assetops.user.UserRepository;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    UserDetailsService accounts(UserRepository users) {
        return email -> users.findByEmailIgnoreCase(email.strip())
                .map(account -> User.withUsername(account.getEmail())
                        .password(account.getPasswordHash())
                        .roles(account.getRole().name()).build())
                .orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http, UserRepository users) throws Exception {
        return http
                .addFilterBefore(new RoleSessionFilter(users), org.springframework.security.web.access.intercept.AuthorizationFilter.class)
                .requestCache(cache -> cache.disable())
                .authorizeHttpRequests(routes -> routes
                        .requestMatchers(HttpMethod.GET, "/actuator/health", "/api/v1/auth/csrf").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login").permitAll()
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/v1/technician/**").hasRole("TECHNICIAN")
                        .requestMatchers("/api/v1/employee/**").hasRole("EMPLOYEE")
                        .requestMatchers(HttpMethod.GET, "/api/v1/assets/**", "/api/v1/categories/**")
                            .hasAnyRole("ADMIN", "EMPLOYEE")
                        .requestMatchers("/api/v1/assets/**", "/api/v1/categories/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((req, res, ex) -> problem(res, 401, "Login required"))
                        .accessDeniedHandler((req, res, ex) -> problem(res, 403, "Access denied")))
                .formLogin(login -> login.loginProcessingUrl("/api/v1/auth/login")
                        .usernameParameter("email")
                        .successHandler((req, res, auth) -> res.setStatus(204))
                        .failureHandler((req, res, ex) -> problem(res, 401, "Invalid credentials")))
                .logout(logout -> logout.logoutUrl("/api/v1/auth/logout")
                        .logoutSuccessHandler((req, res, auth) -> res.setStatus(204)))
                .build();
    }

    private static void problem(HttpServletResponse response, int status, String title) throws IOException {
        response.setStatus(status);
        response.setContentType("application/problem+json");
        response.getWriter().printf("{\"status\":%d,\"title\":\"%s\"}", status, title);
    }
}
