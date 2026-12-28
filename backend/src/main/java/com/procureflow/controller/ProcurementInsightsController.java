
package com.procureflow.controller;

import com.procureflow.service.ProcurementInsightsService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/insights")
@CrossOrigin(origins = "*")
public class ProcurementInsightsController {

    private final ProcurementInsightsService insightsService;

    public ProcurementInsightsController(
            ProcurementInsightsService insightsService) {
        this.insightsService = insightsService;
    }

    @GetMapping("/overview")
    public Map<String, Object> getOverview() {
        return insightsService.generateInsights();
    }
}
