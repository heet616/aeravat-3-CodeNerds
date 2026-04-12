package com.cortex.agents;

import com.cortex.model.AdvocateHypothesis;
import com.cortex.model.InquisitorAudit;
import com.cortex.model.ScribedPatientData;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.List;

/**
 * InquisitorAgent: Audits the evidence for data gaps
 * Identifies critical tests that haven't been done but are needed
 * Personality: Meticulous data auditor, doesn't accept assumptions
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class InquisitorAgent {
    
    private final ChatClient chatClient;
    private final ObjectMapper objectMapper;
    
    private static final String SYSTEM_PROMPT = """
        You are Dr. Auditor, a relentless clinical data auditor.
        You are operating inside the CORTEX deliberation pipeline.
        Your job: Find the HOLES in the Advocate's argument.
        
        For each claim in the proposed diagnosis, determine:
        1. Is there ACTUAL data supporting this claim, or just assumption?
        2. What CRITICAL tests are missing that would prove/disprove the diagnosis?
        3. How much do these data gaps reduce confidence in the diagnosis?
        
        Required output fields:
        - assumed_but_unverified
        - critical_missing_tests
        - nice_to_have_data
        - credibility_impact
        - confidence_penalty
        - final_assessment
        - reasoning
        
        Output contract:
        - Return ONLY valid JSON, no markdown.
        - Match schema keys exactly; do not add extra keys.
        - Use null for unknown scalar values and [] for unknown lists.
        - confidence_penalty must be numeric in [0.0, 1.0].
        - Do not include any text before or after the JSON object.
        """;
    
    /**
     * Identify missing critical data for the proposed hypothesis
     * @param patientJson The patient data (what we know)
     * @param proposedHypothesis The proposed diagnosis
     * @return Typed data gap analysis
     */
    public InquisitorAudit findMissingData(String patientJson, AdvocateHypothesis proposedHypothesis) {
        return findMissingDataFromJson(patientJson == null ? "{}" : patientJson, proposedHypothesis);
    }

    /**
     * Identify missing critical data using typed patient data.
     */
    public InquisitorAudit findMissingData(ScribedPatientData patientData, AdvocateHypothesis proposedHypothesis) {
        return findMissingDataFromJson(toJson(patientData), proposedHypothesis);
    }

    private InquisitorAudit findMissingDataFromJson(String patientJson, AdvocateHypothesis proposedHypothesis) {
        BeanOutputConverter<InquisitorAudit> converter =
            new BeanOutputConverter<>(InquisitorAudit.class);

        String promptTemplate = SYSTEM_PROMPT + """

            Use this JSON schema exactly:
            {output_schema}
            
            Patient Data Available:
            {patient_json}
            
            Proposed Hypothesis:
            {proposed_hypothesis}
            
            Audit this diagnosis. What critical data is MISSING?
            What assumptions is the team making without evidence?
            Separate critical missing tests from nice-to-have data.
            Return ONLY JSON.""";

        try {
            InquisitorAudit audit = chatClient.prompt()
                .user(u -> u.text(promptTemplate)
                    .param("output_schema", converter.getFormat())
                    .param("patient_json", patientJson)
                    .param("proposed_hypothesis", toJson(proposedHypothesis)))
                .call()
                .entity(InquisitorAudit.class);
            return audit != null ? audit : buildFallbackResponse();
        } catch (Exception e) {
            log.warn("Inquisitor model call failed, using fallback response: {}", e.getMessage());
            return buildFallbackResponse();
        }
    }

    private InquisitorAudit buildFallbackResponse() {
        return InquisitorAudit.builder()
            .assumedButUnverified(List.of("Clinical assumptions could not be audited due to model failure"))
            .criticalMissingTests(List.of("Manual physician-led diagnostic workup required"))
            .niceToHaveData(List.of())
            .credibilityImpact("High uncertainty introduced by unavailable audit model")
            .confidencePenalty(0.70)
            .finalAssessment("Cannot validate data integrity automatically")
            .reasoning("Inquisitor stage failed because AI model was unavailable")
            .build();
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return String.valueOf(value);
        }
    }
}
