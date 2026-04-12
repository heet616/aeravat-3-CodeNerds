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
public class AdvocateHypothesis {

    @JsonProperty("diagnosis")
    private String diagnosis;

    @JsonProperty("supporting_evidence")
    private List<String> supportingEvidence;

    @JsonProperty("proposed_treatment")
    private List<String> proposedTreatment;

    @JsonProperty("confidence")
    private double confidence;

    @JsonProperty("risk_assessment")
    private String riskAssessment;

    @JsonProperty("why_not_alternatives")
    private String whyNotAlternatives;
}
