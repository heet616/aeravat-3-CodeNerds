package com.cortex.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ScribedPatientData {

    @JsonProperty("demographics")
    private Map<String, Object> demographics;

    @JsonProperty("vitals")
    private Map<String, Object> vitals;

    @JsonProperty("labs")
    private Map<String, Object> labs;

    @JsonProperty("medications")
    private List<String> medications;

    @JsonProperty("allergies")
    private List<String> allergies;

    @JsonProperty("chief_complaint")
    private String chiefComplaint;

    @JsonProperty("history_of_present_illness")
    private String historyOfPresentIllness;

    @JsonProperty("past_medical_history")
    private Map<String, Object> pastMedicalHistory;

    @JsonProperty("imaging")
    private Map<String, Object> imaging;
}
