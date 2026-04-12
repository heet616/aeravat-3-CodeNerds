package com.cortex.service;

import com.cortex.model.DeliberationCase;
import com.cortex.model.DeliberationRound;
import com.cortex.model.CortexDecision;
import com.cortex.repository.DeliberationCaseRepository;
import com.cortex.repository.DeliberationRoundRepository;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * DeliberationService: Manages persistence of deliberation cases and rounds
 * Enforces round limits and provides audit trail
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DeliberationService {
    
    private final DeliberationCaseRepository caseRepository;
    private final DeliberationRoundRepository roundRepository;
    
    /**
     * Create a new deliberation case
     */
    public DeliberationCase createCase(String patientId, String unifiedPatientJson, int maxRounds) {
        DeliberationCase deliberationCase = DeliberationCase.builder()
            .patientId(patientId)
            .unifiedPatientJson(unifiedPatientJson)
            .totalRounds(0)
            .maxRounds(maxRounds)
            .consensusReached(false)
            .escalatedToHuman(false)
            .initiatedAt(LocalDateTime.now())
            .build();
        
        DeliberationCase saved = caseRepository.save(deliberationCase);
        log.info("Created deliberation case: {} for patient: {}", saved.getId(), patientId);
        return saved;
    }
    
    /**
     * Create and persist a new round
     */
    public DeliberationRound saveRound(DeliberationCase deliberationCase, 
                                       int roundNumber,
                                       String advocateProposal,
                                       String simulatorAnalysis,
                                       String inquisitorAudit,
                                       String skepticCritique,
                                       CortexDecision judgeDecision) {
        
        DeliberationRound round = DeliberationRound.builder()
            .deliberationCase(deliberationCase)
            .roundNumber(roundNumber)
            .advocateProposal(advocateProposal)
            .simulatorAnalysis(simulatorAnalysis)
            .inquisitorAudit(inquisitorAudit)
            .skepticCritique(skepticCritique)
            .judgeDecision(judgeDecision.getReasoning())
            .roundScores(judgeDecision.getNewScores())
            .highestScore(judgeDecision.getHighestScore())
            .winningHypothesis(judgeDecision.getWinningHypothesis())
            .consensusReached(false)
            .feedbackForNextRound(judgeDecision.getFeedbackForNextRound())
            .build();
        
        DeliberationRound saved = roundRepository.save(round);
        
        // Update case total rounds
        deliberationCase.setTotalRounds(roundNumber);
        caseRepository.save(deliberationCase);
        
        log.info("Saved round {} for case: {}", roundNumber, deliberationCase.getId());
        return saved;
    }
    
    /**
     * Check if case has reached maximum rounds
     */
    public boolean hasReachedMaxRounds(DeliberationCase deliberationCase) {
        return deliberationCase.getTotalRounds() >= deliberationCase.getMaxRounds();
    }
    
    /**
     * Mark case as consensus reached
     */
    public void markConsensusReached(DeliberationCase deliberationCase, CortexDecision decision, String fullTranscript) {
        deliberationCase.setConsensusReached(true);
        deliberationCase.setFinalVerdict(decision.getVerdict());
        deliberationCase.setFinalScores(decision.getNewScores());
        deliberationCase.setHighestFinalScore(decision.getHighestScore());
        deliberationCase.setWinningDiagnosis(decision.getWinningHypothesis());
        deliberationCase.setFullTranscript(fullTranscript);
        deliberationCase.setConcludedAt(LocalDateTime.now());
        deliberationCase.setEscalatedToHuman(decision.isRecommendHumanReview());
        
        caseRepository.save(deliberationCase);
        log.info("Marked case {} as consensus reached: {}", deliberationCase.getId(), decision.getWinningHypothesis());
    }
    
    /**
     * Mark case as non-consensus (escalate to human)
     */
    public void markNonConsensus(DeliberationCase deliberationCase, String escalationReason, String fullTranscript) {
        deliberationCase.setConsensusReached(false);
        deliberationCase.setEscalatedToHuman(true);
        deliberationCase.setEscalationReason(escalationReason);
        deliberationCase.setFullTranscript(fullTranscript);
        deliberationCase.setConcludedAt(LocalDateTime.now());
        
        caseRepository.save(deliberationCase);
        log.warn("Marked case {} as non-consensus, escalated to human", deliberationCase.getId());
    }
    
    /**
     * Get audit trail for a case
     */
    public List<DeliberationRound> getAuditTrail(String caseId) {
        return roundRepository.findByDeliberationCaseIdOrderByRoundNumber(caseId);
    }
    
    /**
     * Get case statistics
     */
    public CaseStatistics getCaseStatistics() {
        long totalCases = caseRepository.count();
        long consensusCases = caseRepository.countByConsensusReached(true);
        long escalatedCases = caseRepository.findByEscalatedToHumanTrue().size();
        
        return CaseStatistics.builder()
            .totalCases(totalCases)
            .consensusCases(consensusCases)
            .escalatedCases(escalatedCases)
            .consensusRate(totalCases > 0 ? (double) consensusCases / totalCases : 0.0)
            .build();
    }
    
    /**
     * CaseStatistics DTO
     */
    @lombok.Data
    @lombok.Builder
    public static class CaseStatistics {
        private long totalCases;
        private long consensusCases;
        private long escalatedCases;
        private double consensusRate;
    }
}
