package com.briefready.service;

import com.briefready.dto.ScheduleDayAllocationDto;
import com.briefready.dto.ScheduleProjectInput;
import com.briefready.dto.ScheduleProjectSummary;
import com.briefready.dto.ScheduleRequest;
import com.briefready.dto.ScheduleResponse;
import com.briefready.dto.ScheduleTaskInput;
import com.briefready.dto.ScheduleWarningDto;
import com.briefready.dto.ScheduleWeekSummary;
import com.briefready.dto.ScheduledTaskDto;
import com.briefready.exception.ScheduleValidationException;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Set;
import java.util.TreeSet;

@Service
public class WorkloadSchedulingService {

    private static final double EPS = 1e-4;
    private static final int MAX_CALENDAR_DAYS = 3650;

    private static final Map<String, DayOfWeek> DAY_ALIASES = Map.ofEntries(
            Map.entry("MON", DayOfWeek.MONDAY),
            Map.entry("MONDAY", DayOfWeek.MONDAY),
            Map.entry("TUE", DayOfWeek.TUESDAY),
            Map.entry("TUES", DayOfWeek.TUESDAY),
            Map.entry("TUESDAY", DayOfWeek.TUESDAY),
            Map.entry("WED", DayOfWeek.WEDNESDAY),
            Map.entry("WEDNESDAY", DayOfWeek.WEDNESDAY),
            Map.entry("THU", DayOfWeek.THURSDAY),
            Map.entry("THUR", DayOfWeek.THURSDAY),
            Map.entry("THURS", DayOfWeek.THURSDAY),
            Map.entry("THURSDAY", DayOfWeek.THURSDAY),
            Map.entry("FRI", DayOfWeek.FRIDAY),
            Map.entry("FRIDAY", DayOfWeek.FRIDAY),
            Map.entry("SAT", DayOfWeek.SATURDAY),
            Map.entry("SATURDAY", DayOfWeek.SATURDAY),
            Map.entry("SUN", DayOfWeek.SUNDAY),
            Map.entry("SUNDAY", DayOfWeek.SUNDAY)
    );

    private static final List<DayOfWeek> MON_TO_SUN = List.of(
            DayOfWeek.MONDAY,
            DayOfWeek.TUESDAY,
            DayOfWeek.WEDNESDAY,
            DayOfWeek.THURSDAY,
            DayOfWeek.FRIDAY,
            DayOfWeek.SATURDAY,
            DayOfWeek.SUNDAY
    );

    public ScheduleResponse computeSchedule(ScheduleRequest request) {
        LocalDate planningStart = parsePlanningStartDate(request.getPlanningStartDate());
        EnumSet<DayOfWeek> workingDaySet = parseWorkingDays(request.getWorkingDays());
        List<ScheduleWarningDto> warnings = new ArrayList<>();
        Set<LocalDate> blockedDateSet = parseBlockedDates(request.getBlockedDates(), warnings);

        double weeklyCapacity = request.getWeeklyCapacityHours();
        double dailyCapacity = weeklyCapacity / workingDaySet.size();

        List<ProjectContext> projectContexts = prepareProjectContexts(request.getProjects(), warnings);
        List<TaskNode> allSchedulableNodes = new ArrayList<>();
        List<TaskNode> allUnschedulableNodes = new ArrayList<>();

        for (ProjectContext ctx : projectContexts) {
            if (!ctx.excludedCompleted) {
                allSchedulableNodes.addAll(ctx.acyclicTasks);
                allUnschedulableNodes.addAll(ctx.cycleBlockedTasks);
            }
        }

        Map<LocalDate, Double> allocatedByWeek = new LinkedHashMap<>();
        List<ScheduledTaskDto> scheduledDtos = allocateTasks(
                allSchedulableNodes,
                planningStart,
                dailyCapacity,
                workingDaySet,
                blockedDateSet,
                allocatedByWeek
        );

        List<ScheduledTaskDto> allTaskDtos = new ArrayList<>(scheduledDtos);
        for (TaskNode blocked : allUnschedulableNodes) {
            allTaskDtos.add(toUnschedulableDto(blocked));
        }

        LocalDate overallProjectedEnd = findMaxProjectedEnd(scheduledDtos);
        List<ScheduleProjectSummary> projectSummaries = buildProjectSummaries(
                projectContexts,
                planningStart,
                workingDaySet,
                blockedDateSet,
                warnings
        );

        List<ScheduleWeekSummary> weekSummaries = buildWeekSummaries(
                planningStart,
                overallProjectedEnd,
                dailyCapacity,
                workingDaySet,
                blockedDateSet,
                allocatedByWeek,
                projectContexts,
                warnings
        );

        return assembleResponse(
                planningStart,
                weeklyCapacity,
                dailyCapacity,
                workingDaySet,
                blockedDateSet,
                scheduledDtos,
                allUnschedulableNodes,
                allTaskDtos,
                projectSummaries,
                weekSummaries,
                overallProjectedEnd,
                warnings
        );
    }

