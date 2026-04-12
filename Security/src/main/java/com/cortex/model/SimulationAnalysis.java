package com.cortex.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SimulationAnalysis {

    @JsonProperty("medications_analyzed")
    private List<String> medicationsAnalyzed;

    @JsonProperty("critical_risks")
    private List<String> criticalRisks;

    @JsonProperty("absolute_contraindications")
    private List<String> absoluteContraindications;

    @JsonProperty("recommended_monitoring")
    private List<String> recommendedMonitoring;

    @JsonProperty("risk_score")
    private double riskScore;

    @JsonProperty("safe_to_proceed")
    private boolean safeToProceed;

    @JsonProperty("reasoning")
    private String reasoning;
}
