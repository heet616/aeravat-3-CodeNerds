package com.cortex.orchestration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.cortex.model.AdvocateHypothesis;
import com.cortex.model.CaseContext;
import com.cortex.model.CortexDecision;
import com.cortex.model.DeliberationCase;
import com.cortex.model.InquisitorAudit;
import com.cortex.model.ScribedPatientData;
import com.cortex.model.SimulationAnalysis;
import com.cortex.model.SkepticCritique;
import com.cortex.agents.*;
import com.cortex.service.DeliberationService;
import lombok.AllArgsConstructor;
import lombok.Data;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.*;

/**
 * CortexOrchestrator: The master orchestration engine
 * 
 * Implements the deliberation loop:
 * Round 1,2,3: {
 *   1. Advocate proposes diagnosis & treatment
 *   2. Simulator stress-tests treatment for safety
 *   3. Inquisitor audits data gaps
 *   4. Skeptic attacks logical flaws
 *   5. Judge reads full transcript, updates scores
 *   6. Check: If highest_score >= 0.90 → CONSENSUS, break
 *   7. Else: Iterate to next round
 * }
 * 
 * All rounds are persisted to database with full audit trail
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CortexOrchestrator {
    
    private static final int MAX_ROUNDS = 5;
    private static final double CONSENSUS_THRESHOLD = 0.90;
    
    private final ScribeAgent scribeAgent;
    private final AdvocateAgent advocateAgent;
    private final SimulatorAgent simulatorAgent;
    private final InquisitorAgent inquisitorAgent;
    private final SkepticAgent skepticAgent;
    private final CortexJudgeAgent judgeAgent;
    private final CortexAuditAgent auditAgent;
    private final DeliberationService deliberationService;
    private final ObjectMapper objectMapper;
    
    /**
     * Execute the complete deliberation loop
     * @param rawPatientData Raw clinical text about the patient
     * @param patientId Patient identifier
     * @return Verdict and transcript
     */
    public String executeDeliberationLoop(String rawPatientData, String patientId) {
        return executeDeliberation(rawPatientData, patientId).getResult();
    }

    /**
     * Execute complete deliberation and return structured response details.
     */
    public DeliberationExecutionResult executeDeliberation(String rawPatientData, String patientId) {
        log.info("Starting CORTEX deliberation for patient: {}", patientId);
        List<String> pipelineLogs = new ArrayList<>();
        
        // Initialize case context
        CaseContext caseContext = new CaseContext(patientId);
        auditAgent.logInput(caseContext, pipelineLogs, "SCRIBE", rawPatientData);
        
        // Phase 0: Process patient data through Scribe
        log.info("Phase 0: Scribe processing patient data...");
        ScribeAgent.ScribeResult scribeResult = scribeAgent.processPatientDataWithLogs(rawPatientData);
        ScribedPatientData unifiedPatientData = scribeResult.getUnifiedPatientData();
        String unifiedPatientJson = scribeResult.getUnifiedPatientJson();
        auditAgent.logOutput(caseContext, pipelineLogs, "SCRIBE", unifiedPatientJson);
        caseContext.setUnifiedPatientJson(unifiedPatientJson);
        caseContext.appendTranscript("SCRIBE", "Patient data unified and structured");
        caseContext.appendTranscript("SCRIBE_DETAILS", unifiedPatientJson);
        for (String scribeLog : scribeResult.getLogs()) {
            caseContext.appendTranscript("SCRIBE_LOG", scribeLog);
        }
        
        // Create persistent case record
        DeliberationCase deliberationCase = deliberationService.createCase(patientId, unifiedPatientJson, MAX_ROUNDS);
        
        int round = 0;
        
        // Main deliberation loop - respects MAX_ROUNDS limit
        while (!caseContext.isConsensusReached() && round < MAX_ROUNDS) {
            round++;
            caseContext.setCurrentRound(round);
            log.info("=== DELIBERATION ROUND {} / {} ===", round, MAX_ROUNDS);
            
            // Phase 1: Advocate proposes
            log.info("Phase 1: Advocate proposing...");
            Map<String, AdvocateHypothesis> advocateByDomain = runAdvocates(unifiedPatientData, unifiedPatientJson, caseContext, pipelineLogs);
            AdvocateHypothesis advocateProposal = choosePrimaryAdvocateProposal(advocateByDomain);
            String advocateProposalJson = toJson(advocateProposal);
            
            // Phase 2: Simulator stress-tests
            log.info("Phase 2: Simulator stress-testing...");
            String simulatorInput = "patient_json: " + unifiedPatientJson + "\nadvocate_output: " + advocateProposalJson;
            auditAgent.logInput(caseContext, pipelineLogs, "SIMULATOR", simulatorInput);
            SimulationAnalysis simResult = simulatorAgent.stressTestTreatment(unifiedPatientData, advocateProposal);
            String simResultJson = toJson(simResult);
            auditAgent.logOutput(caseContext, pipelineLogs, "SIMULATOR", simResultJson);
            caseContext.appendTranscript("SIMULATOR", simResultJson);
            
            // Phase 3: Inquisitor audits data
            log.info("Phase 3: Inquisitor auditing data...");
            String inquisitorInput = "patient_json: " + unifiedPatientJson + "\nadvocate_output: " + advocateProposalJson;
            auditAgent.logInput(caseContext, pipelineLogs, "INQUISITOR", inquisitorInput);
            InquisitorAudit inquisitorResult = inquisitorAgent.findMissingData(unifiedPatientData, advocateProposal);
            String inquisitorResultJson = toJson(inquisitorResult);
            auditAgent.logOutput(caseContext, pipelineLogs, "INQUISITOR", inquisitorResultJson);
            caseContext.appendTranscript("INQUISITOR", inquisitorResultJson);
            
            // Phase 4: Skeptic attacks logic
            log.info("Phase 4: Skeptic attacking logic...");
            auditAgent.logInput(caseContext, pipelineLogs, "SKEPTIC", advocateProposalJson);
            SkepticCritique skepticResult = skepticAgent.attackLogic(advocateProposal);
            String skepticResultJson = toJson(skepticResult);
            auditAgent.logOutput(caseContext, pipelineLogs, "SKEPTIC", skepticResultJson);
            caseContext.appendTranscript("SKEPTIC", skepticResultJson);
            
            // Phase 5: Judge deliberates
            log.info("Phase 5: Judge deliberating...");
            String judgeInput = "transcript_length=" + caseContext.getTranscript().length()
                + ", current_scores=" + ensureScores(caseContext.getConfidenceScores(), null);
            auditAgent.logInput(caseContext, pipelineLogs, "CORTEX_JUDGE", judgeInput);
            CortexDecision decision = judgeAgent.deliberate(caseContext);
            auditAgent.logOutput(caseContext, pipelineLogs, "CORTEX_JUDGE", formatDecisionForAudit(decision));

            // Harden decision against null/missing fields from model output
            Map<String, Double> safeScores = ensureScores(decision.getNewScores(), caseContext.getConfidenceScores());
            decision.setNewScores(safeScores);
            if (decision.getHighestScore() <= 0.0d) {
                decision.setHighestScore(safeScores.values().stream().max(Double::compareTo).orElse(0.5));
            }
            if (decision.getFeedbackForNextRound() == null) {
                decision.setFeedbackForNextRound("");
            }
            if (decision.getVerdict() == null) {
                decision.setVerdict("No definitive verdict generated.");
            }
            
            // PERSIST THIS ROUND
            log.info("Persisting round {} to database...", round);
            deliberationService.saveRound(deliberationCase, round, advocateProposalJson, simResultJson,
                                         inquisitorResultJson, skepticResultJson, decision);
            
            // Update case context with judge's decision
            caseContext.setConfidenceScores(safeScores);
            caseContext.appendTranscript("CORTEX_JUDGE", 
                "Judge updated scores. Highest: " + String.format("%.2f", decision.getHighestScore()));
            
            // Phase 6: Check for consensus
            log.info("Current confidence scores: {}", decision.getNewScores());
            if (decision.getHighestScore() >= CONSENSUS_THRESHOLD) {
                log.info("CONSENSUS REACHED at round {}!", round);
                caseContext.setConsensusReached(true);
                caseContext.setFinalVerdict(decision.getVerdict());
                
                // Persist consensus result
                String result = formatConsensusResult(caseContext, decision);
                deliberationService.markConsensusReached(deliberationCase, decision, caseContext.getTranscript());
                
                return new DeliberationExecutionResult(
                    result,
                    decision.getVerdict(),
                    true,
                    unifiedPatientData,
                    scribeResult.getLogs(),
                    pipelineLogs
                );
            }
            
            // If not consensus and more rounds available, append feedback
            if (round < MAX_ROUNDS) {
                log.info("No consensus yet. Appending feedback for round {}...", round + 1);
                caseContext.appendTranscript("CORTEX_FEEDBACK", decision.getFeedbackForNextRound());
            }
        }
        
        // If we exit loop without consensus
        log.warn("Max rounds ({}) exhausted without consensus", MAX_ROUNDS);
        String result = formatNonConsensusResult(caseContext);
        
        // Persist escalation
        deliberationService.markNonConsensus(deliberationCase, 
            "Exhausted max " + MAX_ROUNDS + " rounds without reaching consensus threshold of " + CONSENSUS_THRESHOLD, 
            caseContext.getTranscript());
        
        return new DeliberationExecutionResult(
            result,
            null,
            false,
            unifiedPatientData,
            scribeResult.getLogs(),
            pipelineLogs
        );
    }

    @Data
    @AllArgsConstructor
    public static class DeliberationExecutionResult {
        private String result;
        private String verdict;
        private boolean consensusReached;
        private ScribedPatientData scribeDetails;
        private List<String> scribeLogs;
        private List<String> pipelineLogs;
    }
    
    /**
     * Format consensus result
     */
    private String formatConsensusResult(CaseContext caseContext, CortexDecision decision) {
        StringBuilder result = new StringBuilder();
        result.append("\n").append("=".repeat(80)).append("\n");
        result.append("✓ CONSENSUS REACHED\n");
        result.append("=".repeat(80)).append("\n\n");
        
        result.append("FINAL DIAGNOSIS: ").append(decision.getWinningHypothesis()).append("\n");
        result.append("CONFIDENCE: ").append(String.format("%.1f%%", decision.getHighestScore() * 100)).append("\n");
        result.append("VERDICT: ").append(decision.getVerdict()).append("\n\n");
        
        result.append("REASONING:\n").append(decision.getReasoning()).append("\n\n");
        
        if (decision.isRecommendHumanReview()) {
            result.append("⚠ HUMAN REVIEW RECOMMENDED\n\n");
        }
        
        result.append("=".repeat(80)).append("\n");
        result.append("FULL DELIBERATION TRANSCRIPT\n");
        result.append("=".repeat(80)).append("\n");
        result.append(caseContext.getTranscript()).append("\n");
        
        return result.toString();
    }
    
    /**
     * Format non-consensus result (escalate to human)
     */
    private String formatNonConsensusResult(CaseContext caseContext) {
        StringBuilder result = new StringBuilder();
        result.append("\n").append("=".repeat(80)).append("\n");
        result.append("✗ CONSENSUS FAILED\n");
        result.append("=".repeat(80)).append("\n\n");
        
        result.append("Max deliberation rounds (").append(MAX_ROUNDS).append(") exhausted.\n");
        result.append("Failed to reach ").append(String.format("%.0f%%", CONSENSUS_THRESHOLD * 100))
            .append(" confidence threshold.\n\n");
        
        result.append("Final Confidence Scores:\n");
        ensureScores(caseContext.getConfidenceScores(), null).forEach((diagnosis, score) ->
            result.append(String.format("  %s: %.1f%%\n", diagnosis, score * 100))
        );
        
        result.append("\n⚠ REQUIRES HUMAN PHYSICIAN REVIEW\n\n");
        
        result.append("=".repeat(80)).append("\n");
        result.append("FULL DELIBERATION TRANSCRIPT\n");
        result.append("=".repeat(80)).append("\n");
        result.append(caseContext.getTranscript()).append("\n");
        
        return result.toString();
    }

    private Map<String, Double> ensureScores(Map<String, Double> primary, Map<String, Double> fallback) {
        Map<String, Double> safe = new LinkedHashMap<>();
        for (String key : SCORE_KEYS) {
            safe.put(key, 0.5);
        }

        Map<String, Double> source = (primary != null && !primary.isEmpty()) ? primary : fallback;
        if (source == null || source.isEmpty()) {
            return safe;
        }

        for (Map.Entry<String, Double> entry : source.entrySet()) {
            String normalized = normalizeScoreKey(entry.getKey());
            if (normalized != null) {
                double value = entry.getValue() == null ? 0.5 : entry.getValue();
                safe.put(normalized, Math.max(0.0, Math.min(1.0, value)));
            }
        }

        return safe;
    }

    private Map<String, AdvocateHypothesis> runAdvocates(
            ScribedPatientData unifiedPatientData,
            String unifiedPatientJson,
            CaseContext caseContext,
            List<String> pipelineLogs) {

        Map<String, AdvocateHypothesis> proposals = new LinkedHashMap<>();

        for (String domain : SCORE_KEYS) {
            String agentName = domain.toUpperCase(Locale.ROOT) + "_ADVOCATE";
            auditAgent.logInput(caseContext, pipelineLogs, agentName, unifiedPatientJson);

            AdvocateHypothesis hypothesis = advocateAgent.generateHypothesisForDomain(unifiedPatientData, domain);
            if (hypothesis == null) {
                continue;
            }

            proposals.put(domain, hypothesis);
            String json = toJson(hypothesis);
            auditAgent.logOutput(caseContext, pipelineLogs, agentName, json);
            caseContext.appendTranscript(agentName, json);
        }

        return proposals;
    }

    private AdvocateHypothesis choosePrimaryAdvocateProposal(Map<String, AdvocateHypothesis> proposals) {
        if (proposals == null || proposals.isEmpty()) {
            return AdvocateHypothesis.builder()
                .diagnosis("Undetermined")
                .supportingEvidence(List.of("No advocate output available"))
                .proposedTreatment(List.of("Escalate to physician review"))
                .confidence(0.0)
                .riskAssessment("Insufficient advocate data")
                .whyNotAlternatives("All advocate outputs were unavailable")
                .build();
        }

        return proposals.values().stream()
            .max(Comparator.comparingDouble(a -> a == null ? 0.0 : a.getConfidence()))
            .orElse(proposals.values().iterator().next());
    }

    private String normalizeScoreKey(String key) {
        if (key == null) {
            return null;
        }
        String value = key.trim().toLowerCase();
        if (SCORE_KEYS.contains(value)) {
            return value;
        }
        return switch (value) {
            case "cardiac_advocate" -> "cardiac";
            case "pulmonary_advocate" -> "pulmonary";
            default -> null;
        };
    }

    private String formatDecisionForAudit(CortexDecision decision) {
        if (decision == null) {
            return toJson(new JudgeAuditSnapshot("null_decision", null, 0.0, false, Map.of()));
        }

        return toJson(new JudgeAuditSnapshot(
            "ok",
            String.valueOf(decision.getWinningHypothesis()),
            decision.getHighestScore(),
            decision.isRecommendHumanReview(),
            decision.getNewScores() == null ? Map.of() : decision.getNewScores()
        ));
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return String.valueOf(value);
        }
    }

    @Data
    @AllArgsConstructor
    private static class JudgeAuditSnapshot {
        private String status;
        private String winningHypothesis;
        private double highestScore;
        private boolean recommendHumanReview;
        private Map<String, Double> newScores;
    }

    private static final List<String> SCORE_KEYS = List.of(
        "cardiac",
        "gi",
        "psych",
        "pulmonary",
        "rare",
        "vascular"
    );
}