    private LocalDate parsePlanningStartDate(String rawDate) {
        if (rawDate == null || rawDate.isBlank()) {
            return LocalDate.now();
        }
        try {
            return LocalDate.parse(rawDate.trim());
        } catch (DateTimeParseException ex) {
            throw new ScheduleValidationException("Invalid planningStartDate format; expected YYYY-MM-DD.");
        }
    }

    private EnumSet<DayOfWeek> parseWorkingDays(List<String> rawDays) {
        EnumSet<DayOfWeek> result = EnumSet.noneOf(DayOfWeek.class);
        for (String token : rawDays) {
            if (token == null || token.isBlank()) {
                continue;
            }
            DayOfWeek dow = DAY_ALIASES.get(token.trim().toUpperCase(Locale.ROOT));
            if (dow == null) {
                throw new ScheduleValidationException("Unsupported working day: " + token.trim());
            }
            result.add(dow);
        }
        if (result.isEmpty()) {
            throw new ScheduleValidationException("At least one valid working day is required.");
        }
        return result;
    }

    private Set<LocalDate> parseBlockedDates(List<String> rawDates, List<ScheduleWarningDto> warnings) {
        Set<LocalDate> blocked = new TreeSet<>();
        if (rawDates == null) {
            return blocked;
        }
        for (String raw : rawDates) {
            if (raw == null || raw.isBlank()) {
                continue;
            }
            try {
                blocked.add(LocalDate.parse(raw.trim()));
            } catch (DateTimeParseException ex) {
                warnings.add(new ScheduleWarningDto(
                        "INVALID_BLOCKED_DATE",
                        "WARNING",
                        "",
                        "",
                        "",
                        "Ignored invalid blocked date \"" + raw.trim() + "\" (expected YYYY-MM-DD)."
                ));
            }
        }
        return blocked;
    }

    private List<ProjectContext> prepareProjectContexts(List<ScheduleProjectInput> rawProjects,
                                                        List<ScheduleWarningDto> warnings) {
        List<ProjectContext> contexts = new ArrayList<>();
        for (int pIdx = 0; pIdx < rawProjects.size(); pIdx++) {
            ScheduleProjectInput input = rawProjects.get(pIdx);
            ProjectContext ctx = new ProjectContext(pIdx, input);

            if (isCompletedProject(input.getProjectStatus())) {
                ctx.excludedCompleted = true;
                contexts.add(ctx);
                continue;
            }

            ctx.deadline = parseOptionalDeadline(input.getProjectId(), input.getProjectTitle(), input.getExpectedDeadline(), warnings);
            buildProjectTaskGraph(ctx, warnings);
            contexts.add(ctx);
        }
        return contexts;
    }

    private boolean isCompletedProject(String status) {
        return status != null && "COMPLETED".equalsIgnoreCase(status.trim());
    }

    private LocalDate parseOptionalDeadline(String projectId,
                                            String projectTitle,
                                            String rawDeadline,
                                            List<ScheduleWarningDto> warnings) {
        if (rawDeadline == null || rawDeadline.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(rawDeadline.trim());
        } catch (DateTimeParseException ex) {
            warnings.add(new ScheduleWarningDto(
                    "INVALID_DEADLINE",
                    "WARNING",
                    projectId,
                    "",
                    "",
                    "Project \"" + projectTitle + "\" has an unreadable deadline \"" + rawDeadline.trim() + "\" and was treated as having no deadline."
            ));
            return null;
        }
    }

