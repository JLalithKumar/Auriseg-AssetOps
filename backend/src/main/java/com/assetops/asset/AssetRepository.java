package com.assetops.asset;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;

public interface AssetRepository extends JpaRepository<Asset, Long> {
    boolean existsBySerialNumberIgnoreCase(String serialNumber);

    @EntityGraph(attributePaths = "category")
    @Query("""
            select a from Asset a
            where (:categoryId is null or a.category.id = :categoryId)
              and (:status is null or a.status = :status)
              and (locate(lower(:q), lower(a.name)) > 0
                or locate(lower(:q), lower(a.serialNumber)) > 0
                or locate(lower(:q), lower(a.location)) > 0)
            order by lower(a.name), a.id
            """)
    Page<Asset> search(String q, Long categoryId, AssetStatus status, Pageable pageable);
}
