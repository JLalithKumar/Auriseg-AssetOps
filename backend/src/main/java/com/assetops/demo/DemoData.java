package com.assetops.demo;

import com.assetops.asset.*;
import com.assetops.category.*;
import com.assetops.ticket.*;
import com.assetops.user.*;
import java.util.ArrayList;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("demo")
public class DemoData implements ApplicationRunner {
    private final UserRepository users;
    private final AssetRepository assets;
    private final CategoryRepository categories;
    private final TicketService service;
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final String password;

    public DemoData(UserRepository users, AssetRepository assets, CategoryRepository categories,
                    TicketService service, JdbcTemplate db, PasswordEncoder encoder,
                    @Value("${ASSETOPS_DEMO_PASSWORD}") String password) {
        this.users = users;
        this.assets = assets;
        this.categories = categories;
        this.service = service;
        this.db = db;
        this.encoder = encoder;
        this.password = password;
    }

    private User create(String name, String alias, Role role) {
        return users.save(new User(name, alias + "@assetops.test", encoder.encode(password), role));
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.findByEmailIgnoreCase("admin@assetops.test").isPresent()) return;
        if (password.length() < 16) throw new IllegalArgumentException("Use a longer demo password");
        var admin = create("Ananya Rao", "admin", Role.ADMIN);
        var lead = create("Karthik Raj", "tech", Role.TECHNICIAN);
        var other = create("Meera Shah", "tech2", Role.TECHNICIAN);
        var employee = create("Priya Raman", "employee", Role.EMPLOYEE);
        var colleague = create("Arjun Kumar", "employee2", Role.EMPLOYEE);
        String[] types = {"Laptop", "Desktop", "Network device", "Server", "Monitor"};
        String[] models = {"ThinkPad T14", "OptiPlex 7010", "Catalyst 9200", "PowerEdge R450", "UltraSharp U2723QE"};
        String[] locations = {"Design studio", "Finance · Floor 2", "Network room", "Server room", "Engineering · Floor 3"};
        var inventory = new ArrayList<Asset>();
        for (int i = 0; i < types.length; i++) {
            var category = categories.findByNameIgnoreCase(types[i])
                    .orElse(null);
            if (category == null) category = categories.save(new Category(types[i], null));
            for (int j = 0; j < 4; j++) {
                var status = j == 3 && i < 3 ? AssetStatus.MAINTENANCE : AssetStatus.ACTIVE;
                inventory.add(assets.save(new Asset(category, models[i], "AO-" + (1001 + inventory.size()),
                        status, locations[i])));
            }
        }
        String[] titles = {"Battery drains quickly", "Screen flickers on startup", "USB port intermittent",
                "Cooling fan rattles", "Slow boot after shutdown", "Ethernet link drops", "Power light blinking",
                "Fan speed warning", "Storage bay alert", "Display loses signal", "Colour banding on screen",
                "Keyboard input delayed", "Dock disconnects", "Port activity light off", "Speaker crackles",
                "Drive warning on startup", "Display backlight dim", "Wi-Fi disconnects after sleep"};
        int[] devices = {0,0,4,0,5,8,9,12,13,16,16,2,0,8,4,12,17,1};
        int[] stages = {4,4,4,3,2,4,3,4,2,3,1,2,1,2,0,1,0,0};
        int[] days = {6,6,5,4,4,4,4,3,3,2,2,2,1,1,1,1,0,0};
        for (int i = 0; i < titles.length; i++) {
            var reporter = i % 3 == 0 ? colleague : employee;
            var technician = i % 3 == 1 ? other : lead;
            var t = service.create(reporter.getEmail(), new CreateTicketRequest(inventory.get(devices[i]).getId(),
                    titles[i], titles[i] + ". The issue persists after a restart. Please inspect the equipment.",
                    Priority.values()[i % 3])).ticket();
            Long id = t.id();
            if (stages[i] >= 1) service.assign(admin.getEmail(), id, 0, technician.getId());
            if (stages[i] >= 2) service.update(technician.getEmail(), id, 1L, TicketStatus.IN_PROGRESS, "Started diagnostics.");
            if (stages[i] >= 3) service.update(technician.getEmail(), id, 2L, TicketStatus.RESOLVED, "Fault corrected and device retested.");
            if (stages[i] == 4) service.update(admin.getEmail(), id, 3L, TicketStatus.CLOSED, "Confirmed with the reporter.");
            db.update("update tickets set created_at=created_at-?*interval '1 day', updated_at=updated_at-?*interval '1 day' where id=?",
                    days[i], days[i], id);
            db.update("update ticket_history set created_at=created_at-?*interval '1 day' where ticket_id=?", days[i], id);
            db.update("update assignments set assigned_at=assigned_at-?*interval '1 day', ended_at=ended_at-?*interval '1 day' where ticket_id=?",
                    days[i], days[i], id);
        }
    }
}