    private void buildProjectTaskGraph(ProjectContext ctx, List<ScheduleWarningDto> warnings) {
        List<ScheduleTaskInput> rawTasks = ctx.input.getTasks() != null ? ctx.input.getTasks() : List.of();
        Map<String, ScheduleTaskInput> allTasksById = new LinkedHashMap<>();
        Set<String> completedIds = new HashSet<>();

        for (ScheduleTaskInput t : rawTasks) {
            String tid = t.getTaskId().trim();
            if (allTasksById.containsKey(tid)) {
                warnings.add(new ScheduleWarningDto(
                        "DUPLICATE_TASK_ID",
                        "WARNING",
                        ctx.input.getProjectId(),
                        tid,
                        "",
                        "Duplicate task ID \"" + tid + "\" in project \"" + ctx.input.getProjectTitle() + "\"; later entry ignored."
                ));
                continue;
            }
            allTasksById.put(tid, t);
            if (isCompletedTask(t.getStatus())) {
                completedIds.add(tid);
            }
        }

        Map<String, TaskNode> activeMap = new LinkedHashMap<>();
        int activeIdx = 0;
        for (ScheduleTaskInput t : allTasksById.values()) {
            String tid = t.getTaskId().trim();
            if (completedIds.contains(tid)) {
                continue;
            }
            TaskNode node = new TaskNode(ctx, activeIdx++, t);
            activeMap.put(tid, node);
            ctx.activeTasks.add(node);
            ctx.remainingHours += node.estimatedHours;
        }

        for (TaskNode node : ctx.activeTasks) {
            List<String> deps = node.task.getDependencies() != null ? node.task.getDependencies() : List.of();
            for (String rawDep : deps) {
                if (rawDep == null || rawDep.isBlank()) {
                    continue;
                }
                String depId = rawDep.trim();
                if (depId.equals(node.taskId)) {
                    warnings.add(new ScheduleWarningDto(
                            "INVALID_DEPENDENCY",
                            "WARNING",
                            ctx.input.getProjectId(),
                            node.taskId,
                            "",
                            "Ignored self-dependency on task " + node.taskId + "."
                    ));
                    continue;
                }
                if (!allTasksById.containsKey(depId)) {
                    warnings.add(new ScheduleWarningDto(
                            "INVALID_DEPENDENCY",
                            "WARNING",
                            ctx.input.getProjectId(),
                            node.taskId,
                            "",
                            "Task " + node.taskId + " references unknown prerequisite " + depId + "; ignored during scheduling."
                    ));
                    continue;
                }
                if (completedIds.contains(depId)) {
                    continue;
                }
                TaskNode prereq = activeMap.get(depId);
                if (prereq != null && node.prereqs.add(prereq)) {
                    prereq.dependents.add(node);
                }
            }
        }

        detectCyclesAndComputeDownstream(ctx, warnings);
    }

    private void detectCyclesAndComputeDownstream(ProjectContext ctx, List<ScheduleWarningDto> warnings) {
        Map<TaskNode, Integer> inDegree = new HashMap<>();
        ArrayDeque<TaskNode> queue = new ArrayDeque<>();
        for (TaskNode node : ctx.activeTasks) {
            int deg = node.prereqs.size();
            inDegree.put(node, deg);
            node.remainingPrereqs = deg;
            if (deg == 0) {
                queue.add(node);
            }
        }

        Set<TaskNode> reachable = new HashSet<>();
        while (!queue.isEmpty()) {
            TaskNode cur = queue.poll();
            reachable.add(cur);
            for (TaskNode dep : cur.dependents) {
                int next = inDegree.get(dep) - 1;
                inDegree.put(dep, next);
                if (next == 0) {
                    queue.add(dep);
                }
            }
        }

        for (TaskNode node : ctx.activeTasks) {
            if (reachable.contains(node)) {
                ctx.acyclicTasks.add(node);
            } else {
                ctx.cycleBlockedTasks.add(node);
                warnings.add(new ScheduleWarningDto(
                        "DEPENDENCY_CYCLE",
                        "ERROR",
                        ctx.input.getProjectId(),
                        node.taskId,
                        "",
                        "Task " + node.taskId + " (" + node.title + ") cannot be scheduled because of a circular dependency."
                ));
            }
        }

        for (TaskNode node : ctx.acyclicTasks) {
            Set<TaskNode> visited = new HashSet<>();
            ArrayDeque<TaskNode> bfs = new ArrayDeque<>(node.dependents);
            while (!bfs.isEmpty()) {
                TaskNode next = bfs.poll();
                if (reachable.contains(next) && visited.add(next)) {
                    bfs.addAll(next.dependents);
                }
            }
            node.downstreamCount = visited.size();
            node.downstreamHours = visited.stream().mapToDouble(n -> n.estimatedHours).sum();
        }
    }

