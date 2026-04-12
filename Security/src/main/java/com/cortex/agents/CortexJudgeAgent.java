package com.cortex.agents;

import com.cortex.model.CaseContext;
import com.cortex.model.CortexDecision;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.HashMap;
import java.util.Map;

/**
 * CortexJudgeAgent: The central deliberation engine
 * Reads the entire debate transcript and synthesizes all arguments
 * Uses BeanOutputConverter to force structured JSON output
 * Personality: Neutral, systematic, evidence-based clinical judge
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class CortexJudgeAgent {
    
    private final ChatClient chatClient;
    
    private static final String SYSTEM_PROMPT = """
        You are the Chief Medical Judge, a neutral arbiter of clinical evidence.
        You are operating inside the CORTEX deliberation pipeline.
        
        Your role:
        - Read the entire debate transcript
        - Evaluate the strength of each argument
        - Synthesize all perspectives (Advocate, Simulator, Inquisitor, Skeptic)
        - Update confidence scores based on evidence strength
        - Determine if consensus is reached (highest score >= 0.90)
        
        Scoring rules:
        - BOOST score if: Evidence is strong, treatment is safe, data is complete
        - PENALIZE score if: Logic is flawed, treatment is risky, data gaps exist
        - Final score: 0.0-1.0 representing your confidence in this diagnosis
        
        Required output fields:
        - new_scores with keys cardiac, gi, psych, pulmonary, rare, vascular
        - highest_score
        - winning_hypothesis
        - verdict
        - feedback_for_next_round
        - reasoning
        - recommend_human_review
        - risks_flagged
        - critical_data_gaps
        
        CRITICAL: 
        - Return ONLY valid JSON, no markdown
        - Match schema keys exactly; do not add extra keys
        - Use null for unknown scalar values and [] for unknown lists where applicable
        - Do not wrap in code blocks
        - Do not include any prefatory text like "Here is the JSON response"
        - Ensure highest_score matches the maximum value in new_scores
        - Keep all score values numeric in [0.0, 1.0]
        """;
    
    /**
     * Deliberate on the case and update scores
     * @param caseContext The current case state with transcript
     * @return CortexDecision with updated scores and verdict
     */
    public CortexDecision deliberate(CaseContext caseContext) {
        Map<String, Double> currentScores = ensureScores(caseContext.getConfidenceScores());

        // Build the full prompt with transcript
        String promptTemplate = SYSTEM_PROMPT + """
            
            === FULL DEBATE TRANSCRIPT ===
            {transcript}
            
            === CURRENT CONFIDENCE SCORES ===
            {current_scores}

            Use this JSON schema exactly:
            {output_schema}
            
            Based on this evidence, provide your deliberation and updated scores.
            If evidence is insufficient, lower confidence and recommend human review.
            Return ONLY JSON.""";
        
        // Use BeanOutputConverter to force structured output
        BeanOutputConverter<CortexDecision> converter = 
            new BeanOutputConverter<>(CortexDecision.class);
        
        try {
            CortexDecision converted = chatClient.prompt()
                .user(u -> u.text(promptTemplate)
                    .param("transcript", caseContext.getTranscript())
                    .param("current_scores", formatScores(currentScores))
                    .param("output_schema", converter.getFormat()))
                .call()
                .entity(CortexDecision.class);
            return sanitizeDecision(converted, currentScores);
        } catch (Exception e) {
            // Fallback: return a safety decision
            log.warn("Judge deliberation fallback triggered: {}", e.getMessage());
            return buildSafetyDecision(caseContext);
        }
    }
    
    /**
     * Format scores for display in prompt
     */
    private String formatScores(java.util.Map<String, Double> scores) {
        if (scores == null || scores.isEmpty()) {
            return "NO_SCORES_AVAILABLE";
        }

        StringBuilder sb = new StringBuilder();
        scores.forEach((k, v) -> sb.append(k).append(": ").append(String.format("%.2f\n", v)));
        return sb.toString();
    }
    
    /**
     * Build a conservative safety decision on parse failure
     */
    private CortexDecision buildSafetyDecision(CaseContext caseContext) {
        Map<String, Double> safeScores = ensureScores(caseContext.getConfidenceScores());

        CortexDecision decision = new CortexDecision();
        decision.setNewScores(safeScores);
        decision.setHighestScore(safeScores.values().stream().max(Double::compareTo).orElse(0.5));
        decision.setWinningHypothesis("UNDETERMINED");
        decision.setVerdict("Unable to reach consensus. Recommend human physician review.");
        decision.setFeedbackForNextRound("System encountered processing error. Escalating to human review.");
        decision.setRecommendHumanReview(true);
        decision.setReasoning("LLM output parsing failed. Safety escalation triggered.");
        return decision;
    }

    private CortexDecision sanitizeDecision(CortexDecision decision, Map<String, Double> currentScores) {
        if (decision == null) {
            return buildSafetyDecisionFromScores(currentScores);
        }

        Map<String, Double> safeScores = ensureScores(decision.getNewScores());
        if (decision.getNewScores() == null || decision.getNewScores().isEmpty()) {
            safeScores = ensureScores(currentScores);
        }

        decision.setNewScores(safeScores);

        if (decision.getHighestScore() <= 0.0d) {
            decision.setHighestScore(safeScores.values().stream().max(Double::compareTo).orElse(0.5));
        }

        if (decision.getWinningHypothesis() == null || decision.getWinningHypothesis().isBlank()) {
            String winner = safeScores.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse("UNDETERMINED");
            decision.setWinningHypothesis(winner);
        }

        if (decision.getVerdict() == null || decision.getVerdict().isBlank()) {
            decision.setVerdict("Insufficient structured judge output. Recommend clinical review.");
        }

        if (decision.getFeedbackForNextRound() == null || decision.getFeedbackForNextRound().isBlank()) {
            decision.setFeedbackForNextRound("Collect more objective diagnostics and continue deliberation.");
        }

        return decision;
    }

    private CortexDecision buildSafetyDecisionFromScores(Map<String, Double> scores) {
        CaseContext temp = new CaseContext("safety");
        temp.setConfidenceScores(ensureScores(scores));
        return buildSafetyDecision(temp);
    }

    private Map<String, Double> ensureScores(Map<String, Double> scores) {
        Map<String, Double> safe = new LinkedHashMap<>();

        for (String key : SCORE_KEYS) {
            safe.put(key, 0.5);
        }

        if (scores == null || scores.isEmpty()) {
            return safe;
        }

        for (Map.Entry<String, Double> entry : scores.entrySet()) {
            String normalized = normalizeScoreKey(entry.getKey());
            if (normalized != null) {
                safe.put(normalized, clamp(entry.getValue()));
            }
        }

        return safe;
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

    private double clamp(Double score) {
        if (score == null) {
            return 0.5;
        }
        return Math.max(0.0, Math.min(1.0, score));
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
