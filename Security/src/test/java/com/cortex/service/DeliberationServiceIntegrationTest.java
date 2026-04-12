package com.cortex.service;

import com.cortex.model.DeliberationCase;
import com.cortex.model.DeliberationRound;
import com.cortex.model.CortexDecision;
import com.cortex.repository.DeliberationCaseRepository;
import com.cortex.repository.DeliberationRoundRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.Import;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Integration tests for DeliberationService with real database
 * Tests persistence, retrieval, and audit trail functionality
 */
@DataJpaTest
@Import(DeliberationService.class)
class DeliberationServiceIntegrationTest {
    
    @Autowired
    private DeliberationCaseRepository caseRepository;
    
    @Autowired
    private DeliberationRoundRepository roundRepository;
    
    @Autowired
    private DeliberationService service;
    
    @Autowired
    private TestEntityManager entityManager;
    
    private String testPatientId;
    private String testUnifiedJson;
    
    @BeforeEach
    void setUp() {
        testPatientId = "P_TEST_" + System.currentTimeMillis();
        testUnifiedJson = "{\"demographics\": {\"age\": 65}, \"vitals\": {\"bp\": \"120/80\"}}";
    }
    
    @Test
    void testCreateAndRetrieveCase() {
        // When
        DeliberationCase createdCase = service.createCase(testPatientId, testUnifiedJson, 3);
        entityManager.flush();
        
        // Then
        assertNotNull(createdCase.getId());
        
        DeliberationCase retrieved = caseRepository.findById(createdCase.getId()).orElse(null);
        assertNotNull(retrieved);
        assertEquals(testPatientId, retrieved.getPatientId());
        assertEquals(3, retrieved.getMaxRounds());
        assertFalse(retrieved.isConsensusReached());
    }
    
    @Test
    void testPersist3Rounds() {
        // Given
        DeliberationCase caseEntity = service.createCase(testPatientId, testUnifiedJson, 3);
        
        // When - Save 3 rounds
        for (int i = 1; i <= 3; i++) {
            CortexDecision decision = CortexDecision.builder()
                .highestScore(0.50 + (i * 0.1))
                .newScores(Map.of("Diagnosis" + i, 0.50 + (i * 0.1)))
                .winningHypothesis("Diagnosis " + i)
                .verdict("Verdict " + i)
                .reasoning("Reasoning " + i)
                .feedbackForNextRound("Feedback " + i)
                .build();
            
            service.saveRound(caseEntity, i, 
                "proposal_" + i, 
                "simulator_" + i, 
                "inquisitor_" + i, 
                "skeptic_" + i, 
                decision);
        }
        
        entityManager.flush();
        
        // Then
        List<DeliberationRound> rounds = roundRepository
            .findByDeliberationCaseIdOrderByRoundNumber(caseEntity.getId());
        
        assertEquals(3, rounds.size());
        
        // Verify round 1
        assertEquals(1, rounds.get(0).getRoundNumber());
        assertEquals(0.60, rounds.get(0).getHighestScore(), 0.01);
        
        // Verify round 2
        assertEquals(2, rounds.get(1).getRoundNumber());
        assertEquals(0.70, rounds.get(1).getHighestScore(), 0.01);
        
        // Verify round 3
        assertEquals(3, rounds.get(2).getRoundNumber());
        assertEquals(0.80, rounds.get(2).getHighestScore(), 0.01);
    }
    
    @Test
    void testMaxRoundsEnforcement() {
        // Given
        DeliberationCase caseEntity = service.createCase(testPatientId, testUnifiedJson, 3);
        
        // When - Save 2 rounds
        for (int i = 1; i <= 2; i++) {
            CortexDecision decision = CortexDecision.builder()
                .highestScore(0.50)
                .newScores(Map.of("Test", 0.50))
                .winningHypothesis("Test")
                .verdict("Test")
                .reasoning("Test")
                .feedbackForNextRound("Test")
                .build();
            
            service.saveRound(caseEntity, i, "p", "s", "i", "sk", decision);
        }
        
        // Then - Should not have reached max
        assertFalse(service.hasReachedMaxRounds(caseEntity));
        
        // When - Save round 3
        CortexDecision decision = CortexDecision.builder()
            .highestScore(0.50)
            .newScores(Map.of("Test", 0.50))
            .winningHypothesis("Test")
            .verdict("Test")
            .reasoning("Test")
            .feedbackForNextRound("")
            .build();
        
        service.saveRound(caseEntity, 3, "p", "s", "i", "sk", decision);
        
        // Then - Should have reached max
        assertTrue(service.hasReachedMaxRounds(caseEntity));
    }
    
    @Test
    void testConsensusMarkingAndRetrieval() {
        // Given
        DeliberationCase caseEntity = service.createCase(testPatientId, testUnifiedJson, 3);
        
        CortexDecision decision = CortexDecision.builder()
            .highestScore(0.95)
            .newScores(Map.of("CAD", 0.95))
            .winningHypothesis("Coronary Artery Disease")
            .verdict("Treat patient for CAD")
            .reasoning("Strong clinical evidence")
            .recommendHumanReview(false)
            .build();
        
        // When
        service.markConsensusReached(caseEntity, decision, "full transcript");
        entityManager.flush();
        
        // Then
        DeliberationCase retrieved = caseRepository.findById(caseEntity.getId()).orElse(null);
        assertNotNull(retrieved);
        assertTrue(retrieved.isConsensusReached());
        assertEquals("Coronary Artery Disease", retrieved.getWinningDiagnosis());
        assertEquals(0.95, retrieved.getHighestFinalScore(), 0.01);
        assertEquals("Treat patient for CAD", retrieved.getFinalVerdict());
    }
    