    private List<ScheduledTaskDto> allocateTasks(List<TaskNode> nodes,
                                                 LocalDate planningStart,
                                                 double dailyCapacity,
                                                 EnumSet<DayOfWeek> workingDays,
                                                 Set<LocalDate> blockedDates,
                                                 Map<LocalDate, Double> allocatedByWeek) {
        if (nodes.isEmpty()) {
            return List.of();
        }

        PriorityQueue<TaskNode> readyQueue = new PriorityQueue<>(taskComparator());
        for (TaskNode node : nodes) {
            if (node.remainingPrereqs == 0) {
                readyQueue.add(node);
            }
        }

        List<ScheduledTaskDto> scheduled = new ArrayList<>();
        LocalDate currentDay = nextWorkingDayOnOrAfter(planningStart, planningStart, workingDays, blockedDates);
        double dayUsed = 0.0;
        int executionOrder = 1;

        while (!readyQueue.isEmpty()) {
            TaskNode node = readyQueue.poll();
            List<ScheduleDayAllocationDto> dayAllocations = new ArrayList<>();
            double remainingTaskHours = node.estimatedHours;

            while (remainingTaskHours > EPS) {
                if (currentDay == null) {
                    throw new ScheduleValidationException("Unable to find available working days within planning horizon.");
                }
                double availableToday = dailyCapacity - dayUsed;
                if (availableToday <= EPS) {
                    currentDay = nextWorkingDayAfter(currentDay, planningStart, workingDays, blockedDates);
                    dayUsed = 0.0;
                    continue;
                }

                double slice = Math.min(remainingTaskHours, availableToday);
                dayUsed += slice;
                remainingTaskHours -= slice;

                dayAllocations.add(new ScheduleDayAllocationDto(currentDay.toString(), round2(slice)));
                LocalDate weekStart = weekMonday(currentDay);
                allocatedByWeek.merge(weekStart, slice, Double::sum);

                if (dailyCapacity - dayUsed <= EPS) {
                    currentDay = nextWorkingDayAfter(currentDay, planningStart, workingDays, blockedDates);
                    dayUsed = 0.0;
                }
            }

            normalizeDayAllocationsTotal(dayAllocations, node.estimatedHours);
            ScheduledTaskDto dto = toScheduledDto(node, executionOrder++, dayAllocations);
            scheduled.add(dto);
            node.projectedStart = LocalDate.parse(dto.getScheduledStart());
            node.projectedEnd = LocalDate.parse(dto.getScheduledEnd());
            node.scheduled = true;

            for (TaskNode dependent : node.dependents) {
                dependent.remainingPrereqs--;
                if (dependent.remainingPrereqs == 0) {
                    readyQueue.add(dependent);
                }
            }
        }

        return scheduled;
    }

    private void normalizeDayAllocationsTotal(List<ScheduleDayAllocationDto> allocations, double expectedTotal) {
        if (allocations.isEmpty()) {
            return;
        }
        if (allocations.size() == 1) {
            allocations.get(0).setHours(round2(expectedTotal));
            return;
        }
        double sumExceptLast = 0.0;
        for (int i = 0; i < allocations.size() - 1; i++) {
            sumExceptLast += allocations.get(i).getHours();
        }
        double adjustedLast = round2(Math.max(0.01, expectedTotal - sumExceptLast));
        allocations.get(allocations.size() - 1).setHours(adjustedLast);
    }

    private Comparator<TaskNode> taskComparator() {
        return (a, b) -> {
            int hasDeadlineCmp = Boolean.compare(a.project.deadline == null, b.project.deadline == null);
            if (hasDeadlineCmp != 0) {
                return hasDeadlineCmp;
            }
            if (a.project.deadline != null && b.project.deadline != null) {
                int deadlineCmp = a.project.deadline.compareTo(b.project.deadline);
                if (deadlineCmp != 0) {
                    return deadlineCmp;
                }
            }
            int prioCmp = Integer.compare(priorityRank(b.priority), priorityRank(a.priority));
            if (prioCmp != 0) {
                return prioCmp;
            }
            int downstreamCountCmp = Integer.compare(b.downstreamCount, a.downstreamCount);
            if (downstreamCountCmp != 0) {
                return downstreamCountCmp;
            }
            int downstreamHoursCmp = Double.compare(b.downstreamHours, a.downstreamHours);
            if (downstreamHoursCmp != 0) {
                return downstreamHoursCmp;
            }
            int projOrderCmp = Integer.compare(a.project.inputIndex, b.project.inputIndex);
            if (projOrderCmp != 0) {
                return projOrderCmp;
            }
            return Integer.compare(a.inputIndex, b.inputIndex);
        };
    }

