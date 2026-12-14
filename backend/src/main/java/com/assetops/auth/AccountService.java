package com.assetops.auth;

import com.assetops.user.*;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class AccountService {
    private final UserRepository users;
    private final PasswordEncoder encoder;

    AccountService(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    UserProfile register(RegisterRequest request) {
        var account = new User(request.name().strip(), request.email().strip().toLowerCase(Locale.ROOT),
                encoder.encode(request.password()), Role.EMPLOYEE);
        return UserProfile.from(users.save(account));
    }

    UserProfile profile(String email) {
        return UserProfile.from(account(email));
    }

    @Transactional
    public UserProfile rename(String email, String name) {
        var user = account(email);
        user.rename(name);
        return UserProfile.from(user);
    }

    private User account(String email) {
        return users.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
}
