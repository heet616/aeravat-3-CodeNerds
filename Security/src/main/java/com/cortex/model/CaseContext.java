package com.cortex.model;

import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;
import java.util.*;

/**
 * CaseContext: Holds the complete state of a deliberation loop
 * Serves as the single source of truth throughout all deliberation rounds
 */
@Data
@NoArgsConstructor
public class CaseContext {
    
    private String patientId;
    private String unifiedPatientJson;
    private StringBuilder debateTranscript;
    private Map<String, Double> confidenceScores;
    private boolean consensusReached;
    private String finalVerdict;
    private int currentRound;
    private LocalDateTime initiatedAt;
    
    public CaseContext(String patientId) {
        this.patientId = patientId;
        this.debateTranscript = new StringBuilder();
        this.confidenceScores = new HashMap<>();
        this.consensusReached = false;
        this.currentRound = 0;
        this.initiatedAt = LocalDateTime.now();
        
        // Initialize default confidence scores for specialty advocates only.
        this.confidenceScores.put("cardiac", 0.5);
        this.confidenceScores.put("gi", 0.5);
        this.confidenceScores.put("psych", 0.5);
        this.confidenceScores.put("pulmonary", 0.5);
        this.confidenceScores.put("rare", 0.5);
        this.confidenceScores.put("vascular", 0.5);
    }
    
    /**
     * Append a message to the debate transcript with timestamp
     * @param agent Name of the agent contributing
     * @param message The message/contribution
     */
    public void appendTranscript(String agent, String message) {
        LocalDateTime timestamp = LocalDateTime.now();
        String entry = String.format(
            "[%s] %s: %s\n",
            timestamp.toString(), agent, message
        );
        debateTranscript.append(entry);
    }
    
    /**
     * Get the debate transcript as string
     */
    public String getTranscript() {
        return debateTranscript.toString();
    }
    
    /**
     * Update confidence score for an agent/diagnosis
     */
    public void updateConfidenceScore(String key, Double score) {
        confidenceScores.put(key, score);
    }
    
    /**
     * Get highest confidence score among all diagnoses
     */
    public Double getHighestConfidenceScore() {
        return confidenceScores.values().stream()
            .max(Double::compare)
            .orElse(0.0);
    }
    
    /**
     * Get the diagnosis with highest confidence
     */
    public String getWinningHypothesis() {
        return confidenceScores.entrySet().stream()
            .max(Map.Entry.comparingByValue())
            .map(Map.Entry::getKey)
            .orElse(null);
    }
}
