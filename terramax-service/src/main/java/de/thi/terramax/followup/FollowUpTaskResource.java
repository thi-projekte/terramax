package de.thi.terramax.followup;

import de.thi.terramax.common.ApiErrors;
import de.thi.terramax.protocol.VisitorProtocol;
import de.thi.terramax.security.CurrentUser;
import de.thi.terramax.security.Roles;
import de.thi.terramax.tour.TourAccess;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Path("/follow-up-tasks")
@RolesAllowed(Roles.SALES_PROFESSIONAL)
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class FollowUpTaskResource {

    @Inject
    CurrentUser user;

    @Inject
    TourAccess access;

    @Inject
    EntityManager em;

    public record Selection(String title, LocalDate dueOn) {
    }

    public record CreateRequest(List<Selection> tasks) {
    }

    public record TaskDto(
            Long id,
            Long protocolId,
            Long customerId,
            String customerName,
            String title,
            LocalDate dueOn,
            String status,
            OffsetDateTime createdAt,
            OffsetDateTime completedAt) {

        static TaskDto from(FollowUpTask task) {
            return new TaskDto(
                    task.id,
                    task.protocol.id,
                    task.customerId,
                    task.customerName,
                    task.title,
                    task.dueOn,
                    task.completedAt == null ? "OPEN" : "COMPLETED",
                    task.createdAt,
                    task.completedAt);
        }
    }

    @GET
    @Transactional
    public List<TaskDto> list() {
        access.requireCaller();
        String owner = user.requireSubject();

        return FollowUpTask.<FollowUpTask> list(
                "select task from FollowUpTask task "
                        + "join fetch task.protocol p "
                        + "join fetch p.tour "
                        + "where task.ownerSubject = ?1 "
                        + "order by task.createdAt desc, task.id desc",
                owner)
                .stream()
                .filter(task -> access.isVisible(task.protocol.tour))
                .map(TaskDto::from)
                .toList();
    }

    @POST
    @Path("/from-protocol/{protocolId}")
    @Transactional
    public List<TaskDto> create(
            @PathParam("protocolId") long protocolId,
            CreateRequest request) {

        access.requireCaller();
        String owner = user.requireSubject();

        VisitorProtocol protocol = VisitorProtocol.<VisitorProtocol> findByIdOptional(protocolId)
                .filter(p -> access.isVisible(p.tour))
                .filter(p -> owner.equals(p.createdBy))
                .orElseThrow(() -> ApiErrors.notFound("Unbekanntes eigenes Protokoll."));

        em.lock(protocol, LockModeType.PESSIMISTIC_WRITE);

        if (request == null ||
                request.tasks() == null ||
                request.tasks().isEmpty() ||
                request.tasks().size() > 30) {
            throw ApiErrors.badRequest("Ungültige Aufgabenauswahl.");
        }

        Set<String> allowed = new HashSet<>();

        if (protocol.nextSteps != null) {
            protocol.nextSteps.lines()
                    .map(String::strip)
                    .filter(s -> !s.isBlank())
                    .forEach(allowed::add);
        }

        Set<String> submitted = new HashSet<>();

        for (Selection selection : request.tasks()) {
            if (selection == null ||
                    selection.title() == null ||
                    selection.title().isBlank() ||
                    selection.title().length() > 500 ||
                    !allowed.contains(selection.title()) ||
                    !submitted.add(selection.title())) {
                throw ApiErrors.badRequest(
                        "Die Aufgabe muss eindeutig aus dem Protokoll stammen.");
            }
        }

        List<TaskDto> result = new ArrayList<>();

        for (Selection selection : request.tasks()) {
            FollowUpTask existing = FollowUpTask.<FollowUpTask> find(
                    "protocol.id = ?1 and ownerSubject = ?2 and title = ?3",
                    protocolId, owner, selection.title())
                    .firstResult();

            if (existing != null) {
                result.add(TaskDto.from(existing));
                continue;
            }

            FollowUpTask task = new FollowUpTask();
            task.protocol = protocol;
            task.customerId = protocol.customer.id;
            task.customerName = protocol.customer.name;
            task.ownerSubject = owner;
            task.title = selection.title();
            task.dueOn = selection.dueOn();
            task.createdAt = OffsetDateTime.now();

            task.persistAndFlush();
            result.add(TaskDto.from(task));
        }

        return result;
    }

    @POST
    @Path("/{id}/complete")
    @Transactional
    public TaskDto complete(@PathParam("id") long id) {
        access.requireCaller();
        String owner = user.requireSubject();

        FollowUpTask task = FollowUpTask.<FollowUpTask> findByIdOptional(id)
                .filter(t -> owner.equals(t.ownerSubject))
                .filter(t -> access.isVisible(t.protocol.tour))
                .orElseThrow(() -> ApiErrors.notFound("Unbekannte Aufgabe."));

        em.lock(task, LockModeType.PESSIMISTIC_WRITE);

        if (task.completedAt == null) {
            task.completedAt = OffsetDateTime.now();
        }

        return TaskDto.from(task);
    }
}
