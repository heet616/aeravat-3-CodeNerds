package com.cortex.agents;

import com.cortex.model.AdvocateHypothesis;
import com.cortex.model.ScribedPatientData;
import com.cortex.model.SimulationAnalysis;
import com.cortex.service.PrescriptionSafetyKnowledgeService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.List;

/**
 * SimulatorAgent: Stress-tests proposed treatments for safety
 * Checks drug interactions, contraindications, organ function impacts
 * Personality: Clinical pharmacist + pharmacovigilance expert
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class SimulatorAgent {
    
    private final ChatClient chatClient;
    private final ObjectMapper objectMapper;
    private final PrescriptionSafetyKnowledgeService prescriptionSafetyKnowledgeService;
    
    private static final String SYSTEM_PROMPT = """
        You are Dr. Simulator, a clinical pharmacokinetics and drug safety expert.
        You are operating inside the CORTEX deliberation pipeline.
        Your job: Analyze the SAFETY of a proposed treatment plan.
        
        For each proposed medication, evaluate:
        1. Drug-drug interactions (with current medications)
        2. Contraindications based on patient comorbidities
        3. Organ function constraints (renal, hepatic clearance)
        4. Dose appropriateness for age/weight
        5. Known severe adverse events
        
        Required output fields:
        - medications_analyzed
        - critical_risks
        - absolute_contraindications
        - recommended_monitoring
        - risk_score
        - safe_to_proceed
        - reasoning
        
        Output contract:
        - Return ONLY valid JSON, no markdown.
        - Match schema keys exactly; do not add extra keys.
        - Use null for unknown scalar values and [] for unknown lists.
        - risk_score must be numeric in [0.0, 1.0].
        - Treat retrieved medication-label evidence as high-priority safety context.
        - If treatment appears mismatched to diagnosis, highlight likely misuse risks and side effects.
        - Do not include any text before or after the JSON object.
        """;
    
    /**
     * Stress-test the proposed treatment
     * @param patientJson The patient data
     * @param proposedTreatment The treatment plan to analyze
     * @return Typed risk assessment
     */
    public SimulationAnalysis stressTestTreatment(String patientJson, AdvocateHypothesis proposedTreatment) {
        return stressTestTreatmentFromJson(patientJson == null ? "{}" : patientJson, proposedTreatment);
    }

    /**
     * Stress-test the proposed treatment using typed patient data.
     */
    public SimulationAnalysis stressTestTreatment(ScribedPatientData patientData, AdvocateHypothesis proposedTreatment) {
        return stressTestTreatmentFromJson(toJson(patientData), proposedTreatment);
    }

    private SimulationAnalysis stressTestTreatmentFromJson(String patientJson, AdvocateHypothesis proposedTreatment) {
        BeanOutputConverter<SimulationAnalysis> converter =
            new BeanOutputConverter<>(SimulationAnalysis.class);
        String retrievedSafetyContext = prescriptionSafetyKnowledgeService
            .retrieveForSimulation(patientJson, proposedTreatment);

        String promptTemplate = SYSTEM_PROMPT + """

            Use this JSON schema exactly:
            {output_schema}
            
            Normalized Patient Data:
            {patient_json}

            Retrieved Safety Knowledge From prescriptions_index (FAISS companion docs):
            {retrieved_safety_context}
            
            Proposed Treatment:
            {proposed_treatment}
            
            Perform a rigorous safety analysis. Would you prescribe this treatment?
            Flag any critical risks or contraindications.
            Do not infer unavailable labs or vitals.
            Return ONLY JSON.""";

        try {
            SimulationAnalysis analysis = chatClient.prompt()
                .user(u -> u.text(promptTemplate)
                    .param("output_schema", converter.getFormat())
                    .param("patient_json", patientJson)
                    .param("retrieved_safety_context", retrievedSafetyContext)
                    .param("proposed_treatment", toJson(proposedTreatment)))
                .call()
                .entity(SimulationAnalysis.class);
            return analysis != null ? analysis : buildFallbackResponse();
        } catch (Exception e) {
            log.warn("Simulator model call failed, using fallback response: {}", e.getMessage());
            return buildFallbackResponse();
        }
    }

    private SimulationAnalysis buildFallbackResponse() {
        return SimulationAnalysis.builder()
            .medicationsAnalyzed(List.of())
            .criticalRisks(List.of("Unable to compute risk due to model unavailability"))
            .absoluteContraindications(List.of())
            .recommendedMonitoring(List.of("Continuous monitoring and manual physician assessment"))
            .riskScore(0.50)
            .safeToProceed(false)
            .reasoning("Simulation stage failed because AI model was unavailable")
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
