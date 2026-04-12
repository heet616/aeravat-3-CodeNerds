package com.cortex.orchestration;

import com.cortex.model.DeliberationCase;
import com.cortex.model.CaseContext;
import com.cortex.model.CortexDecision;
import com.cortex.agents.*;
import com.cortex.service.DeliberationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Unit tests for CortexOrchestrator
 * Tests deliberation loop, round limits, consensus logic, and persistence
 */
@ExtendWith(MockitoExtension.class)
class CortexOrchestratorTest {
    
    @Mock
    private ScribeAgent scribeAgent;
    
    @Mock
    private AdvocateAgent advocateAgent;
    
    @Mock
    private SimulatorAgent simulatorAgent;
    
    @Mock
    private InquisitorAgent inquisitorAgent;
    
    @Mock
    private SkepticAgent skepticAgent;
    
    @Mock
    private CortexJudgeAgent judgeAgent;
    
    @Mock
    private DeliberationService deliberationService;
    
    private CortexOrchestrator orchestrator;
    
    @BeforeEach
    void setUp() {
        orchestrator = new CortexOrchestrator(scribeAgent, advocateAgent, simulatorAgent,
                                             inquisitorAgent, skepticAgent, judgeAgent,
                                             deliberationService);
    }
    
    @Test
    void testExecuteDeliberationLoop_ConsensusReachedRound1() {
        // Given
        String patientId = "P001";
        String rawData = "Patient has chest pain";
        
        // Mock Scribe
        when(scribeAgent.processPatientData(rawData))
            .thenReturn("{\"symptom\": \"chest pain\"}");
        
        // Mock Advocate
        when(advocateAgent.generateHypothesis(anyString()))
            .thenReturn("{\"diagnosis\": \"CAD\"}");
        
        // Mock Simulator
        when(simulatorAgent.stressTestTreatment(anyString(), anyString()))
            .thenReturn("{\"safe\": true}");
        
        // Mock Inquisitor
        when(inquisitorAgent.findMissingData(anyString(), anyString()))
            .thenReturn("{\"gaps\": []}");
        
        // Mock Skeptic
        when(skepticAgent.attackLogic(anyString()))
            .thenReturn("{\"flaws\": []}");
        
        // Mock Judge - Returns high confidence (0.95) for consensus
        CortexDecision consensusDecision = CortexDecision.builder()
            .highestScore(0.95)
            .newScores(Map.of("CAD", 0.95))
            .winningHypothesis("Coronary Artery Disease")
            .verdict("Treat for CAD")
            .reasoning("Strong evidence")
            .feedbackForNextRound("")
            .recommendHumanReview(false)
            .build();
        
        when(judgeAgent.deliberate(any(CaseContext.class)))
            .thenReturn(consensusDecision);
        
        // Mock DeliberationService
        DeliberationCase mockCase = DeliberationCase.builder()
            .id("CASE001")
            .patientId(patientId)
            .maxRounds(3)
            .build();
        
        when(deliberationService.createCase(eq(patientId), anyString(), eq(3)))
            .thenReturn(mockCase);
        
        // When
        String result = orchestrator.executeDeliberationLoop(rawData, patientId);
        
        // Then
        assertNotNull(result);
        assertTrue(result.contains("CONSENSUS REACHED"));
        assertTrue(result.contains("Coronary Artery Disease"));
        
        // Verify round was persisted
        verify(deliberationService).saveRound(eq(mockCase), eq(1), anyString(), anyString(),
                                             anyString(), anyString(), any(CortexDecision.class));
        
        // Verify consensus was marked
        verify(deliberationService).markConsensusReached(eq(mockCase), any(CortexDecision.class),
                                                        anyString());
        
        // Should only call judge once (round 1 only)
        verify(judgeAgent, times(1)).deliberate(any(CaseContext.class));
    }
    
    @Test
    void testExecuteDeliberationLoop_ReachesMaxRounds() {
        // Given
        String patientId = "P001";
        String rawData = "Complex ambiguous patient case";
        
        // Mock Scribe
        when(scribeAgent.processPatientData(rawData))
            .thenReturn("{\"complex\": true}");
        
        // Mock all agents to return generic responses
        when(advocateAgent.generateHypothesis(anyString()))
            .thenReturn("{\"diagnosis\": \"unknown\"}");
        
        when(simulatorAgent.stressTestTreatment(anyString(), anyString()))
            .thenReturn("{\"risky\": true}");
        
        when(inquisitorAgent.findMissingData(anyString(), anyString()))
            .thenReturn("{\"gaps\": [\"Test A\", \"Test B\"]}");
        
        when(skepticAgent.attackLogic(anyString()))
            .thenReturn("{\"flaws\": [\"Logic issue\"]}");
        
        // Mock Judge - Returns low confidence (0.65) - no consensus
        CortexDecision noConsensusDecision = CortexDecision.builder()
            .highestScore(0.65)
            .newScores(Map.of("CAD", 0.65, "MI", 0.60))
            .winningHypothesis("Unclear")
            .verdict("Needs more investigation")
            .reasoning("Insufficient evidence")
            .feedbackForNextRound("Perform additional tests")
            .recommendHumanReview(true)
            .build();
        
        when(judgeAgent.deliberate(any(CaseContext.class)))
            .thenReturn(noConsensusDecision);
        
        // Mock DeliberationService
        DeliberationCase mockCase = DeliberationCase.builder()
            .id("CASE001")
            .patientId(patientId)
            .maxRounds(3)
            .build();
        
        when(deliberationService.createCase(eq(patientId), anyString(), eq(3)))
            .thenReturn(mockCase);
        
        // When
        String result = orchestrator.executeDeliberationLoop(rawData, patientId);
        
        // Then - Should show escalation
        assertNotNull(result);
        assertTrue(result.contains("CONSENSUS FAILED"));
        assertTrue(result.contains("exhausted"));
        
        // Verify all 3 rounds were executed
        verify(deliberationService).saveRound(eq(mockCase), eq(1), anyString(), anyString(),
                                             anyString(), anyString(), any(CortexDecision.class));
        verify(deliberationService).saveRound(eq(mockCase), eq(2), anyString(), anyString(),
                                             anyString(), anyString(), any(CortexDecision.class));
        verify(deliberationService).saveRound(eq(mockCase), eq(3), anyString(), anyString(),
                                             anyString(), anyString(), any(CortexDecision.class));
        
        // Should mark as non-consensus
        verify(deliberationService).markNonConsensus(eq(mockCase), anyString(), anyString());
        
        // Judge should be called 3 times (once per round)
        verify(judgeAgent, times(3)).deliberate(any(CaseContext.class));
    }
    
