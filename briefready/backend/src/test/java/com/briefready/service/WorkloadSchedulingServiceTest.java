package com.briefready.service;

import com.briefready.dto.ScheduleProjectInput;
import com.briefready.dto.ScheduleProjectSummary;
import com.briefready.dto.ScheduleRequest;
import com.briefready.dto.ScheduleResponse;
import com.briefready.dto.ScheduleTaskInput;
import com.briefready.dto.ScheduleWeekSummary;
import com.briefready.dto.ScheduledTaskDto;
import com.briefready.exception.ScheduleValidationException;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class WorkloadSchedulingServiceTest {

    private final WorkloadSchedulingService service = new WorkloadSchedulingService();

    private ScheduleTaskInput task(String id, String phase, String title, String priority, double hours, String status, List<String> deps) {
        ScheduleTaskInput t = new ScheduleTaskInput();
        t.setTaskId(id);
        t.setPhaseId(phase);
        t.setTitle(title);
        t.setPriority(priority);
        t.setEstimatedHours(hours);
        t.setStatus(status);
        t.setDependencies(deps);
        return t;
    }

    private ScheduleProjectInput project(String id, String title, String status, String deadline, List<ScheduleTaskInput> tasks) {
        ScheduleProjectInput p = new ScheduleProjectInput();
        p.setProjectId(id);
        p.setProjectTitle(title);
        p.setProjectStatus(status);
        p.setExpectedDeadline(deadline);
        p.setTasks(tasks);
        return p;
    }

    private ScheduleRequest baseRequest(String startDate, double weeklyHours, List<String> workingDays, List<String> blockedDates, List<ScheduleProjectInput> projects) {
        ScheduleRequest req = new ScheduleRequest();
        req.setPlanningStartDate(startDate);
        req.setWeeklyCapacityHours(weeklyHours);
        req.setWorkingDays(workingDays);
        req.setBlockedDates(blockedDates);
        req.setProjects(projects);
        return req;
    }

    @Test
    void splitsMultiDayTasksAcrossWorkingDaysAndSkipsBlockedDates() {
        ScheduleProjectInput p = project(
                "PRJ-1",
                "Portal",
                "In Progress",
                "2026-12-25",
                List.of(task("TASK_1", "PHASE_1", "Wireframes", "HIGH", 10.0, "IN_PROGRESS", List.of()))
        );

        ScheduleRequest req = baseRequest(
                "2026-12-14",
                32.0,
                List.of("Mon", "Tue", "Wed", "Thu", "Fri"),
                List.of("2026-12-15"),
                List.of(p)
        );

        ScheduleResponse res = service.computeSchedule(req);
        assertEquals(6.4, res.getDailyCapacityHours());
        assertEquals(10.0, res.getTotalRemainingHours());
        assertEquals(1, res.getScheduledTaskCount());

        ScheduledTaskDto t1 = res.getTaskSchedules().get(0);
        assertTrue(t1.isSplitAcrossDays());
        assertEquals("2026-12-14", t1.getScheduledStart());
        assertEquals("2026-12-16", t1.getScheduledEnd());
        assertEquals(2, t1.getDailyAllocations().size());
        assertEquals("2026-12-14", t1.getDailyAllocations().get(0).getDate());
        assertEquals(6.4, t1.getDailyAllocations().get(0).getHours());
        assertEquals("2026-12-16", t1.getDailyAllocations().get(1).getDate());
        assertEquals(3.6, t1.getDailyAllocations().get(1).getHours());

        ScheduleWeekSummary w1 = res.getWeeks().get(0);
        assertEquals(4, w1.getWorkingDayCount());
        assertEquals(25.6, w1.getCapacityHours());
        assertEquals(10.0, w1.getAllocatedHours());
        assertFalse(w1.isOverloaded());
    }

    @Test
    void prioritizesEarliestDeadlineAndRespectsDependencies() {
        ScheduleProjectInput later = project(
                "PRJ-LATER",
                "Later Project",
                "Scoping",
                "2026-12-28",
                List.of(task("L_1", "P1", "Later high task", "HIGH", 4.0, "NOT_STARTED", List.of()))
        );
        ScheduleProjectInput urgent = project(
                "PRJ-URGENT",
                "Urgent Project",
                "In Progress",
                "2026-12-21",
                List.of(
                        task("T_2", "P2", "Build UI", "HIGH", 4.0, "NOT_STARTED", List.of("T_1")),
                        task("T_1", "P1", "API contract", "MEDIUM", 4.0, "NOT_STARTED", List.of()),
                        task("T_3", "P2", "Write docs", "LOW", 2.0, "NOT_STARTED", List.of())
                )
        );
        ScheduleProjectInput undated = project(
                "PRJ-NODATE",
                "Backlog Site",
                "Scoping",
                "",
                List.of(task("N_1", "P1", "Undated high task", "HIGH", 3.0, "NOT_STARTED", List.of()))
        );

        ScheduleRequest req = baseRequest(
                "2026-12-14",
                40.0,
                List.of("Mon", "Tue", "Wed", "Thu", "Fri"),
                List.of(),
                List.of(undated, later, urgent)
        );

        ScheduleResponse res = service.computeSchedule(req);
        Map<String, ScheduledTaskDto> byId = res.getTaskSchedules().stream()
                .collect(Collectors.toMap(ScheduledTaskDto::getTaskId, Function.identity()));

        // Urgent project comes before Later and Undated; T_1 must run before T_2; T_3 before Later; Undated last.
        assertEquals(1, byId.get("T_1").getExecutionOrder());
        assertEquals(2, byId.get("T_2").getExecutionOrder());
        assertEquals(3, byId.get("T_3").getExecutionOrder());
        assertEquals(4, byId.get("L_1").getExecutionOrder());
        assertEquals(5, byId.get("N_1").getExecutionOrder());

        assertFalse(byId.get("T_2").getScheduledStart().compareTo(byId.get("T_1").getScheduledEnd()) < 0);
    }

    @Test
    void excludesCompletedTasksAndCompletedProjects() {
        ScheduleProjectInput completedProj = project(
                "PRJ-DONE",
                "Finished Client Site",
                "Completed",
                "2026-12-20",
                List.of(task("D_1", "P1", "Should be ignored", "HIGH", 20.0, "NOT_STARTED", List.of()))
        );
        ScheduleProjectInput activeProj = project(
                "PRJ-ACT",
                "Active Build",
                "In Progress",
                "2026-12-25",
                List.of(
                        task("A_1", "P1", "Completed prereq", "HIGH", 10.0, "COMPLETED", List.of()),
                        task("A_2", "P1", "Follow-up task", "MEDIUM", 3.0, "NOT_STARTED", List.of("A_1"))
                )
        );

        ScheduleResponse res = service.computeSchedule(baseRequest(
                "2026-12-14",
                32.0,
                List.of("Mon", "Tue", "Wed", "Thu", "Fri"),
                List.of(),
                List.of(completedProj, activeProj)
        ));

        assertEquals(3.0, res.getTotalRemainingHours());
        assertEquals(1, res.getScheduledTaskCount());
        assertEquals("A_2", res.getTaskSchedules().get(0).getTaskId());

        ScheduleProjectSummary doneSummary = res.getProjectSummaries().stream()
                .filter(s -> s.getProjectId().equals("PRJ-DONE"))
                .findFirst().orElseThrow();
        assertTrue(doneSummary.isExcludedCompleted());
        assertEquals("COMPLETED", doneSummary.getDeadlineStatus());
        assertEquals(0.0, doneSummary.getRemainingHours());
    }

    @Test
    void detectsOverloadedWeeksAndPredictedDeadlineMisses() {
        ScheduleProjectInput tight = project(
                "PRJ-TIGHT",
                "Tight Sprint",
                "In Progress",
                "2026-12-18",
                List.of(
                        task("T_1", "P1", "Core module", "HIGH", 24.0, "IN_PROGRESS", List.of()),
                        task("T_2", "P1", "QA & launch", "HIGH", 16.0, "NOT_STARTED", List.of("T_1"))
                )
        );

        ScheduleResponse res = service.computeSchedule(baseRequest(
                "2026-12-14",
                32.0,
                List.of("Mon", "Tue", "Wed", "Thu", "Fri"),
                List.of(),
                List.of(tight)
        ));

        assertEquals(40.0, res.getTotalRemainingHours());
        assertEquals(1, res.getOverloadedWeekCount());
        assertEquals(1, res.getAtRiskProjectCount());

        ScheduleWeekSummary week1 = res.getWeeks().get(0);
        assertTrue(week1.isOverloaded());
        assertEquals(40.0, week1.getDeadlineDemandHours());

        ScheduleProjectSummary summary = res.getProjectSummaries().get(0);
        assertEquals("OVERDUE", summary.getDeadlineStatus());
        assertEquals("2026-12-22", summary.getProjectedEnd());
        assertTrue(summary.getSlackWorkingDays() < 0);
        assertTrue(res.getWarnings().stream().anyMatch(w -> "WEEK_OVERLOADED".equals(w.getCode())));
        assertTrue(res.getWarnings().stream().anyMatch(w -> "DEADLINE_MISSED".equals(w.getCode())));
    }

    @Test
    void handlesMissingDeadlinesInvalidDepsAndCyclesGracefully() {
        ScheduleProjectInput messy = project(
                "PRJ-MESSY",
                "Messy Graph",
                "Scoping",
                "",
                List.of(
                        task("C_1", "P1", "Cycle A", "HIGH", 4.0, "NOT_STARTED", List.of("C_2")),
                        task("C_2", "P1", "Cycle B", "HIGH", 4.0, "NOT_STARTED", List.of("C_1")),
                        task("C_3", "P1", "Downstream of cycle", "MEDIUM", 2.0, "NOT_STARTED", List.of("C_2")),
                        task("OK_1", "P1", "Valid task with bad ref", "LOW", 3.0, "NOT_STARTED", List.of("OK_1", "DOES_NOT_EXIST"))
                )
        );

        ScheduleResponse res = service.computeSchedule(baseRequest(
                "2026-12-14",
                32.0,
                List.of("Mon", "Tue", "Wed", "Thu", "Fri"),
                List.of(),
                List.of(messy)
        ));

        assertEquals(1, res.getScheduledTaskCount());
        assertEquals(3, res.getUnscheduledTaskCount());
        assertEquals("NO_DEADLINE", res.getProjectSummaries().get(0).getDeadlineStatus());
        assertTrue(res.getWarnings().stream().anyMatch(w -> "DEPENDENCY_CYCLE".equals(w.getCode())));
        assertTrue(res.getWarnings().stream().anyMatch(w -> "INVALID_DEPENDENCY".equals(w.getCode())));
        assertTrue(res.getWarnings().stream().anyMatch(w -> "MISSING_DEADLINE".equals(w.getCode())));
    }

    @Test
    void rejectsUnsupportedWorkingDays() {
        ScheduleRequest req = baseRequest("2026-12-14", 32.0, List.of("Funday"), List.of(), List.of());
        assertThrows(ScheduleValidationException.class, () -> service.computeSchedule(req));
    }
}
