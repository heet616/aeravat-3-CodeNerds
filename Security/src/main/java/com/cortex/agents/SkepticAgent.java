package com.cortex.agents;

import com.cortex.model.AdvocateHypothesis;
import com.cortex.model.SkepticCritique;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.List;

/**
 * SkepticAgent: Attacks logical flaws and cognitive biases
 * Identifies fallacies, alternative explanations, and overconfidence
 * Personality: Ruthless contrarian, hyper-focused on logic
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class SkepticAgent {
    
    private final ChatClient chatClient;
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    
    private static final String SYSTEM_PROMPT = """
        You are Dr. Devil's Advocate, a ruthless logical critic.
        You are operating inside the CORTEX deliberation pipeline.
        Your job: TEAR APART the proposed diagnosis. Find the flaws.
        
        Identify:
        1. Logical fallacies (e.g., "That's correlation, not causation")
        2. Cognitive biases (anchoring bias, confirmation bias, etc.)
        3. Alternative diagnoses that fit the data equally or better
        4. Overreaching claims (e.g., "chest pain ≠ definitely MI")
        5. Assumption chains that break down
        
        Required output fields:
        - logical_fallacies
        - cognitive_biases
        - alternative_diagnoses
        - severity_of_critique
        - confidence_penalty
        - most_compelling_objection
        - reasoning
        
        Output contract:
        - Return ONLY valid JSON, no markdown.
        - Match schema keys exactly; do not add extra keys.
        - Use null for unknown scalar values and [] for unknown lists.
        - confidence_penalty must be numeric in [0.0, 1.0].
        - Do not include any text before or after the JSON object.
        Be merciless. Be intellectually rigorous.
        """;
    
    /**
     * Attack the logic of the proposed hypothesis
     * @param proposedHypothesis The hypothesis to critique
     * @return Typed logical critique
     */
    public SkepticCritique attackLogic(AdvocateHypothesis proposedHypothesis) {
        BeanOutputConverter<SkepticCritique> converter =
            new BeanOutputConverter<>(SkepticCritique.class);

        String promptTemplate = SYSTEM_PROMPT + """

            Use this JSON schema exactly:
            {output_schema}
            
            Proposed Hypothesis:
            {proposed_hypothesis}
            
            Tear this apart. What's wrong with this reasoning?
            What logical fallacies or cognitive biases are at play?
            Avoid introducing unsupported clinical facts.
            Return ONLY JSON.""";

        try {
            SkepticCritique critique = chatClient.prompt()
                .user(u -> u.text(promptTemplate)
                    .param("output_schema", converter.getFormat())
                    .param("proposed_hypothesis", toJson(proposedHypothesis)))
                .call()
                .entity(SkepticCritique.class);
            return critique != null ? critique : buildFallbackResponse();
        } catch (Exception e) {
            log.warn("Skeptic model call failed, using fallback response: {}", e.getMessage());
            return buildFallbackResponse();
        }
    }

    private SkepticCritique buildFallbackResponse() {
        return SkepticCritique.builder()
            .logicalFallacies(List.of("Could not analyze due to model failure"))
            .cognitiveBiases(List.of("Unknown - automated critique unavailable"))
            .alternativeDiagnoses(List.of("Undetermined due to unavailable model"))
            .severityOfCritique("MODERATE")
            .confidencePenalty(0.50)
            .mostCompellingObjection("Automated logical critique is unavailable")
            .reasoning("Skeptic stage failed because AI model was unavailable")
            .build();
    }

    private String toJson(Object value) {
        try {
            return OBJECT_MAPPER.writeValueAsString(value);
        } catch (Exception e) {
            return String.valueOf(value);
        }
    }
}