    @Test
    void testExecuteDeliberationLoop_ConsensusRound2() {
        // Given
        String patientId = "P002";
        String rawData = "Gradually becoming clearer";
        
        // Mock Scribe
        when(scribeAgent.processPatientData(rawData))
            .thenReturn("{\"data\": \"clearer\"}");
        
        // Mock agents - Agents produce same response
        when(advocateAgent.generateHypothesis(anyString()))
            .thenReturn("{\"diagnosis\": \"MI\"}");
        
        when(simulatorAgent.stressTestTreatment(anyString(), anyString()))
            .thenReturn("{\"safe\": true}");
        
        when(inquisitorAgent.findMissingData(anyString(), anyString()))
            .thenReturn("{\"minimal\": true}");
        
        when(skepticAgent.attackLogic(anyString()))
            .thenReturn("{\"no\": \"issues\"}");
        
        // Mock Judge - Low confidence round 1, then high round 2
        CortexDecision lowConfidence = CortexDecision.builder()
            .highestScore(0.72)
            .newScores(Map.of("MI", 0.72))
            .winningHypothesis("Myocardial Infarction")
            .verdict("Treat for MI")
            .reasoning("Building evidence")
            .feedbackForNextRound("Confidence improving")
            .build();
        
        CortexDecision highConfidence = CortexDecision.builder()
            .highestScore(0.91)
            .newScores(Map.of("MI", 0.91))
            .winningHypothesis("Myocardial Infarction")
            .verdict("Treat for MI")
            .reasoning("Strong evidence now")
            .feedbackForNextRound("")
            .build();
        
        when(judgeAgent.deliberate(any(CaseContext.class)))
            .thenReturn(lowConfidence)  // Round 1
            .thenReturn(highConfidence); // Round 2
        
        // Mock DeliberationService
        DeliberationCase mockCase = DeliberationCase.builder()
            .id("CASE002")
            .patientId(patientId)
            .maxRounds(3)
            .build();
        
        when(deliberationService.createCase(eq(patientId), anyString(), eq(3)))
            .thenReturn(mockCase);
        
        // When
        String result = orchestrator.executeDeliberationLoop(rawData, patientId);
        
        // Then
        assertNotNull(result);
        assertTrue(result.contains("CONSENSUS REACHED"));
        
        // Verify only 2 rounds executed (consensus on round 2)
        verify(deliberationService).saveRound(eq(mockCase), eq(1), anyString(), anyString(),
                                             anyString(), anyString(), any(CortexDecision.class));
        verify(deliberationService).saveRound(eq(mockCase), eq(2), anyString(), anyString(),
                                             anyString(), anyString(), any(CortexDecision.class));
        
        // Should NOT call saveRound for round 3
        verify(deliberationService, times(2)).saveRound(any(DeliberationCase.class), anyInt(), anyString(), anyString(),
                                                       anyString(), anyString(), any());
        
        // Judge should be called 2 times (rounds 1-2)
        verify(judgeAgent, times(2)).deliberate(any(CaseContext.class));
    }
    
    @Test
    void testRoundLimitEnforcement() {
        // This test verifies that the loop terminates at MAX_ROUNDS = 3
        // even if consensus is never reached
        
        String patientId = "P003";
        String rawData = "Test data";
        
        when(scribeAgent.processPatientData(anyString()))
            .thenReturn("{\"data\": true}");
        
        when(advocateAgent.generateHypothesis(anyString()))
            .thenReturn("{\"diagnosis\": \"test\"}");
        
        when(simulatorAgent.stressTestTreatment(anyString(), anyString()))
            .thenReturn("{\"result\": true}");
        
        when(inquisitorAgent.findMissingData(anyString(), anyString()))
            .thenReturn("{\"gaps\": true}");
        
        when(skepticAgent.attackLogic(anyString()))
            .thenReturn("{\"criticisms\": true}");
        
        // Always return low confidence
        CortexDecision noConsensus = CortexDecision.builder()
            .highestScore(0.50)
            .newScores(Map.of("Test", 0.50))
            .winningHypothesis("Test")
            .verdict("Test")
            .reasoning("Test")
            .feedbackForNextRound("Test")
            .build();
        
        when(judgeAgent.deliberate(any(CaseContext.class)))
            .thenReturn(noConsensus);
        
        DeliberationCase mockCase = DeliberationCase.builder()
            .id("CASE003")
            .patientId(patientId)
            .maxRounds(3)
            .build();
        
        when(deliberationService.createCase(anyString(), anyString(), eq(3)))
            .thenReturn(mockCase);
        
        // When
        String result = orchestrator.executeDeliberationLoop(rawData, patientId);
        
        // Then - Should have exactly 3 rounds
        verify(judgeAgent, times(3)).deliberate(any(CaseContext.class));
        verify(deliberationService).markNonConsensus(any(DeliberationCase.class), anyString(), anyString());
    }
}
