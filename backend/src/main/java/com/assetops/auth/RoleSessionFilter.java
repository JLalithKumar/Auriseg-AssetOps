package com.assetops.auth;

import com.assetops.user.UserRepository;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

// Never grant new privileges to an existing session or retain obsolete privileges.
final class RoleSessionFilter extends OncePerRequestFilter {
    private final UserRepository users;

    RoleSessionFilter(UserRepository users) { this.users = users; }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof UsernamePasswordAuthenticationToken && auth.isAuthenticated()) {
            var role = users.currentRole(auth.getName());
            if (role == null || auth.getAuthorities().stream().noneMatch(a -> a.getAuthority().equals("ROLE_" + role))) {
                SecurityContextHolder.clearContext();
                var session = request.getSession(false);
                if (session != null) session.invalidate();
                response.setStatus(401);
                response.setContentType("application/problem+json");
                response.getWriter().write("{\"status\":401,\"title\":\"Sign in again after role change\"}");
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
