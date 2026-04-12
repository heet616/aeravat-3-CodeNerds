package com.cortex.dto;

import com.cortex.model.ScribedPatientData;
import java.util.Collections;
import java.util.List;

import lombok.Data;
import lombok.NoArgsConstructor;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * DiagnoseResponse: Response payload from /api/diagnose endpoint
 */
@Data
@NoArgsConstructor
public class DiagnoseResponse {
    
    @JsonProperty("success")
    private boolean success;
    
    @JsonProperty("patient_id")
    private String patientId;
    
    @JsonProperty("verdict")
    private String verdict;
    
    @JsonProperty("transcript")
    private String transcript;
    
    @JsonProperty("consensus_reached")
    private boolean consensusReached;
    
    @JsonProperty("processing_time_ms")
    private long processingTimeMs;

    @JsonProperty("scribe_details")
    private ScribedPatientData scribeDetails;

    @JsonProperty("scribe_logs")
    private List<String> scribeLogs;

    @JsonProperty("pipeline_logs")
    private List<String> pipelineLogs;
    
    @JsonProperty("error")
    private String error;
    
    public DiagnoseResponse(
            boolean success,
            String patientId,
            String verdict,
            String transcript,
            boolean consensusReached,
            long processingTimeMs) {
        this(success, patientId, verdict, transcript, consensusReached, processingTimeMs, null, Collections.emptyList(), Collections.emptyList(), null);
    }

    public DiagnoseResponse(
            boolean success,
            String patientId,
            String verdict,
            String transcript,
            boolean consensusReached,
            long processingTimeMs,
            ScribedPatientData scribeDetails,
            List<String> scribeLogs,
            List<String> pipelineLogs,
            String error) {
        this.success = success;
        this.patientId = patientId;
        this.verdict = verdict;
        this.transcript = transcript;
        this.consensusReached = consensusReached;
        this.processingTimeMs = processingTimeMs;
        this.scribeDetails = scribeDetails;
        this.scribeLogs = scribeLogs == null ? Collections.emptyList() : scribeLogs;
        this.pipelineLogs = pipelineLogs == null ? Collections.emptyList() : pipelineLogs;
        this.error = error;
    }
    
    public static DiagnoseResponse success(
            String patientId,
            String verdict,
            String transcript,
            boolean consensusReached,
            long processingTimeMs) {
        return success(patientId, verdict, transcript, consensusReached, processingTimeMs, null, Collections.emptyList());
    }

    public static DiagnoseResponse success(
            String patientId,
            String verdict,
            String transcript,
            boolean consensusReached,
            long processingTimeMs,
            ScribedPatientData scribeDetails,
            List<String> scribeLogs) {
        return success(patientId, verdict, transcript, consensusReached, processingTimeMs, scribeDetails, scribeLogs, Collections.emptyList());
    }

    public static DiagnoseResponse success(
            String patientId,
            String verdict,
            String transcript,
            boolean consensusReached,
            long processingTimeMs,
            ScribedPatientData scribeDetails,
            List<String> scribeLogs,
            List<String> pipelineLogs) {
        return new DiagnoseResponse(
            true,
            patientId,
            verdict,
            transcript,
            consensusReached,
            processingTimeMs,
            scribeDetails,
            scribeLogs,
            pipelineLogs,
            null
        );
    }
    
    public static DiagnoseResponse error(String errorMessage) {
        DiagnoseResponse response = new DiagnoseResponse();
        response.success = false;
        response.scribeLogs = Collections.emptyList();
        response.pipelineLogs = Collections.emptyList();
        response.error = errorMessage;
        return response;
    }
}
