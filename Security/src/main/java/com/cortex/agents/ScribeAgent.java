package com.cortex.agents;

import com.cortex.model.ScribedPatientData;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.AllArgsConstructor;
import lombok.Data;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.ArrayList;
import java.util.List;

/**
 * ScribeAgent: Transforms raw clinical text into structured JSON
 * Runs once at the beginning to normalize patient data
 * Outputs: Structured JSON with demographics, vitals, labs, history
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class ScribeAgent {
    
    private final ChatClient chatClient;
    private final ObjectMapper objectMapper;
    
    /**
     * Process raw clinical text into structured JSON
     */
    public String processPatientData(String rawClinicalText) {
        return processPatientDataWithLogs(rawClinicalText).getUnifiedPatientJson();
    }

    /**
     * Process raw text and return both normalized data and request-specific scribe logs.
     */
    public ScribeResult processPatientDataWithLogs(String rawClinicalText) {
        List<String> scribeLogs = new ArrayList<>();
        String safeClinicalText = rawClinicalText == null ? "" : rawClinicalText;
        addLog(scribeLogs, "SCRIBE_START: Received clinical text length=" + safeClinicalText.length());

        // 1. Prompt update: Emphasize OMISSION over NULLS
        String promptTemplate = """
        You are the CORTEX Medical Scribe. 
        Task: Extract clinical data from the narrative into a structured JSON record.
        
        STRICT RULES:
        - If a value (vital sign, lab, demographic) is not explicitly mentioned, DO NOT include the key in the JSON.
        - DO NOT use default values like 0, 0.0, or "unknown". 
        - If the value is missing, OMIT the field entirely.
        - Use standard medical terminology for findings.
        - Output ONLY raw JSON. No markdown blocks.

        Input Narrative:
        {clinical_text}

        Output Format (Schema Reference):
        {output_schema}
        """;

        addLog(scribeLogs, "SCRIBE_PROMPT_READY: Prompt optimized for sparsity");

        ScribedPatientData normalizedPatientData;
        try {
            // We use the BeanOutputConverter to get the schema structure
            BeanOutputConverter<ScribedPatientData> converter =
                    new BeanOutputConverter<>(ScribedPatientData.class);

            normalizedPatientData = chatClient.prompt()
                    .user(u -> u.text(promptTemplate)
                            .param("output_schema", converter.getFormat())
                            .param("clinical_text", safeClinicalText))
                    .call()
                    .entity(ScribedPatientData.class);

            addLog(scribeLogs, "SCRIBE_MODEL_SUCCESS: Data extracted");

        } catch (Exception e) {
            addLog(scribeLogs, "SCRIBE_MODEL_CALL_FAILED: " + e.getMessage());
            normalizedPatientData = new ScribedPatientData(); // Empty object, no zeros
        }

        // 2. Ensure the JSON string excludes nulls/missing values
        // This prevents "age: 0" from appearing in the final string
        String normalized = serializeSparseJson(normalizedPatientData);

        addLog(scribeLogs, "SCRIBE_DONE: Sparse patient JSON generated length=" + normalized.length());

        return new ScribeResult(normalizedPatientData, normalized, scribeLogs);
    }

    // Helper to ensure Jackson ignores nulls and defaults
    private String serializeSparseJson(Object data) {
        try {
            ObjectMapper mapper = new ObjectMapper();
            mapper.setSerializationInclusion(JsonInclude.Include.NON_DEFAULT); // Excludes nulls AND zeros
            return mapper.writeValueAsString(data);
        } catch (Exception e) {
            return "{}";
        }
    }
    
    /**
     * Normalize and validate the output JSON
     */
    private ScribedPatientData normalizePatientData(ScribedPatientData patientData, List<String> scribeLogs) {
        try {
            if (patientData == null) {
                addLog(scribeLogs, "SCRIBE_NORMALIZE: Null structured response from model");
                return buildMinimalPatientData();
            }

            addLog(scribeLogs, "SCRIBE_MODEL_RESPONSE: Structured POJO received");
            addLog(scribeLogs, "SCRIBE_NORMALIZE: POJO serialization successful");
            return patientData;
        } catch (Exception e) {
            addLog(scribeLogs, "SCRIBE_NORMALIZE_FALLBACK: Failed to normalize model POJO, using minimal schema");
            log.warn("SCRIBE normalize fallback triggered: {}", e.getMessage());
            return buildMinimalPatientData();
        }
    }

    private void addLog(List<String> logs, String message) {
        logs.add(message);
        // Always print Scribe logs to server logs as requested.
        log.info("{}", message);
    }

    @Data
    @AllArgsConstructor
    public static class ScribeResult {
        private ScribedPatientData unifiedPatientData;
        private String unifiedPatientJson;
        private List<String> logs;
    }
    
    /**
     * Build a minimal valid patient JSON template
     */
    private ScribedPatientData buildMinimalPatientData() {
        return ScribedPatientData.builder()
            .demographics(java.util.Map.of("age", 0, "gender", ""))
            .vitals(java.util.Map.of("heart_rate", 0, "systolic_bp", 0, "diastolic_bp", 0))
            .labs(java.util.Map.of("troponin", 0))
            .medications(java.util.List.of())
            .allergies(java.util.List.of())
            .chiefComplaint("")
            .historyOfPresentIllness("")
            .pastMedicalHistory(java.util.Map.of("comorbidities", java.util.List.of()))
            .imaging(java.util.Map.of())
            .build();
    }

    private String toJson(ScribedPatientData data) {
        try {
            return objectMapper.writeValueAsString(data);
        } catch (Exception e) {
            return "{}";
        }
    }
}
