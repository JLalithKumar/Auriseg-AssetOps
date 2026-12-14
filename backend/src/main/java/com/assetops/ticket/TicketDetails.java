package com.assetops.ticket;

import com.assetops.history.TicketHistory;
import com.assetops.user.User;
import java.time.Instant;
import java.util.List;

public record TicketDetails(Row ticket, String description, String location, Person technician, List<Event> history) {
    public record Person(Long id, String name) {
        static Person from(User user) { return new Person(user.getId(), user.getName()); }
    }

    public record Row(Long id, String title, Priority priority, TicketStatus status, long version,
                      Instant createdAt, Instant updatedAt, Person reporter, Long assetId,
                      String assetName, String serialNumber) {
        static Row from(Ticket t) {
            var asset = t.getAsset();
            return new Row(t.getId(), t.getTitle(), t.getPriority(), t.getStatus(), t.getVersion(),
                    t.getCreatedAt(), t.getUpdatedAt(), Person.from(t.getReporter()),
                    asset.getId(), asset.getName(), asset.getSerialNumber());
        }
    }

    public record Event(Long id, Person actor, TicketStatus oldStatus, TicketStatus newStatus,
                        String notes, Instant createdAt) {
        static Event from(TicketHistory h) {
            return new Event(h.getId(), Person.from(h.getChangedBy()), h.getOldStatus(),
                    h.getNewStatus(), h.getNotes(), h.getCreatedAt());
        }
    }
}