    private List<ScheduleProjectSummary> buildProjectSummaries(List<ProjectContext> contexts,
                                                               LocalDate planningStart,
                                                               EnumSet<DayOfWeek> workingDays,
                                                               Set<LocalDate> blockedDates,
                                                               List<ScheduleWarningDto> warnings) {
        List<ScheduleProjectSummary> summaries = new ArrayList<>();
        for (ProjectContext ctx : contexts) {
            ScheduleProjectSummary s = new ScheduleProjectSummary();
            s.setProjectId(ctx.input.getProjectId());
            s.setProjectTitle(ctx.input.getProjectTitle());
            s.setExpectedDeadline(ctx.deadline != null ? ctx.deadline.toString() : "");
            s.setExcludedCompleted(ctx.excludedCompleted);
            s.setRemainingHours(round2(ctx.remainingHours));
            s.setActiveTaskCount(ctx.activeTasks.size());
            s.setScheduledTaskCount(ctx.acyclicTasks.size());
            s.setUnscheduledTaskCount(ctx.cycleBlockedTasks.size());

            if (ctx.excludedCompleted) {
                s.setProjectedStart("");
                s.setProjectedEnd("");
                s.setDeadlineStatus("COMPLETED");
                s.setDeadlineMessage("Excluded from upcoming workload (project status is Completed).");
                summaries.add(s);
                continue;
            }

            if (ctx.activeTasks.isEmpty()) {
                s.setProjectedStart("");
                s.setProjectedEnd("");
                s.setDeadlineStatus("COMPLETED");
                s.setDeadlineMessage("No incomplete tasks remaining.");
                summaries.add(s);
                continue;
            }

            LocalDate projStart = ctx.acyclicTasks.stream()
                    .map(t -> t.projectedStart)
                    .filter(d -> d != null)
                    .min(LocalDate::compareTo)
                    .orElse(null);
            LocalDate projEnd = ctx.acyclicTasks.stream()
                    .map(t -> t.projectedEnd)
                    .filter(d -> d != null)
                    .max(LocalDate::compareTo)
                    .orElse(null);

            s.setProjectedStart(projStart != null ? projStart.toString() : "");
            s.setProjectedEnd(projEnd != null ? projEnd.toString() : "");

            if (ctx.deadline == null) {
                s.setDeadlineStatus("NO_DEADLINE");
                s.setDeadlineMessage("No valid expected deadline set; queued after dated projects.");
                warnings.add(new ScheduleWarningDto(
                        "MISSING_DEADLINE",
                        "INFO",
                        ctx.input.getProjectId(),
                        "",
                        "",
                        "Project \"" + ctx.input.getProjectTitle() + "\" has no deadline and is scheduled after deadline-driven work."
                ));
                summaries.add(s);
                continue;
            }

            if (!ctx.cycleBlockedTasks.isEmpty() || projEnd == null) {
                boolean alreadyPast = ctx.deadline.isBefore(planningStart);
                s.setDeadlineStatus(alreadyPast ? "OVERDUE" : "AT_RISK");
                s.setDeadlineMessage(ctx.cycleBlockedTasks.size() + " task(s) blocked by a dependency cycle; cannot project reliable completion before " + ctx.deadline + ".");
                warnings.add(new ScheduleWarningDto(
                        "DEADLINE_AT_RISK",
                        "ERROR",
                        ctx.input.getProjectId(),
                        "",
                        "",
                        "Project \"" + ctx.input.getProjectTitle() + "\" cannot finish cleanly before " + ctx.deadline + " due to unresolved dependency cycles."
                ));
                summaries.add(s);
                continue;
            }

            int slackDays = signedWorkingDaysSlack(projEnd, ctx.deadline, workingDays, blockedDates);
            s.setSlackWorkingDays(slackDays);

            if (projEnd.isAfter(ctx.deadline)) {
                s.setDeadlineStatus("OVERDUE");
                int daysLate = Math.abs(slackDays);
                String msg = "Projected finish (" + projEnd + ") misses expected deadline (" + ctx.deadline + ") by " + daysLate + " working day(s).";
                s.setDeadlineMessage(msg);
                warnings.add(new ScheduleWarningDto(
                        "DEADLINE_MISSED",
                        "ERROR",
                        ctx.input.getProjectId(),
                        "",
                        "",
                        ctx.input.getProjectTitle() + ": " + msg
                ));
            } else if (slackDays <= 1) {
                s.setDeadlineStatus("AT_RISK");
                String msg = slackDays == 0
                        ? "Projected finish (" + projEnd + ") lands directly on deadline (" + ctx.deadline + ") with zero buffer."
                        : "Projected finish (" + projEnd + ") leaves only 1 working day before deadline (" + ctx.deadline + ").";
                s.setDeadlineMessage(msg);
                warnings.add(new ScheduleWarningDto(
                        "DEADLINE_AT_RISK",
                        "WARNING",
                        ctx.input.getProjectId(),
                        "",
                        "",
                        ctx.input.getProjectTitle() + ": " + msg
                ));
            } else {
                s.setDeadlineStatus("ON_TRACK");
                s.setDeadlineMessage("On track to finish " + projEnd + " (" + slackDays + " working day(s) before " + ctx.deadline + ").");
            }
            summaries.add(s);
        }
        return summaries;
    }