    @Test
    void testEscalationMarking() {
        // Given
        DeliberationCase caseEntity = service.createCase(testPatientId, testUnifiedJson, 3);
        
        // When
        service.markNonConsensus(caseEntity, "Max rounds exhausted without consensus", "transcript");
        entityManager.flush();
        
        // Then
        DeliberationCase retrieved = caseRepository.findById(caseEntity.getId()).orElse(null);
        assertNotNull(retrieved);
        assertFalse(retrieved.isConsensusReached());
        assertTrue(retrieved.isEscalatedToHuman());
        assertEquals("Max rounds exhausted without consensus", retrieved.getEscalationReason());
    }
    
    @Test
    void testFindCasesByPatient() {
        // Given
        service.createCase(testPatientId, testUnifiedJson, 3);
        entityManager.flush();
        
        // When
        List<DeliberationCase> cases = caseRepository.findByPatientId(testPatientId);
        
        // Then
        assertEquals(1, cases.size());
        assertEquals(testPatientId, cases.get(0).getPatientId());
    }
    
    @Test
    void testAuditTrailRetrieval() {
        // Given
        DeliberationCase caseEntity = service.createCase(testPatientId, testUnifiedJson, 3);
        
        // When - Create rounds with different feedback
        for (int i = 1; i <= 2; i++) {
            CortexDecision decision = CortexDecision.builder()
                .highestScore(0.50 + i * 0.1)
                .newScores(Map.of("Test", 0.50 + i * 0.1))
                .winningHypothesis("Test Diagnosis")
                .verdict("Test")
                .reasoning("Test reasoning round " + i)
                .feedbackForNextRound("Feedback for round " + (i + 1))
                .build();
            
            service.saveRound(caseEntity, i, "p", "s", "i", "sk", decision);
        }
        
        entityManager.flush();
        
        // Then
        List<DeliberationRound> auditTrail = service.getAuditTrail(caseEntity.getId());
        
        assertEquals(2, auditTrail.size());
        assertEquals(1, auditTrail.get(0).getRoundNumber());
        assertEquals(2, auditTrail.get(1).getRoundNumber());
        assertEquals("Feedback for round 2", auditTrail.get(0).getFeedbackForNextRound());
    }
    
    @Test
    void testCaseStatistics() {
        // Given - Create multiple cases with different outcomes
        DeliberationCase case1 = service.createCase("P001", testUnifiedJson, 3);
        DeliberationCase case2 = service.createCase("P002", testUnifiedJson, 3);
        DeliberationCase case3 = service.createCase("P003", testUnifiedJson, 3);
        
        // Mark some as consensus
        CortexDecision decision = CortexDecision.builder()
            .highestScore(0.91)
            .newScores(Map.of("D", 0.91))
            .winningHypothesis("Diagnosis")
            .verdict("Treat")
            .reasoning("Evidence")
            .build();
        
        service.markConsensusReached(case1, decision, "t");
        service.markConsensusReached(case2, decision, "t");
        service.markNonConsensus(case3, "Escalated", "t");
        
        entityManager.flush();
        
        // When
        DeliberationService.CaseStatistics stats = service.getCaseStatistics();
        
        // Then
        assertEquals(3, stats.getTotalCases());
        assertEquals(2, stats.getConsensusCases());
        assertEquals(1, stats.getEscalatedCases());
        assertEquals(2.0 / 3.0, stats.getConsensusRate(), 0.01);
    }
    
    @Test
    void testRoundScoresPersisted() {
        // Given
        DeliberationCase caseEntity = service.createCase(testPatientId, testUnifiedJson, 3);
        
        Map<String, Double> testScores = Map.of(
            "CAD", 0.85,
            "MI", 0.72,
            "Pericarditis", 0.45
        );
        
        CortexDecision decision = CortexDecision.builder()
            .highestScore(0.85)
            .newScores(testScores)
            .winningHypothesis("CAD")
            .verdict("Treat for CAD")
            .reasoning("Multiple risk factors")
            .feedbackForNextRound("Continue with diagnostics")
            .build();
        
        // When
        service.saveRound(caseEntity, 1, "p", "s", "i", "sk", decision);
        entityManager.flush();
        
        // Then
        DeliberationRound retrieved = roundRepository
            .findByDeliberationCaseIdOrderByRoundNumber(caseEntity.getId())
            .get(0);
        
        assertEquals(0.85, retrieved.getHighestScore());
        assertNotNull(retrieved.getRoundScores());
        assertEquals(0.85, retrieved.getRoundScores().get("CAD"), 0.01);
        assertEquals(0.72, retrieved.getRoundScores().get("MI"), 0.01);
        assertEquals(0.45, retrieved.getRoundScores().get("Pericarditis"), 0.01);
    }
}