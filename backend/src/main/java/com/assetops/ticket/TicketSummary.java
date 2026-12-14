package com.assetops.ticket;

public record TicketSummary(Long id, String title, Priority priority, TicketStatus status) {
    public static TicketSummary from(Ticket ticket) {
        return new TicketSummary(ticket.getId(), ticket.getTitle(), ticket.getPriority(), ticket.getStatus());
    }
}