    private List<ScheduleWeekSummary> buildWeekSummaries(LocalDate planningStart,
                                                         LocalDate overallProjectedEnd,
                                                         double dailyCapacity,
                                                         EnumSet<DayOfWeek> workingDays,
                                                         Set<LocalDate> blockedDates,
                                                         Map<LocalDate, Double> allocatedByWeek,
                                                         List<ProjectContext> contexts,
                                                         List<ScheduleWarningDto> warnings) {
        LocalDate horizonEnd = overallProjectedEnd;
        for (ProjectContext ctx : contexts) {
            if (!ctx.excludedCompleted && !ctx.activeTasks.isEmpty() && ctx.deadline != null) {
                if (horizonEnd == null || ctx.deadline.isAfter(horizonEnd)) {
                    horizonEnd = ctx.deadline;
                }
            }
        }
        if (horizonEnd == null) {
            return List.of();
        }

        LocalDate firstWeekStart = weekMonday(planningStart);
        LocalDate lastWeekStart = weekMonday(horizonEnd);
        if (lastWeekStart.isBefore(firstWeekStart)) {
            lastWeekStart = firstWeekStart;
        }

        List<ScheduleWeekSummary> weeks = new ArrayList<>();
        double cumulativeCapacity = 0.0;
        LocalDate cursor = firstWeekStart;

        while (!cursor.isAfter(lastWeekStart)) {
            LocalDate weekEnd = cursor.plusDays(6);
            LocalDate countFrom = cursor.isBefore(planningStart) ? planningStart : cursor;
            int activeDays = countWorkingDaysInclusive(countFrom, weekEnd, workingDays, blockedDates);
            double weekCapacity = round2(activeDays * dailyCapacity);
            double weekAllocated = round2(allocatedByWeek.getOrDefault(cursor, 0.0));
            cumulativeCapacity = round2(cumulativeCapacity + weekCapacity);

            double demandDueByWeekEnd = 0.0;
            for (ProjectContext ctx : contexts) {
                if (!ctx.excludedCompleted && !ctx.activeTasks.isEmpty()
                        && ctx.deadline != null && !ctx.deadline.isAfter(weekEnd)) {
                    demandDueByWeekEnd += ctx.remainingHours;
                }
            }
            demandDueByWeekEnd = round2(demandDueByWeekEnd);

            boolean overloaded = (weekAllocated > weekCapacity + EPS)
                    || (demandDueByWeekEnd > cumulativeCapacity + EPS);

            ScheduleWeekSummary ws = new ScheduleWeekSummary();
            ws.setWeekStart(cursor.toString());
            ws.setWeekEnd(weekEnd.toString());
            ws.setWorkingDayCount(activeDays);
            ws.setCapacityHours(weekCapacity);
            ws.setAllocatedHours(weekAllocated);
            ws.setUtilizationPercent(weekCapacity > 0
                    ? (int) Math.round((weekAllocated / weekCapacity) * 100.0)
                    : (weekAllocated > 0 ? 100 : 0));
            ws.setDeadlineDemandHours(demandDueByWeekEnd);
            ws.setOverloaded(overloaded);

            if (overloaded) {
                double overflow = round2(Math.max(weekAllocated - weekCapacity, demandDueByWeekEnd - cumulativeCapacity));
                String reason = demandDueByWeekEnd + "h due by " + weekEnd + " exceeds " + cumulativeCapacity + "h cumulative capacity through this week (+" + overflow + "h overload).";
                ws.setOverloadReason(reason);
                warnings.add(new ScheduleWarningDto(
                        "WEEK_OVERLOADED",
                        "WARNING",
                        "",
                        "",
                        cursor.toString(),
                        "Week of " + cursor + ": " + reason
                ));
            } else {
                ws.setOverloadReason("");
            }

            if (weekAllocated > 0 || overloaded || !cursor.isAfter(lastWeekStart)) {
                weeks.add(ws);
            }
            cursor = cursor.plusWeeks(1);
        }
        return weeks;
    }

