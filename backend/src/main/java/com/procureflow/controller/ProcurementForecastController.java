package com.procureflow.controller;

import com.procureflow.service.ProcurementForecastService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/forecasting")
public class ProcurementForecastController {

    private final ProcurementForecastService forecastService;

    public ProcurementForecastController(
        ProcurementForecastService forecastService
    ) {
        this.forecastService = forecastService;
    }

    @GetMapping("/overview")
    public Map<String, Object> getOverview() {
        return forecastService.getOverview();
    }
}
