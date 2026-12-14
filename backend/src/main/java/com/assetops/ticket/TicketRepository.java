package com.assetops.ticket;

import org.springframework.data.jpa.repository.*;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface TicketRepository extends JpaRepository<Ticket, Long> {
    Page<Ticket> findByReporterId(Long reporterId, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Ticket t where t.id = :id")
    Optional<Ticket> lockById(Long id);

    @EntityGraph(attributePaths = {"asset", "reporter"})
    @Query("""
            select t from Ticket t
            where (:reporter is null or t.reporter.id = :reporter)
              and (:tech is null or exists (select a.id from Assignment a where a.ticket = t
                    and a.technician.id = :tech and a.endedAt is null))
              and (:status is null or t.status = :status)
              and (:priority is null or t.priority = :priority)
              and (locate(lower(:q),lower(t.title)) > 0 or locate(lower(:q),lower(t.asset.name)) > 0
                    or locate(lower(:q),lower(t.asset.serialNumber)) > 0)
            order by t.updatedAt desc, t.id desc
            """)
    Page<Ticket> search(Long reporter, Long tech, String q, TicketStatus status, Priority priority, Pageable page);
}
