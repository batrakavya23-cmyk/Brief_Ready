package com.briefready.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "briefready.gemini.api-key=",
        "briefready.gemini.model=gemini-4-hydrogen"
})
class ScheduleControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void computesDeterministicScheduleViaEndpointWithCors() throws Exception {
        String body = """
                {
                  "planningStartDate": "2026-12-14",
                  "weeklyCapacityHours": 32,
                  "workingDays": ["Mon", "Tue", "Wed", "Thu", "Fri"],
                  "blockedDates": ["2026-12-15"],
                  "projects": [
                    {
                      "projectId": "BR-2026-0002-T4P",
                      "projectTitle": "B2B Client Portal",
                      "projectStatus": "In Progress",
                      "expectedDeadline": "2026-12-25",
                      "tasks": [
                        {
                          "taskId": "TASK_1",
                          "phaseId": "PHASE_1",
                          "title": "Map workflows",
                          "priority": "HIGH",
                          "estimatedHours": 4,
                          "status": "IN_PROGRESS",
                          "dependencies": []
                        },
                        {
                          "taskId": "TASK_2",
                          "phaseId": "PHASE_2",
                          "title": "Wireframes",
                          "priority": "HIGH",
                          "estimatedHours": 6,
                          "status": "NOT_STARTED",
                          "dependencies": ["TASK_1"]
                        }
                      ]
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/schedule/plan")
                        .header("Origin", "http://127.0.0.1:8765")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://127.0.0.1:8765"))
                .andExpect(jsonPath("$.dailyCapacityHours").value(6.4))
                .andExpect(jsonPath("$.totalRemainingHours").value(10.0))
                .andExpect(jsonPath("$.scheduledTaskCount").value(2))
                .andExpect(jsonPath("$.taskSchedules[0].taskId").value("TASK_1"))
                .andExpect(jsonPath("$.taskSchedules[1].taskId").value("TASK_2"))
                .andExpect(jsonPath("$.taskSchedules[1].splitAcrossDays").value(true));
    }

    @Test
    void handlesEmptyProjectListCleanly() throws Exception {
        String body = """
                {
                  "planningStartDate": "2026-12-14",
                  "weeklyCapacityHours": 32,
                  "workingDays": ["Mon", "Tue", "Wed", "Thu", "Fri"],
                  "blockedDates": [],
                  "projects": []
                }
                """;

        mockMvc.perform(post("/api/schedule/plan")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalRemainingHours").value(0.0))
                .andExpect(jsonPath("$.scheduledTaskCount").value(0));
    }

    @Test
    void rejectsInvalidWorkingDayInput() throws Exception {
        String body = """
                {
                  "planningStartDate": "2026-12-14",
                  "weeklyCapacityHours": 32,
                  "workingDays": ["NotADay"],
                  "blockedDates": [],
                  "projects": []
                }
                """;

        mockMvc.perform(post("/api/schedule/plan")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_SCHEDULE_INPUT"));
    }

    @Test
    void rejectsOutOfBoundsWeeklyCapacity() throws Exception {
        String body = """
                {
                  "planningStartDate": "2026-12-14",
                  "weeklyCapacityHours": 0,
                  "workingDays": ["Mon"],
                  "projects": []
                }
                """;

        mockMvc.perform(post("/api/schedule/plan")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
    }
}
