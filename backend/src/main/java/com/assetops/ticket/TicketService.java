package com.assetops.ticket;

import com.assetops.asset.*;
import com.assetops.assignment.*;
import com.assetops.common.PageData;
import com.assetops.history.*;
import com.assetops.user.*;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static com.assetops.ticket.TicketDetails.*;
import static com.assetops.ticket.TicketStatus.*;
import static com.assetops.user.Role.*;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(readOnly = true)
public class TicketService {
    private final TicketRepository tickets;
    private final UserRepository users;
    private final AssetRepository assets;
    private final AssignmentRepository assignments;
    private final TicketHistoryRepository history;

    public TicketService(TicketRepository tickets, UserRepository users, AssetRepository assets,
                         AssignmentRepository assignments, TicketHistoryRepository history) {
        this.tickets = tickets;
        this.users = users;
        this.assets = assets;
        this.assignments = assignments;
        this.history = history;
    }

    private User actor(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow(() -> new ResponseStatusException(UNAUTHORIZED));
    }

    private void require(boolean allowed) {
        if (!allowed) throw new ResponseStatusException(FORBIDDEN);
    }

    private void check(boolean valid, String message) {
        if (!valid) throw new ResponseStatusException(CONFLICT, message);
    }

    public PageData<Person> technicians(String email, String q, Pageable page) {
        require(actor(email).getRole() == ADMIN);
        return PageData.from(users.findByRoleAndNameContainingIgnoreCaseOrderByNameAscIdAsc(
                TECHNICIAN, q.strip(), page).map(Person::from));
    }

    public PageData<Row> list(String email, String q, TicketStatus status, Priority priority, Pageable page) {
        User u = actor(email);
        return PageData.from(tickets.search(u.getRole() == EMPLOYEE ? u.getId() : null,
                u.getRole() == TECHNICIAN ? u.getId() : null, q.strip(), status, priority, page).map(Row::from));
    }

    private Assignment active(Ticket t) {
        return assignments.findByTicketIdAndEndedAtIsNull(t.getId()).orElse(null);
    }

    private boolean assigned(Assignment a, User u) {
        return a != null && a.getTechnician().getId().equals(u.getId());
    }

    public TicketDetails details(String email, Long id) {
        var u = actor(email);
        var t = tickets.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        var a = active(t);
        require(switch (u.getRole()) {
            case ADMIN -> true;
            case EMPLOYEE -> t.getReporter().getId().equals(u.getId());
            case TECHNICIAN -> assigned(a, u);
        });
        return view(t, a);
    }

    private TicketDetails view(Ticket t, Assignment a) {
        var events = history.findByTicketIdOrderByCreatedAtAscIdAsc(t.getId()).stream().map(Event::from).toList();
        return new TicketDetails(Row.from(t), t.getDescription(), t.getAsset().getLocation(),
                a == null ? null : Person.from(a.getTechnician()), events);
    }

    @Transactional
    public TicketDetails create(String email, CreateTicketRequest input) {
        var employee = actor(email);
        require(employee.getRole() == EMPLOYEE);
        var asset = assets.findById(input.assetId()).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        check(asset.getStatus() != AssetStatus.RETIRED, "Asset is retired");
        var t = tickets.save(new Ticket(employee, asset, input.title().strip(), input.description().strip(), input.priority()));
        history.save(new TicketHistory(t, employee, null, OPEN, null));
        return view(t, null);
    }

    private Ticket lock(Long id) {
        return tickets.lockById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    private TicketDetails record(Ticket t, User actor, TicketStatus next, String notes, Assignment a) {
        var previous = t.getStatus();
        t.recordActivity(next);
        history.save(new TicketHistory(t, actor, previous, next, notes));
        tickets.flush();
        return view(t, a);
    }

    @Transactional
    public TicketDetails assign(String email, Long id, long version, Long technicianId) {
        var admin = actor(email);
        require(admin.getRole() == ADMIN);
        var t = lock(id);
        check(t.getVersion() == version, "Refresh the ticket");
        check(t.getStatus() == OPEN || t.getStatus() == ASSIGNED || t.getStatus() == IN_PROGRESS,
                "Ticket is no longer assignable");
        var tech = users.findById(technicianId).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        if (tech.getRole() != TECHNICIAN) throw new ResponseStatusException(BAD_REQUEST, "Select a technician");
        var old = active(t);
        check(!assigned(old, tech), "Technician already assigned");
        if (old != null) {
            old.end();
            assignments.flush();
        }
        var next = assignments.save(new Assignment(t, tech, admin));
        var note = "Assigned to " + tech.getName() + " (#" + tech.getId() + ")";
        return record(t, admin, t.getStatus() == OPEN ? ASSIGNED : t.getStatus(), note, next);
    }

    @Transactional
    public TicketDetails update(String email, Long id, long version, TicketStatus target, String notes) {
        var u = actor(email);
        boolean closing = target == CLOSED;
        require(u.getRole() == (closing ? ADMIN : TECHNICIAN));
        var t = lock(id);
        var a = active(t);
        if (!closing) require(assigned(a, u));
        check(t.getVersion() == version, "Refresh the ticket");
        var current = t.getStatus();
        boolean valid = target == null ? current == ASSIGNED || current == IN_PROGRESS :
                (current == ASSIGNED && target == IN_PROGRESS)
                || (current == IN_PROGRESS && target == RESOLVED)
                || (current == RESOLVED && closing);
        check(valid, "Invalid ticket transition");
        if (closing && a != null) a.end();
        String text = notes == null || notes.isBlank() ? null : notes.strip();
        if (target == null && text == null) throw new ResponseStatusException(BAD_REQUEST);
        return record(t, u, target == null ? current : target, text, closing ? null : a);
    }
}