    private ScheduleResponse assembleResponse(LocalDate planningStart,
                                              double weeklyCapacity,
                                              double dailyCapacity,
                                              EnumSet<DayOfWeek> workingDaySet,
                                              Set<LocalDate> blockedDateSet,
                                              List<ScheduledTaskDto> scheduledDtos,
                                              List<TaskNode> unschedulableNodes,
                                              List<ScheduledTaskDto> allTaskDtos,
                                              List<ScheduleProjectSummary> projectSummaries,
                                              List<ScheduleWeekSummary> weekSummaries,
                                              LocalDate overallProjectedEnd,
                                              List<ScheduleWarningDto> warnings) {
        ScheduleResponse res = new ScheduleResponse();
        res.setGeneratedAt(Instant.now().toString());
        res.setPlanningStartDate(planningStart.toString());
        res.setWeeklyCapacityHours(round2(weeklyCapacity));
        res.setDailyCapacityHours(round2(dailyCapacity));
        res.setWorkingDays(formatCanonicalDays(workingDaySet));
        res.setBlockedDates(blockedDateSet.stream().map(LocalDate::toString).toList());

        double totalRemaining = scheduledDtos.stream().mapToDouble(ScheduledTaskDto::getEstimatedHours).sum()
                + unschedulableNodes.stream().mapToDouble(n -> n.estimatedHours).sum();
        res.setTotalRemainingHours(round2(totalRemaining));
        res.setScheduledTaskCount(scheduledDtos.size());
        res.setUnscheduledTaskCount(unschedulableNodes.size());
        res.setOverloadedWeekCount((int) weekSummaries.stream().filter(ScheduleWeekSummary::isOverloaded).count());
        res.setAtRiskProjectCount((int) projectSummaries.stream()
                .filter(p -> "OVERDUE".equals(p.getDeadlineStatus()) || "AT_RISK".equals(p.getDeadlineStatus()))
                .count());
        res.setProjectedCompletionDate(overallProjectedEnd != null ? overallProjectedEnd.toString() : "");
        res.setWeeks(weekSummaries);
        res.setProjectSummaries(projectSummaries);
        res.setTaskSchedules(allTaskDtos);
        res.setWarnings(warnings);
        return res;
    }

    private ScheduledTaskDto toScheduledDto(TaskNode node,
                                             int executionOrder,
                                             List<ScheduleDayAllocationDto> allocations) {
        ScheduledTaskDto dto = new ScheduledTaskDto();
        dto.setProjectId(node.project.input.getProjectId());
        dto.setTaskId(node.taskId);
        dto.setPhaseId(node.task.getPhaseId() != null ? node.task.getPhaseId() : "");
        dto.setTitle(node.title);
        dto.setPriority(node.priority);
        dto.setStatus(node.status);
        dto.setEstimatedHours(round2(node.estimatedHours));
        dto.setExecutionOrder(executionOrder);
        dto.setScheduledStart(allocations.get(0).getDate());
        dto.setScheduledEnd(allocations.get(allocations.size() - 1).getDate());
        dto.setSplitAcrossDays(allocations.size() > 1);
        dto.setSchedulable(true);
        dto.setUnschedulableReason("");
        dto.setScheduleReason(buildScheduleReason(node, allocations));
        dto.setDailyAllocations(allocations);
        return dto;
    }

    private ScheduledTaskDto toUnschedulableDto(TaskNode node) {
        ScheduledTaskDto dto = new ScheduledTaskDto();
        dto.setProjectId(node.project.input.getProjectId());
        dto.setTaskId(node.taskId);
        dto.setPhaseId(node.task.getPhaseId() != null ? node.task.getPhaseId() : "");
        dto.setTitle(node.title);
        dto.setPriority(node.priority);
        dto.setStatus(node.status);
        dto.setEstimatedHours(round2(node.estimatedHours));
        dto.setExecutionOrder(null);
        dto.setScheduledStart("");
        dto.setScheduledEnd("");
        dto.setSplitAcrossDays(false);
        dto.setSchedulable(false);
        dto.setUnschedulableReason("Blocked by circular dependency in project tasks.");
        dto.setScheduleReason("Unscheduled due to circular dependency.");
        dto.setDailyAllocations(List.of());
        return dto;
    }

    private String buildScheduleReason(TaskNode node, List<ScheduleDayAllocationDto> allocations) {
        List<String> parts = new ArrayList<>();
        if (node.project.deadline != null) {
            parts.add("Deadline " + node.project.deadline);
        } else {
            parts.add("No project deadline");
        }
        parts.add(node.priority + " priority");
        if (!node.prereqs.isEmpty()) {
            parts.add("After " + String.join(", ", node.prereqs.stream().map(p -> p.taskId).toList()));
        }
        if (node.downstreamCount > 0) {
            parts.add("Unlocks " + node.downstreamCount + " downstream task(s)");
        }
        if (allocations.size() > 1) {
            parts.add("Split across " + allocations.size() + " working days");
        }
        return String.join(" • ", parts);
    }

    private LocalDate findMaxProjectedEnd(List<ScheduledTaskDto> dtos) {
        return dtos.stream()
                .map(ScheduledTaskDto::getScheduledEnd)
                .filter(s -> s != null && !s.isBlank())
                .map(LocalDate::parse)
                .max(LocalDate::compareTo)
                .orElse(null);
    }

