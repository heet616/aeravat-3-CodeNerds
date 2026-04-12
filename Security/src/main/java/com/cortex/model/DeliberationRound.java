package com.cortex.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * DeliberationRound: Each round of deliberation stored persistently
 * Maps to database table for audit trail and analysis
 */
@Entity
@Table(name = "deliberation_rounds")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DeliberationRound {
    
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "case_id", nullable = false)
    private DeliberationCase deliberationCase;
    
    @Column(nullable = false)
    private int roundNumber;
    
    @Column(columnDefinition = "TEXT")
    private String advocateProposal;
    
    @Column(columnDefinition = "TEXT")
    private String simulatorAnalysis;
    
    @Column(columnDefinition = "TEXT")
    private String inquisitorAudit;
    
    @Column(columnDefinition = "TEXT")
    private String skepticCritique;
    
    @Column(columnDefinition = "TEXT")
    private String judgeDecision;
    
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "round_scores", joinColumns = @JoinColumn(name = "round_id"))
    @MapKeyColumn(name = "diagnosis")
    @Column(name = "confidence_score")
    private Map<String, Double> roundScores;
    
    private double highestScore;
    
    private String winningHypothesis;
    
    private boolean consensusReached;
    
    @Column(columnDefinition = "TEXT")
    private String feedbackForNextRound;
    
    private LocalDateTime createdAt;
    
    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
