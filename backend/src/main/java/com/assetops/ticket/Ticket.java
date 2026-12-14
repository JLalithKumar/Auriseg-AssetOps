package com.assetops.ticket;

import com.assetops.asset.Asset;
import com.assetops.user.User;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "tickets")
public class Ticket {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User reporter;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id")
    private Asset asset;

    private String title;

    private String description;

    @Enumerated(EnumType.STRING)
    private Priority priority;

    @Enumerated(EnumType.STRING)
    private TicketStatus status = TicketStatus.OPEN;

    @Version
    private long version;

    private Instant createdAt = Instant.now();

    private Instant updatedAt = createdAt;

    void recordActivity(TicketStatus next) {
        status = next;
        updatedAt = Instant.now();
    }

    public Instant getUpdatedAt() { return updatedAt; }

    protected Ticket() {}

    public Ticket(User reporter, Asset asset, String title, String description, Priority priority) {
        this.reporter = reporter;
        this.asset = asset;
        this.title = title;
        this.description = description;
        this.priority = priority;
    }

    public Long getId() { return id; }
    public User getReporter() { return reporter; }
    public Asset getAsset() { return asset; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public Priority getPriority() { return priority; }
    public TicketStatus getStatus() { return status; }
    public long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
}
