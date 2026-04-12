package com.cortex.controller;

import com.cortex.orchestration.CortexOrchestrator;
import com.cortex.dto.DiagnoseRequest;
import com.cortex.dto.DiagnoseResponse;
import com.cortex.service.DebateStateService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import java.util.HashMap;
import java.util.Map;

/**
 * DiagnosisController: REST API for CORTEX deliberation system
 * 
 * Endpoint: POST /api/v1/diagnose
 * Accepts: Raw patient clinical text
 * Returns: Medical verdict and deliberation transcript
 */
@Slf4j
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class DiagnosisController {
    
    private final CortexOrchestrator orchestrator;
    private final DebateStateService debateStateService;
    
    /**
     * Main deliberation endpoint
     * POST /api/v1/diagnose
     * 
     * Request body:
     * {
     *   "patient_id": "P12345",
     *   "clinical_text": "65-year-old male with acute chest pain..."
     * }
     * 
     * Response:
     * {
     *   "success": true,
     *   "patient_id": "P12345",
     *   "verdict": "The clinical verdict...",
     *   "transcript": "Full deliberation...",
     *   "consensus_reached": true,
     *   "processing_time_ms": 12345
     * }
     */
    @PostMapping("/diagnose")
    public ResponseEntity<DiagnoseResponse> diagnose(@RequestBody DiagnoseRequest request) {
        log.info("Received diagnosis request for patient: {}", request.getPatientId());

        try {
            // Validate request
            if (request.getPatientId() == null || request.getPatientId().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(DiagnoseResponse.error("patient_id is required"));
            }
            
            if (request.getClinicalText() == null || request.getClinicalText().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(DiagnoseResponse.error("clinical_text is required"));
            }

            return executeDiagnosis(request.getPatientId(), request.getClinicalText());
            
        } catch (Exception e) {
            log.error("Error during diagnosis for patient {}: {}", 
                request.getPatientId(), e.getMessage(), e);
            
            return ResponseEntity.internalServerError()
                .body(DiagnoseResponse.error(
                    "Diagnosis failed: " + e.getMessage()
                ));
        }
    }

    /**
     * Text-only intake endpoint for long clinical narratives.
     * Accepts plain text body and routes it through the same CORTEX pipeline.
     */
    @PostMapping(value = "/diagnose/text", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<DiagnoseResponse> diagnoseFromText(
            @RequestParam(value = "patient_id", required = false) String patientId,
            @RequestBody String clinicalText) {

        String resolvedPatientId = (patientId == null || patientId.isBlank())
            ? "P-" + System.currentTimeMillis()
            : patientId;

        if (clinicalText == null || clinicalText.isBlank()) {
            return ResponseEntity.badRequest().body(DiagnoseResponse.error("text body is required"));
        }

        log.info("Received text-only diagnosis request for patient: {}", resolvedPatientId);
        return executeDiagnosis(resolvedPatientId, clinicalText);
    }
    
    /**
     * Health check endpoint
     */
    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        Map<String, String> response = new HashMap<>();
        response.put("status", "UP");
        response.put("service", "CORTEX Diagnostic Engine");
        response.put("version", "1.0.0");
        return ResponseEntity.ok(response);
    }
    
    /**
     * Extract verdict from result string
     */
    private String extractVerdict(String result) {
        try {
            int verdictIndex = result.indexOf("VERDICT:");
            if (verdictIndex > -1) {
                int endIndex = result.indexOf("\n", verdictIndex);
                if (endIndex > -1) {
                    return result.substring(verdictIndex + 8, endIndex).trim();
                }
            }
        } catch (Exception e) {
            log.warn("Could not extract verdict from result", e);
        }
        return "Verdict extraction failed";
    }

    private ResponseEntity<DiagnoseResponse> executeDiagnosis(String patientId, String clinicalText) {
        long startTime = System.currentTimeMillis();

        try {
            try {
                debateStateService.beginPatientRun(patientId, clinicalText);
            } catch (Exception beginStateError) {
                log.warn("Failed to initialize in-progress debate state: {}", beginStateError.getMessage());
            }

            CortexOrchestrator.DeliberationExecutionResult execution =
                orchestrator.executeDeliberation(clinicalText, patientId);

            try {
                debateStateService.updateFromExecution(patientId, execution);
            } catch (Exception stateError) {
                log.warn("Failed to update debate state JSON: {}", stateError.getMessage());
            }

            long processingTime = System.currentTimeMillis() - startTime;
            String verdict = execution.getVerdict() != null ? execution.getVerdict() : extractVerdict(execution.getResult());

            DiagnoseResponse response = DiagnoseResponse.success(
                patientId,
                verdict,
                execution.getResult(),
                execution.isConsensusReached(),
                processingTime,
                execution.getScribeDetails(),
                execution.getScribeLogs(),
                execution.getPipelineLogs()
            );

            log.info("Diagnosis complete for patient {} in {}ms", patientId, processingTime);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            log.error("Error during diagnosis for patient {}: {}", patientId, e.getMessage(), e);
            String friendlyError = mapAiError(e.getMessage());
            return ResponseEntity.internalServerError()
                .body(DiagnoseResponse.error("Diagnosis failed: " + friendlyError));
        }
    }

    private String mapAiError(String original) {
        if (original == null || original.isBlank()) {
            return "Unknown AI service error";
        }

        String normalized = original.toLowerCase();

        if (normalized.contains("model '") && normalized.contains("not found")) {
            return original + ". Pull the model first in Ollama, e.g. `ollama pull qwen2.5:7b-instruct`, then retry.";
        }

        if (normalized.contains("credential") || normalized.contains("permission") || normalized.contains("unauthorized")) {
            return original + ". Check GEMINI_API_KEY and GEMINI_BASE_URL for Gemini OpenAI-compatible mode.";
        }

        return original;
    }
}
