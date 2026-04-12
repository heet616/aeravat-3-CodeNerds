package com.cortex.service;

import com.cortex.model.DeliberationCase;
import com.cortex.model.DeliberationRound;
import com.cortex.model.CortexDecision;
import com.cortex.repository.DeliberationCaseRepository;
import com.cortex.repository.DeliberationRoundRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Unit tests for DeliberationService
 * Tests round persistence, max rounds enforcement, and case state transitions
 */
@ExtendWith(MockitoExtension.class)
class DeliberationServiceTest {
    
    @Mock
    private DeliberationCaseRepository caseRepository;
    
    @Mock
    private DeliberationRoundRepository roundRepository;
    
    private DeliberationService service;
    
    @BeforeEach
    void setUp() {
        service = new DeliberationService(caseRepository, roundRepository);
    }
    
    @Test
    void testCreateCase() {
        // Given
        String patientId = "P001";
        String unifiedJson = "{\"demographics\": \"test\"}";
        int maxRounds = 3;
        
        DeliberationCase mockCase = DeliberationCase.builder()
            .id("CASE001")
            .patientId(patientId)
            .unifiedPatientJson(unifiedJson)
            .maxRounds(maxRounds)
            .build();
        
        when(caseRepository.save(any(DeliberationCase.class))).thenReturn(mockCase);
        
        // When
        DeliberationCase result = service.createCase(patientId, unifiedJson, maxRounds);
        
        // Then
        assertNotNull(result);
        assertEquals("CASE001", result.getId());
        assertEquals("P001", result.getPatientId());
        assertEquals(3, result.getMaxRounds());
        assertFalse(result.isConsensusReached());
        verify(caseRepository).save(any(DeliberationCase.class));
    }
    
    @Test
    void testSaveRound() {
        // Given
        DeliberationCase deliberationCase = DeliberationCase.builder()
            .id("CASE001")
            .patientId("P001")
            .maxRounds(3)
            .totalRounds(0)
            .build();
        
        CortexDecision mockDecision = CortexDecision.builder()
            .highestScore(0.75)
            .newScores(Map.of("CAD", 0.75, "MI", 0.60))
            .winningHypothesis("Coronary Artery Disease")
            .reasoning("Evidence suggests CAD")
            .feedbackForNextRound("Proceed with additional testing")
            .build();
        
        DeliberationRound mockRound = DeliberationRound.builder()
            .id("ROUND001")
            .roundNumber(1)
            .highestScore(0.75)
            .consensusReached(false)
            .build();
        
        when(roundRepository.save(any(DeliberationRound.class))).thenReturn(mockRound);
        when(caseRepository.save(any(DeliberationCase.class))).thenReturn(deliberationCase);
        
        // When
        DeliberationRound result = service.saveRound(deliberationCase, 1, 
            "proposal", "simulator", "inquisitor", "skeptic", mockDecision);
        
        // Then
        assertNotNull(result);
        assertEquals(1, result.getRoundNumber());
        assertEquals(0.75, result.getHighestScore());
        verify(roundRepository).save(any(DeliberationRound.class));
        verify(caseRepository).save(any(DeliberationCase.class));
    }
    
    @Test
    void testHasReachedMaxRounds_True() {
        // Given
        DeliberationCase deliberationCase = DeliberationCase.builder()
            .id("CASE001")
            .totalRounds(3)
            .maxRounds(3)
            .build();
        
        // When
        boolean result = service.hasReachedMaxRounds(deliberationCase);
        
        // Then
        assertTrue(result);
    }
    
    @Test
    void testHasReachedMaxRounds_False() {
        // Given
        DeliberationCase deliberationCase = DeliberationCase.builder()
            .id("CASE001")
            .totalRounds(2)
            .maxRounds(3)
            .build();
        
        // When
        boolean result = service.hasReachedMaxRounds(deliberationCase);
        
        // Then
        assertFalse(result);
    }
    
    @Test
    void testMarkConsensusReached() {
        // Given
        DeliberationCase deliberationCase = DeliberationCase.builder()
            .id("CASE001")
            .consensusReached(false)
            .escalatedToHuman(false)
            .build();
        
        CortexDecision mockDecision = CortexDecision.builder()
            .verdict("Treat for CAD")
            .winningHypothesis("Coronary Artery Disease")
            .highestScore(0.92)
            .newScores(Map.of("CAD", 0.92))
            .reasoning("High confidence diagnosis")
            .recommendHumanReview(false)
            .build();
        
        when(caseRepository.save(any(DeliberationCase.class))).thenReturn(deliberationCase);
        
        // When
        service.markConsensusReached(deliberationCase, mockDecision, "full transcript");
        
        // Then
        assertTrue(deliberationCase.isConsensusReached());
        assertEquals("Treat for CAD", deliberationCase.getFinalVerdict());
        assertEquals(0.92, deliberationCase.getHighestFinalScore());
        assertEquals("Coronary Artery Disease", deliberationCase.getWinningDiagnosis());
        verify(caseRepository).save(any(DeliberationCase.class));
    }
    
    @Test
    void testMarkNonConsensus() {
        // Given
        DeliberationCase deliberationCase = DeliberationCase.builder()
            .id("CASE001")
            .consensusReached(false)
            .escalatedToHuman(false)
            .build();
        
        String escalationReason = "Max rounds exhausted";
        
        when(caseRepository.save(any(DeliberationCase.class))).thenReturn(deliberationCase);
        
        // When
        service.markNonConsensus(deliberationCase, escalationReason, "full transcript");
        
        // Then
        assertFalse(deliberationCase.isConsensusReached());
        assertTrue(deliberationCase.isEscalatedToHuman());
        assertEquals(escalationReason, deliberationCase.getEscalationReason());
        verify(caseRepository).save(any(DeliberationCase.class));
    }
    
    @Test
    void testGetCaseStatistics() {
        // Given
        when(caseRepository.count()).thenReturn(100L);
        when(caseRepository.countByConsensusReached(true)).thenReturn(75L);
        when(caseRepository.findByEscalatedToHumanTrue()).thenReturn(java.util.Collections.emptyList());
        
        // When
        DeliberationService.CaseStatistics stats = service.getCaseStatistics();
        
        // Then
        assertEquals(100L, stats.getTotalCases());
        assertEquals(75L, stats.getConsensusCases());
        assertEquals(0.75, stats.getConsensusRate(), 0.01);
    }
}
