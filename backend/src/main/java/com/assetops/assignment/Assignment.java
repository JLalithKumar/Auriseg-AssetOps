package com.assetops.assignment;

import com.assetops.ticket.Ticket;
import com.assetops.user.User;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "assignments")
public class Assignment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id")
    private Ticket ticket;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "technician_id")
    private User technician;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assigned_by")
    private User assignedBy;

    private Instant assignedAt = Instant.now();

    private Instant endedAt;

    protected Assignment() {}

    public Assignment(Ticket ticket, User technician, User assignedBy) {
        this.ticket = ticket;
        this.technician = technician;
        this.assignedBy = assignedBy;
    }

    public void end() {
        if (endedAt != null) throw new IllegalStateException("Assignment already ended");
        endedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Ticket getTicket() { return ticket; }
    public User getTechnician() { return technician; }
    public User getAssignedBy() { return assignedBy; }
    public Instant getAssignedAt() { return assignedAt; }
    public Instant getEndedAt() { return endedAt; }
}
