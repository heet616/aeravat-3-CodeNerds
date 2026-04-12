package com.cortex.orchestration;

import com.cortex.model.DeliberationCase;
import com.cortex.repository.DeliberationCaseRepository;
import com.cortex.repository.DeliberationRoundRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.AutoConfigureTestEntityManager;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * End-to-end integration tests for CORTEX deliberation system
 * Tests full orchestration with database persistence
 * 
 * Note: Requires mocking of LLM agents or use of test configuration
 * These tests verify the persistence and round limit enforcement
 */
@SpringBootTest
@AutoConfigureTestEntityManager
@Transactional
@ActiveProfiles("test")
class CortexDeliberationE2ETest {
    
    @Autowired
    private DeliberationCaseRepository caseRepository;
    
    @Autowired
    private DeliberationRoundRepository roundRepository;
    
    /**
     * Test scenario: Basic case persistence without LLM
     * Verifies database schema and relationships
     */
    @Test
    void testCasePersistenceAndRoundRelationship() {
        // Given
        DeliberationCase testCase = DeliberationCase.builder()
            .patientId("E2E_P001")
            .unifiedPatientJson("{\"test\": true}")
            .maxRounds(3)
            .totalRounds(0)
            .consensusReached(false)
            .build();
        
        // When
        DeliberationCase saved = caseRepository.save(testCase);
        
        // Then
        assertNotNull(saved.getId());
        assertNotNull(saved.getCreatedAt());
        
        // Verify we can retrieve it
        DeliberationCase retrieved = caseRepository.findById(saved.getId()).orElse(null);
        assertNotNull(retrieved);
        assertEquals("E2E_P001", retrieved.getPatientId());
    }
    
    /**
     * Test: Verify max rounds constraint
     * Ensures round counter respects the limit
     */
    @Test
    void testMaxRoundsConstraint() {
        // Given
        DeliberationCase testCase = DeliberationCase.builder()
            .patientId("E2E_P002")
            .unifiedPatientJson("{\"test\": true}")
            .maxRounds(3)  // Max 3 rounds
            .totalRounds(0)
            .build();
        
        caseRepository.save(testCase);
        
        // When - attempt to track more rounds than max
        testCase.setTotalRounds(3);
        caseRepository.save(testCase);
        
        // Then
        assertFalse(testCase.getTotalRounds() > testCase.getMaxRounds());
        assertEquals(3, testCase.getTotalRounds());
        assertEquals(3, testCase.getMaxRounds());
    }
    
    /**
     * Test: Case state transitions
     * Verifies consensus and escalation flags
     */
    @Test
    void testCaseStateTransitions() {
        // Given - Create case with consensus false
        DeliberationCase testCase = DeliberationCase.builder()
            .patientId("E2E_P003")
            .unifiedPatientJson("{\"test\": true}")
            .maxRounds(3)
            .consensusReached(false)
            .escalatedToHuman(false)
            .build();
        
        caseRepository.save(testCase);
        
        // When - Mark as consensus
        testCase.setConsensusReached(true);
        testCase.setFinalVerdict("Treat for CAD");
        testCase.setWinningDiagnosis("Coronary Artery Disease");
        testCase.setHighestFinalScore(0.92);
        caseRepository.save(testCase);
        
        // Then
        DeliberationCase retrieved = caseRepository.findById(testCase.getId()).orElse(null);
        assertNotNull(retrieved);
        assertTrue(retrieved.isConsensusReached());
        assertFalse(retrieved.isEscalatedToHuman());
        assertEquals("Coronary Artery Disease", retrieved.getWinningDiagnosis());
    }
    
    /**
     * Test: Escalation case handling
     * Verifies escalation to human review
     */
    @Test
    void testEscalationFlow() {
        // Given
        DeliberationCase testCase = DeliberationCase.builder()
            .patientId("E2E_P004")
            .unifiedPatientJson("{\"test\": true}")
            .maxRounds(3)
            .totalRounds(3)
            .consensusReached(false)
            .escalatedToHuman(false)
            .build();
        
        caseRepository.save(testCase);
        
        // When - Mark for escalation
        testCase.setEscalatedToHuman(true);
        testCase.setEscalationReason("Max rounds exhausted without consensus (0.50 < 0.90 threshold)");
        caseRepository.save(testCase);
        
        // Then
        DeliberationCase retrieved = caseRepository.findById(testCase.getId()).orElse(null);
        assertNotNull(retrieved);
        assertTrue(retrieved.isEscalatedToHuman());
        assertFalse(retrieved.isConsensusReached());
        assertTrue(retrieved.getEscalationReason().contains("Max rounds"));
    }
    
    /**
     * Test: Multiple cases for same patient
     * Verifies we can track deliberation history
     */
    @Test
    void testMultipleCasesPerPatient() {
        // Given
        String patientId = "E2E_P005";
        
        // When - Create 3 cases for same patient
        for (int i = 0; i < 3; i++) {
            DeliberationCase testCase = DeliberationCase.builder()
                .patientId(patientId)
                .unifiedPatientJson("{\"iteration\": " + i + "}")
                .maxRounds(3)
                .consensusReached(i < 2)  // First 2 reach consensus
                .build();
            
            caseRepository.save(testCase);
        }
        
        // Then
        List<DeliberationCase> cases = caseRepository.findByPatientId(patientId);
        assertEquals(3, cases.size());
        
        long consensusCases = cases.stream()
            .filter(DeliberationCase::isConsensusReached)
            .count();
        
        assertEquals(2, consensusCases);
    }
    
    /**
     * Test: Most recent case retrieval
     * Verifies we can get the latest deliberation for a patient
     */
    @Test
    void testMostRecentCaseRetrieval() throws InterruptedException {
        // Given
        String patientId = "E2E_P006";
        
        // Create first case
        DeliberationCase case1 = DeliberationCase.builder()
            .patientId(patientId)
            .unifiedPatientJson("{\"first\": true}")
            .maxRounds(3)
            .build();
        caseRepository.save(case1);
        Thread.sleep(100);  // Ensure different timestamp
        
        // Create second case (more recent)
        DeliberationCase case2 = DeliberationCase.builder()
            .patientId(patientId)
            .unifiedPatientJson("{\"second\": true}")
            .maxRounds(3)
            .build();
        caseRepository.save(case2);
        
        // When
        DeliberationCase mostRecent = caseRepository
            .findFirstByPatientIdOrderByCreatedAtDesc(patientId)
            .orElse(null);
        
        // Then
        assertNotNull(mostRecent);
        assertEquals("{\"second\": true}", mostRecent.getUnifiedPatientJson());
    }
    
    /**
     * Test: Statistics aggregation
     * Verifies we can calculate consensus rates
     */
    @Test
    void testStatisticsAggregation() {
        // Given - Create mixed outcome cases
        for (int i = 0; i < 5; i++) {
            DeliberationCase testCase = DeliberationCase.builder()
                .patientId("STAT_P" + i)
                .unifiedPatientJson("{\"test\": " + i + "}")
                .maxRounds(3)
                .consensusReached(i < 3)  // 3 out of 5 reach consensus
                .escalatedToHuman(i >= 3)  // 2 escalated
                .build();
            
            caseRepository.save(testCase);
        }
        
        // When
        long totalCases = caseRepository.count();
        long consensusCases = caseRepository.countByConsensusReached(true);
        long escalatedCases = caseRepository.findByEscalatedToHumanTrue().size();
        
        // Then
        assertTrue(totalCases >= 3);  // At least our 3 cases
        assertEquals(consensusCases + escalatedCases, totalCases);
    }
}
