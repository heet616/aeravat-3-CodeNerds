package com.cortex.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * DiagnoseRequest: Request payload for /api/diagnose endpoint
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DiagnoseRequest {
    
    @JsonProperty("patient_id")
    private String patientId;
    
    @JsonProperty("clinical_text")
    private String clinicalText;
}
