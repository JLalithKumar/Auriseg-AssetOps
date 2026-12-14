package com.assetops.history;

import com.assetops.ticket.Ticket;
import com.assetops.ticket.TicketStatus;
import com.assetops.user.User;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "ticket_history")
public class TicketHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id")
    private Ticket ticket;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "changed_by")
    private User changedBy;

    @Enumerated(EnumType.STRING)
    private TicketStatus oldStatus;

    @Enumerated(EnumType.STRING)
    private TicketStatus newStatus;

    private String notes;

    private Instant createdAt = Instant.now();

    protected TicketHistory() {}

    public TicketHistory(Ticket ticket, User changedBy, TicketStatus oldStatus, TicketStatus newStatus, String notes) {
        this.ticket = ticket;
        this.changedBy = changedBy;
        this.oldStatus = oldStatus;
        this.newStatus = newStatus;
        this.notes = notes;
    }

    public Long getId() { return id; }
    public Ticket getTicket() { return ticket; }
    public User getChangedBy() { return changedBy; }
    public TicketStatus getOldStatus() { return oldStatus; }
    public TicketStatus getNewStatus() { return newStatus; }
    public String getNotes() { return notes; }
    public Instant getCreatedAt() { return createdAt; }
}
