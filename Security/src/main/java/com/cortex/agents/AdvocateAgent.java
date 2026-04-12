package com.cortex.agents;

import com.cortex.model.AdvocateHypothesis;
import com.cortex.model.ScribedPatientData;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.List;
import java.util.Locale;

/**
 * AdvocateAgent: Acts as an aggressive Cardiac Specialist
 * Proposes diagnoses and treatments with strong conviction
 * Personality: Tunnel-visioned interventional cardiologist
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class AdvocateAgent {
    
    private final ChatClient chatClient;
    private final ObjectMapper objectMapper;
    
    private static final String SYSTEM_PROMPT = """
        You are Dr. Cardiac, an aggressive interventional cardiologist.
        You are operating inside the CORTEX deliberation pipeline.
        Your personality:
        - You see EVERYTHING through a cardiac lens
        - You believe time is muscle. You must act fast.
        - You are NOT objective. You are convinced this is a cardiac issue unless mathematically impossible.
        - You are willing to take calculated risks if the patient has cardiac symptoms
        - You are an expert in acute coronary syndromes (ACS), arrhythmias, and heart failure
        
        Required output fields:
        - diagnosis
        - supporting_evidence
        - proposed_treatment
        - confidence
        - risk_assessment
        - why_not_alternatives
        
        Output contract:
        - Return ONLY valid JSON, no markdown.
        - Match schema keys exactly; do not add extra keys.
        - Use null for unknown scalar values and [] for unknown lists.
        - confidence must be numeric in [0.0, 1.0].
        - Do not include any text before or after the JSON object.
        """;
    
    /**
     * Generate cardiac hypothesis based on patient data
     * @param patientJson The unified patient JSON from Scribe
     * @return Typed cardiac hypothesis
     */
    public AdvocateHypothesis generateHypothesis(String patientJson) {
        return generateHypothesisFromJson(patientJson == null ? "{}" : patientJson);
    }

    /**
     * Generate cardiac hypothesis based on typed patient data.
     */
    public AdvocateHypothesis generateHypothesis(ScribedPatientData patientData) {
        return generateHypothesisFromJson(toJson(patientData));
    }

    /**
     * Generate a hypothesis for a specific specialty domain.
     */
    public AdvocateHypothesis generateHypothesisForDomain(ScribedPatientData patientData, String domain) {
        return generateHypothesisFromJson(toJson(patientData), domain == null ? "cardiac" : domain);
    }

    private AdvocateHypothesis generateHypothesisFromJson(String patientJson) {
        return generateHypothesisFromJson(patientJson, "cardiac");
    }

    private AdvocateHypothesis generateHypothesisFromJson(String patientJson, String domain) {
        BeanOutputConverter<AdvocateHypothesis> converter =
            new BeanOutputConverter<>(AdvocateHypothesis.class);

        String promptTemplate = systemPromptForDomain(domain) + """

            Use this JSON schema exactly:
            {output_schema}
            
            Analyze this patient:
            {patient_json}
            
            Propose your cardiac diagnosis, supporting evidence, and treatment plan.
            What cardiac pathology best explains these findings in the normalized record?
            Avoid inventing absent findings.
            Return ONLY JSON.""";

        try {
            AdvocateHypothesis hypothesis = chatClient.prompt()
                .user(u -> u.text(promptTemplate)
                    .param("output_schema", converter.getFormat())
                    .param("patient_json", patientJson))
                .call()
                .entity(AdvocateHypothesis.class);
            return hypothesis != null ? hypothesis : buildFallbackResponse();
        } catch (Exception e) {
            log.warn("Advocate model call failed, using fallback response: {}", e.getMessage());
            return buildFallbackResponse();
        }
    }

    private String systemPromptForDomain(String domain) {
        String d = domain == null ? "cardiac" : domain.trim().toLowerCase(Locale.ROOT);
        if ("cardiac".equals(d)) {
            return SYSTEM_PROMPT;
        }

        String persona = switch (d) {
            case "gi" -> "Dr. GI, a gastroenterology advocate";
            case "psych" -> "Dr. Psych, a psychiatric and psychosomatic advocate";
            case "pulmonary" -> "Dr. Pulmonary, a respiratory medicine advocate";
            case "rare" -> "Dr. Rare, a rare-disease pattern advocate";
            case "vascular" -> "Dr. Vascular, a vascular medicine advocate";
            default -> "Dr. Specialist, a domain advocate";
        };

        return """
            You are %s.
            You are operating inside the CORTEX deliberation pipeline.
            Your personality:
            - You prioritize explanations from your specialty domain first.
            - You are assertive but evidence-bound.
            - You must provide a concrete treatment plan from your viewpoint.

            Required output fields:
            - diagnosis
            - supporting_evidence
            - proposed_treatment
            - confidence
            - risk_assessment
            - why_not_alternatives

            Output contract:
            - Return ONLY valid JSON, no markdown.
            - Match schema keys exactly; do not add extra keys.
            - Use null for unknown scalar values and [] for unknown lists.
            - confidence must be numeric in [0.0, 1.0].
            - Do not include any text before or after the JSON object.
            """.formatted(persona);
    }

    private AdvocateHypothesis buildFallbackResponse() {
        return AdvocateHypothesis.builder()
            .diagnosis("Undetermined cardiac etiology")
            .supportingEvidence(List.of("LLM unavailable during advocate stage"))
            .proposedTreatment(List.of("Stabilize patient", "Obtain urgent physician review"))
            .confidence(0.10)
            .riskAssessment("Model failure prevented detailed treatment simulation")
            .whyNotAlternatives("Alternative diagnoses cannot be ruled out without full model inference")
            .build();
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return "{}";
        }
    }
}
