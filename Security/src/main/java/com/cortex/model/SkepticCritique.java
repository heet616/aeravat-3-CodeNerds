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
public class SkepticCritique {

    @JsonProperty("logical_fallacies")
    private List<String> logicalFallacies;

    @JsonProperty("cognitive_biases")
    private List<String> cognitiveBiases;

    @JsonProperty("alternative_diagnoses")
    private List<String> alternativeDiagnoses;

    @JsonProperty("severity_of_critique")
    private String severityOfCritique;

    @JsonProperty("confidence_penalty")
    private double confidencePenalty;

    @JsonProperty("most_compelling_objection")
    private String mostCompellingObjection;

    @JsonProperty("reasoning")
    private String reasoning;
}
