package com.assetops.asset;

import com.assetops.category.Category;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "assets")
public class Asset {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id")
    private Category category;

    private String name;

    private String serialNumber;

    @Enumerated(EnumType.STRING)
    private AssetStatus status;

    private String location;

    private Instant createdAt = Instant.now();

    protected Asset() {}

    public Asset(Category category, String name, String serialNumber, AssetStatus status, String location) {
        update(category, name, serialNumber, status, location);
    }

    void update(Category category, String name, String serialNumber, AssetStatus status, String location) {
        this.category = category;
        this.name = name;
        this.serialNumber = serialNumber;
        this.status = status;
        this.location = location;
    }

    public Long getId() { return id; }
    public Category getCategory() { return category; }
    public String getName() { return name; }
    public String getSerialNumber() { return serialNumber; }
    public AssetStatus getStatus() { return status; }
    public String getLocation() { return location; }
    public Instant getCreatedAt() { return createdAt; }
}
