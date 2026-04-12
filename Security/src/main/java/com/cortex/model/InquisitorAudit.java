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
public class InquisitorAudit {

    @JsonProperty("assumed_but_unverified")
    private List<String> assumedButUnverified;

    @JsonProperty("critical_missing_tests")
    private List<String> criticalMissingTests;

    @JsonProperty("nice_to_have_data")
    private List<String> niceToHaveData;

    @JsonProperty("credibility_impact")
    private String credibilityImpact;

    @JsonProperty("confidence_penalty")
    private double confidencePenalty;

    @JsonProperty("final_assessment")
    private String finalAssessment;

    @JsonProperty("reasoning")
    private String reasoning;
}