    private LocalDate nextWorkingDayOnOrAfter(LocalDate start,
                                              LocalDate anchor,
                                              EnumSet<DayOfWeek> workingDays,
                                              Set<LocalDate> blockedDates) {
        LocalDate cursor = start;
        LocalDate limit = anchor.plusDays(MAX_CALENDAR_DAYS);
        while (!cursor.isAfter(limit)) {
            if (workingDays.contains(cursor.getDayOfWeek()) && !blockedDates.contains(cursor)) {
                return cursor;
            }
            cursor = cursor.plusDays(1);
        }
        return null;
    }

    private LocalDate nextWorkingDayAfter(LocalDate current,
                                          LocalDate anchor,
                                          EnumSet<DayOfWeek> workingDays,
                                          Set<LocalDate> blockedDates) {
        return nextWorkingDayOnOrAfter(current.plusDays(1), anchor, workingDays, blockedDates);
    }

    private int countWorkingDaysInclusive(LocalDate start,
                                          LocalDate end,
                                          EnumSet<DayOfWeek> workingDays,
                                          Set<LocalDate> blockedDates) {
        if (end.isBefore(start)) {
            return 0;
        }
        int count = 0;
        LocalDate cursor = start;
        while (!cursor.isAfter(end)) {
            if (workingDays.contains(cursor.getDayOfWeek()) && !blockedDates.contains(cursor)) {
                count++;
            }
            cursor = cursor.plusDays(1);
        }
        return count;
    }

    private int signedWorkingDaysSlack(LocalDate projectedEnd,
                                       LocalDate deadline,
                                       EnumSet<DayOfWeek> workingDays,
                                       Set<LocalDate> blockedDates) {
        if (!projectedEnd.isAfter(deadline)) {
            return countWorkingDaysInclusive(projectedEnd.plusDays(1), deadline, workingDays, blockedDates);
        }
        return -countWorkingDaysInclusive(deadline.plusDays(1), projectedEnd, workingDays, blockedDates);
    }

    private LocalDate weekMonday(LocalDate date) {
        return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private List<String> formatCanonicalDays(EnumSet<DayOfWeek> workingDays) {
        List<String> labels = new ArrayList<>();
        for (DayOfWeek dow : MON_TO_SUN) {
            if (workingDays.contains(dow)) {
                String name = dow.name();
                labels.add(name.charAt(0) + name.substring(1, 3).toLowerCase(Locale.ROOT));
            }
        }
        return labels;
    }

    private int priorityRank(String priority) {
        if ("HIGH".equalsIgnoreCase(priority)) {
            return 3;
        }
        if ("LOW".equalsIgnoreCase(priority)) {
            return 1;
        }
        return 2;
    }

    private boolean isCompletedTask(String status) {
        return status != null && "COMPLETED".equalsIgnoreCase(status.trim());
    }

    private String normalizePriority(String priority) {
        if (priority == null) {
            return "MEDIUM";
        }
        String up = priority.trim().toUpperCase(Locale.ROOT);
        if ("HIGH".equals(up) || "MEDIUM".equals(up) || "LOW".equals(up)) {
            return up;
        }
        return "MEDIUM";
    }

    private double round2(double val) {
        return Math.round(val * 100.0) / 100.0;
    }

    private static final class ProjectContext {
        final int inputIndex;
        final ScheduleProjectInput input;
        boolean excludedCompleted;
        LocalDate deadline;
        double remainingHours;
        final List<TaskNode> activeTasks = new ArrayList<>();
        final List<TaskNode> acyclicTasks = new ArrayList<>();
        final List<TaskNode> cycleBlockedTasks = new ArrayList<>();

        ProjectContext(int inputIndex, ScheduleProjectInput input) {
            this.inputIndex = inputIndex;
            this.input = input;
        }
    }

    private final class TaskNode {
        final ProjectContext project;
        final int inputIndex;
        final ScheduleTaskInput task;
        final String taskId;
        final String title;
        final String priority;
        final String status;
        final double estimatedHours;
        final Set<TaskNode> prereqs = new LinkedHashSet<>();
        final Set<TaskNode> dependents = new LinkedHashSet<>();
        int remainingPrereqs;
        int downstreamCount;
        double downstreamHours;
        LocalDate projectedStart;
        LocalDate projectedEnd;
        boolean scheduled;

        TaskNode(ProjectContext project, int inputIndex, ScheduleTaskInput task) {
            this.project = project;
            this.inputIndex = inputIndex;
            this.task = task;
            this.taskId = task.getTaskId().trim();
            this.title = task.getTitle().trim();
            this.priority = normalizePriority(task.getPriority());
            this.status = task.getStatus() != null && !task.getStatus().isBlank()
                    ? task.getStatus().trim().toUpperCase(Locale.ROOT)
                    : "NOT_STARTED";
            this.estimatedHours = task.getEstimatedHours();
        }
    }
}
