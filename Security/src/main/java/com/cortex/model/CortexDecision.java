package com.cortex.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Builder;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.Map;

/**
 * CortexDecision: The output of the CortexJudgeAgent
 * Structured to work with Spring AI's BeanOutputConverter
 * Contains the judge's deliberation decision with updated scores
 */
@Data
@NoArgsConstructor
@Builder
@AllArgsConstructor
public class CortexDecision {
    
    @JsonProperty("new_scores")
    private Map<String, Double> newScores;
    
    @JsonProperty("highest_score")
    private double highestScore;
    
    @JsonProperty("winning_hypothesis")
    private String winningHypothesis;
    
    @JsonProperty("feedback_for_next_round")
    private String feedbackForNextRound;
    
    @JsonProperty("verdict")
    private String verdict;
    
    @JsonProperty("reasoning")
    private String reasoning;
    
    @JsonProperty("recommend_human_review")
    private boolean recommendHumanReview;
    
    @JsonProperty("risks_flagged")
    private String risksFlagged;
    
    @JsonProperty("critical_data_gaps")
    private String criticalDataGaps;
    
    public CortexDecision(
            Map<String, Double> newScores,
            double highestScore,
            String winningHypothesis,
            String feedbackForNextRound,
            String verdict) {
        this.newScores = newScores;
        this.highestScore = highestScore;
        this.winningHypothesis = winningHypothesis;
        this.feedbackForNextRound = feedbackForNextRound;
        this.verdict = verdict;
    }
}
