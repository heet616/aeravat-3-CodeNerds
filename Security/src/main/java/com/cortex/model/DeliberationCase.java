package com.cortex.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * DeliberationCase: Persistent storage for entire CORTEX deliberation session
 * Maps to database table for audit trail and outcome tracking
 */
@Entity
@Table(name = "deliberation_cases")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DeliberationCase {
    
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    
    @Column(nullable = false)
    private String patientId;
    
    @Column(columnDefinition = "TEXT")
    private String unifiedPatientJson;
    
    @OneToMany(mappedBy = "deliberationCase", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @Builder.Default
    private List<DeliberationRound> rounds = new ArrayList<>();
    
    @Column(nullable = false)
    private int totalRounds;
    
    @Column(nullable = false)
    @Builder.Default
    private int maxRounds = 3;
    
    private boolean consensusReached;
    
    @Column(columnDefinition = "TEXT")
    private String finalVerdict;
    
    @Column(columnDefinition = "TEXT")
    private String fullTranscript;
    
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "case_final_scores", joinColumns = @JoinColumn(name = "case_id"))
    @MapKeyColumn(name = "diagnosis")
    @Column(name = "confidence_score")
    private Map<String, Double> finalScores;
    
    private double highestFinalScore;
    
    private String winningDiagnosis;
    
    private LocalDateTime initiatedAt;
    
    private LocalDateTime concludedAt;
    
    @Column(columnDefinition = "TEXT")
    private String escalationReason;
    
    private boolean escalatedToHuman;
    
    private LocalDateTime createdAt;
    
    private LocalDateTime updatedAt;
    
    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        if (initiatedAt == null) {
            initiatedAt = LocalDateTime.now();
        }
    }
    
    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
