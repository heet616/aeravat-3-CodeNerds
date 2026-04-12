package com.cortex.service;

import com.cortex.orchestration.CortexOrchestrator.DeliberationExecutionResult;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Holds frontend-ready debate state in memory and mirrors it to outputs JSON.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class DebateStateService {

    private final ObjectMapper objectMapper;

    @Value("${cortex.debate-state.path:outputs/frontend_debate_state.json}")
    private String statePath;

    @Value("${cortex.debate-scenario.path:outputs/frontend_debate_scenario.json}")
    private String scenarioPath;

    @Value("${cortex.debate-state.max-history:20}")
    private int maxHistory;

    @Value("${cortex.debate-runs.dir:outputs/patient_runs}")
    private String patientRunsDir;

    private final AtomicReference<ObjectNode> inMemoryState = new AtomicReference<>();
    private final AtomicReference<ObjectNode> inProgressScenario = new AtomicReference<>();
    private final AtomicReference<ObjectNode> lastCompletedScenario = new AtomicReference<>();
    private final AtomicReference<String> currentRunId = new AtomicReference<>(null);
    private final AtomicReference<String> currentPatientId = new AtomicReference<>(null);

    @PostConstruct
    public void initialize() {
        loadOrCreateState();
    }

    public JsonNode getCurrentState() {
        ObjectNode state = inMemoryState.get();
        if (state == null) {
            loadOrCreateState();
            state = inMemoryState.get();
        }
        return state == null ? objectMapper.createObjectNode() : state.deepCopy();
    }

    public JsonNode getCurrentScenario() {
        ObjectNode state = asObject(getCurrentState());
        return state.path("current").deepCopy();
    }

    public JsonNode getInProgressScenarioOrEmpty() {
        ObjectNode current = inProgressScenario.get();
        return current == null ? objectMapper.createObjectNode() : current.deepCopy();
    }

    public JsonNode getLastCompletedScenarioOrEmpty() {
        ObjectNode last = lastCompletedScenario.get();
        return last == null ? objectMapper.createObjectNode() : last.deepCopy();
    }

    public JsonNode beginPatientRun(String patientId, String clinicalText) {
        String safePatient = safe(patientId, "unknown");
        String runId = DateTimeFormatter.ofPattern("yyyyMMddHHmmssSSS").format(java.time.LocalDateTime.now());

        ObjectNode scenario = objectMapper.createObjectNode();
        scenario.put("id", "cx-live-" + runId);
        scenario.put("caseId", safePatient);
        scenario.put("title", "Live Deliberation for " + safePatient);
        scenario.put("caseSummary", "In progress case. Post-scribe graph will stream as the run advances.");
        scenario.put("initialPrompt", "CORTEX presiding. Debate in 3 rounds with strict uncertainty checks and evidence reconciliation.");
        scenario.put("finalDiagnosis", "Pending");

        ObjectNode diagnosisScores = objectMapper.createObjectNode();
        diagnosisScores.put("cardiac", 50);
        diagnosisScores.put("gi", 50);
        diagnosisScores.put("psych", 50);
        diagnosisScores.put("pulmonary", 50);
        diagnosisScores.put("rare", 50);
        diagnosisScores.put("vascular", 50);
        scenario.set("diagnosisScores", diagnosisScores);

        scenario.set("agents", buildAgentArray());
        scenario.set("steps", objectMapper.createArrayNode());
        scenario.set("evidence", objectMapper.createArrayNode());
        scenario.set("simulation", objectMapper.createArrayNode());
        scenario.set("infoRequests", objectMapper.createArrayNode());
        scenario.set("pastCases", objectMapper.createArrayNode());
        scenario.set("memoryUpdates", objectMapper.createArrayNode());

        ObjectNode scribeOutput = objectMapper.createObjectNode();
        scribeOutput.put("summary", "Case started. Awaiting completion.");
        scribeOutput.put("confidenceBand", "N/A");
        scribeOutput.put("rounds", 0);
        scribeOutput.put("certificate", "In progress.");
        scribeOutput.set("timeline", objectMapper.createArrayNode());
        scenario.set("scribeOutput", scribeOutput);

        currentRunId.set(runId);
        currentPatientId.set(safePatient);
        inProgressScenario.set(scenario);

        persistRunFile(safePatient, runId, "in_progress", scenario, clinicalText);
        return scenario.deepCopy();
    }

    public JsonNode updateFromExecution(String patientId, DeliberationExecutionResult execution) {
        ObjectNode next = asObject(getCurrentState());

        ObjectNode scenario = buildScenario(patientId, execution);
        ArrayNode history = next.withArray("history");
        history.add(scenario);

        int cap = Math.max(1, maxHistory);
        while (history.size() > cap) {
            history.remove(0);
        }

        next.set("current", scenario);
        next.set("graph", buildGraph(scenario));
        next.put("updatedAt", Instant.now().toString());

        persist(next);
        persistScenario(scenario);
        String runId = currentRunId.get() == null ? DateTimeFormatter.ofPattern("yyyyMMddHHmmssSSS").format(java.time.LocalDateTime.now()) : currentRunId.get();
        String safePatient = safe(currentPatientId.get(), safe(patientId, "unknown"));
        persistRunFile(safePatient, runId, "final", scenario, null);

        inProgressScenario.set(null);
        lastCompletedScenario.set(scenario.deepCopy());
        currentRunId.set(null);
        currentPatientId.set(null);

        inMemoryState.set(next);
        return next.deepCopy();
    }

    public JsonNode applyRoundEndUpdate(JsonNode payload) {
        ObjectNode next = asObject(getCurrentState());
        ObjectNode current = asObject(next.path("current")).deepCopy();

        int round = intOrDefault(payload.path("round"), Math.max(1, current.path("scribeOutput").path("rounds").asInt(1)));
        int stepNo = current.withArray("steps").size() + 1;
        String scenarioId = safe(current.path("id").asText(), "cx-live-template");

        ObjectNode step = objectMapper.createObjectNode();
        step.put("id", scenarioId + "-r" + round + "-s" + stepNo);
        step.put("round", round);
        step.put("step", stepNo);
        step.put("speaker", safe(payload.path("speaker").asText(), "CORTEX"));
        step.put("role", safe(payload.path("role").asText(), toRole(step.path("speaker").asText())));
        step.put("type", normalizeStepType(payload.path("type").asText()));
        step.put("content", safe(payload.path("content").asText(), "Round-end update submitted."));
        step.put("delayMs", intOrDefault(payload.path("delayMs"), 2000));

        copyOptionalText(payload, step, "target");
        copyOptionalText(payload, step, "memoryUpdate");
        copyOptionalText(payload, step, "simulationNote");
        copyOptionalText(payload, step, "infoRequest");
        copyOptionalText(payload, step, "scribeNote");

        copyOptionalObject(payload, step, "confidenceDelta");
        copyOptionalObject(payload, step, "diagnosisDelta");

        if (payload.has("evidence") && payload.path("evidence").isArray()) {
            step.set("evidence", payload.path("evidence").deepCopy());
        }

        current.withArray("steps").add(step);
        applyDiagnosisUpdates(current, payload);
        applyAgentConfidenceUpdates(current, payload);
        applyCaseMetaUpdates(current, payload);

        ObjectNode scribeOutput = current.with("scribeOutput");
        scribeOutput.put("rounds", Math.max(round, scribeOutput.path("rounds").asInt(0)));

        next.set("current", current);
        next.set("graph", buildGraph(current));
        next.put("updatedAt", Instant.now().toString());

        persist(next);
        persistScenario(current);
        inMemoryState.set(next);
        return current.deepCopy();
    }

    private void loadOrCreateState() {
        Path path = resolvePath();
        try {
            if (Files.exists(path) && Files.isRegularFile(path)) {
                ObjectNode existing = asObject(objectMapper.readTree(path.toFile()));
                inMemoryState.set(existing);
                return;
            }

            ObjectNode initial = buildInitialState();
            Files.createDirectories(path.getParent());
            objectMapper.writerWithDefaultPrettyPrinter().writeValue(path.toFile(), initial);
            persistScenario(asObject(initial.path("current")));
            inMemoryState.set(initial);
            log.info("Created initial debate state JSON at {}", path);
        } catch (Exception e) {
            log.warn("Failed to initialize debate state JSON: {}", e.getMessage());
            inMemoryState.set(buildInitialState());
        }
    }

    private void persist(ObjectNode state) {
        Path path = resolvePath();
        try {
            Files.createDirectories(path.getParent());
            objectMapper.writerWithDefaultPrettyPrinter().writeValue(path.toFile(), state);
        } catch (Exception e) {
            log.warn("Failed to persist debate state to {}: {}", path, e.getMessage());
        }
    }

    private void persistScenario(ObjectNode scenario) {
        Path path = resolveScenarioPath();
        try {
            Files.createDirectories(path.getParent());
            objectMapper.writerWithDefaultPrettyPrinter().writeValue(path.toFile(), scenario);
        } catch (Exception e) {
            log.warn("Failed to persist debate scenario to {}: {}", path, e.getMessage());
        }
    }

    private void persistRunFile(String patientId, String runId, String suffix, ObjectNode scenario, String clinicalText) {
        Path base = resolvePatientRunsDir()
            .resolve(sanitizeForPath(patientId))
            .normalize();

        try {
            Files.createDirectories(base);
            String fileName = runId + "_" + suffix + ".json";
            Path out = base.resolve(fileName);

            ObjectNode envelope = objectMapper.createObjectNode();
            envelope.put("patientId", patientId);
            envelope.put("runId", runId);
            envelope.put("status", suffix);
            envelope.put("updatedAt", Instant.now().toString());
            if (clinicalText != null && !clinicalText.isBlank()) {
                envelope.put("inputClinicalText", clinicalText);
            }
            envelope.set("scenario", scenario);

            objectMapper.writerWithDefaultPrettyPrinter().writeValue(out.toFile(), envelope);
        } catch (Exception e) {
            log.warn("Failed to persist patient run file for {}: {}", patientId, e.getMessage());
        }
    }

    private Path resolvePath() {
        Path configured = Paths.get(statePath);
        if (configured.isAbsolute()) {
            return configured.normalize();
        }
        return Paths.get("").toAbsolutePath().resolve(configured).normalize();
    }

    private Path resolveScenarioPath() {
        Path configured = Paths.get(scenarioPath);
        if (configured.isAbsolute()) {
            return configured.normalize();
        }
        return Paths.get("").toAbsolutePath().resolve(configured).normalize();
    }

    private Path resolvePatientRunsDir() {
        Path configured = Paths.get(patientRunsDir);
        if (configured.isAbsolute()) {
            return configured.normalize();
        }
        return Paths.get("").toAbsolutePath().resolve(configured).normalize();
    }

    private ObjectNode buildInitialState() {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("version", "1.0");
        root.put("source", "cortex-deliberation");
        root.put("updatedAt", Instant.now().toString());

        ObjectNode scenario = objectMapper.createObjectNode();
        scenario.put("id", "cx-live-template");
        scenario.put("caseId", "TEMPLATE");
        scenario.put("title", "Live CORTEX Deliberation State");
        scenario.put("caseSummary", "Graph-ready live state. This is replaced after each diagnosis run.");
        scenario.put("initialPrompt", "CORTEX presiding. Debate in 3 rounds with strict uncertainty checks and evidence reconciliation.");
        scenario.put("finalDiagnosis", "Pending");
        ObjectNode scores = objectMapper.createObjectNode();
        scores.put("Pending", 0);
        scenario.set("diagnosisScores", scores);

        ArrayNode agents = objectMapper.createArrayNode();
        agents.add(agent("CORTEX", "Orchestrator", "#0f172a", 85, "active"));
        agents.add(agent("Cardiac Advocate", "Advocate", "#ef4444", 60, "idle"));
        agents.add(agent("Simulator", "Forecaster", "#eab308", 50, "idle"));
        agents.add(agent("Inquisitor", "Info Seeker", "#06b6d4", 50, "idle"));
        agents.add(agent("Skeptic", "Challenger", "#dc2626", 50, "idle"));
        agents.add(agent("Scribe", "Court Reporter", "#22c55e", 90, "idle"));

        scenario.set("agents", agents);
        scenario.set("steps", objectMapper.createArrayNode());
        scenario.set("evidence", objectMapper.createArrayNode());
        scenario.set("simulation", objectMapper.createArrayNode());
        scenario.set("infoRequests", objectMapper.createArrayNode());
        scenario.set("pastCases", objectMapper.createArrayNode());
        scenario.set("memoryUpdates", objectMapper.createArrayNode());

        ObjectNode scribeOutput = objectMapper.createObjectNode();
        scribeOutput.put("summary", "Awaiting first deliberation run.");
        scribeOutput.put("confidenceBand", "N/A");
        scribeOutput.put("rounds", 0);
        scribeOutput.put("certificate", "No active certificate yet.");
        scribeOutput.set("timeline", objectMapper.createArrayNode());
        scenario.set("scribeOutput", scribeOutput);

        root.set("current", scenario);
        root.set("history", objectMapper.createArrayNode());
        root.set("graph", buildGraph(scenario));
        return root;
    }

    private ObjectNode buildScenario(String patientId, DeliberationExecutionResult execution) {
        ObjectNode scenario = objectMapper.createObjectNode();
        String scenarioId = "cx-live-" + System.currentTimeMillis();

        scenario.put("id", scenarioId);
        scenario.put("caseId", patientId);
        scenario.put("title", "Live Deliberation for " + patientId);
        scenario.put("caseSummary", summarizeCase(execution));
        scenario.put("initialPrompt", "CORTEX presiding. Debate in 3 rounds with strict uncertainty checks and evidence reconciliation.");
        scenario.put("finalDiagnosis", safe(execution.getVerdict(), "Undetermined"));

        ObjectNode diagnosisScores = objectMapper.createObjectNode();
        diagnosisScores.put(safe(execution.getVerdict(), "Undetermined"), execution.isConsensusReached() ? 90 : 60);
        scenario.set("diagnosisScores", diagnosisScores);

        scenario.set("agents", buildAgentArray());
        scenario.set("steps", buildSteps(scenarioId, execution.getPipelineLogs()));
        scenario.set("evidence", buildEvidence(execution.getPipelineLogs()));
        scenario.set("simulation", buildSimulation(execution.getPipelineLogs()));
        scenario.set("infoRequests", buildInfoRequests(execution.getPipelineLogs()));
        scenario.set("pastCases", objectMapper.createArrayNode());
        scenario.set("memoryUpdates", objectMapper.createArrayNode());
        scenario.set("scribeOutput", buildScribeOutput(execution));

        return scenario;
    }

    private ArrayNode buildAgentArray() {
        ArrayNode agents = objectMapper.createArrayNode();
        agents.add(agent("CORTEX", "Orchestrator", "#0f172a", 85, "active"));
        agents.add(agent("Cardiac Advocate", "Advocate", "#ef4444", 64, "active"));
        agents.add(agent("Simulator", "Forecaster", "#eab308", 52, "idle"));
        agents.add(agent("Inquisitor", "Info Seeker", "#06b6d4", 50, "idle"));
        agents.add(agent("Skeptic", "Challenger", "#dc2626", 50, "speaking"));
        agents.add(agent("Scribe", "Court Reporter", "#22c55e", 90, "idle"));
        return agents;
    }

    private ArrayNode buildSteps(String scenarioId, List<String> pipelineLogs) {
        ArrayNode steps = objectMapper.createArrayNode();
        if (pipelineLogs == null || pipelineLogs.isEmpty()) {
            return steps;
        }

        int currentRound = 1;
        int step = 1;

        for (String raw : pipelineLogs) {
            String line = raw == null ? "" : raw;
            int colon = line.indexOf(':');
            String head = colon > 0 ? line.substring(0, colon).trim() : "CORTEX_INFO";
            String body = colon > 0 ? line.substring(colon + 1).trim() : line;

            String speaker = toSpeaker(head);
            String type = toType(head);

            ObjectNode node = objectMapper.createObjectNode();
            node.put("id", scenarioId + "-r" + currentRound + "-s" + step);
            node.put("round", currentRound);
            node.put("step", step);
            node.put("speaker", speaker);
            node.put("role", toRole(speaker));
            node.put("type", type);
            node.put("content", clampText(body, 380));
            node.put("delayMs", 2000);

            if (head.toUpperCase(Locale.ROOT).startsWith("SIMULATOR")) {
                node.put("simulationNote", "Simulation update from live pipeline.");
            }
            if (head.toUpperCase(Locale.ROOT).startsWith("INQUISITOR")) {
                node.put("infoRequest", "Live data quality check recorded.");
            }
            if (head.toUpperCase(Locale.ROOT).startsWith("SCRIBE")) {
                node.put("scribeNote", "Scribe event logged in pipeline.");
            }

            steps.add(node);
            step++;

            if (head.toUpperCase(Locale.ROOT).startsWith("CORTEX_JUDGE_OUTPUT")) {
                currentRound++;
            }
        }

        return steps;
    }

    private ArrayNode buildEvidence(List<String> pipelineLogs) {
        ArrayNode evidence = objectMapper.createArrayNode();
        if (pipelineLogs == null) {
            return evidence;
        }
        int added = 0;
        for (String line : pipelineLogs) {
            if (line != null && line.toUpperCase(Locale.ROOT).contains("_ADVOCATE_OUTPUT")) {
                ObjectNode e = objectMapper.createObjectNode();
                e.put("title", "Advocate Evidence");
                e.put("detail", clampText(afterColon(line), 220));
                evidence.add(e);
                added++;
                if (added >= 3) {
                    break;
                }
            }
        }
        return evidence;
    }

    private ArrayNode buildSimulation(List<String> pipelineLogs) {
        ArrayNode simulation = objectMapper.createArrayNode();
        if (pipelineLogs == null) {
            return simulation;
        }
        for (String line : pipelineLogs) {
            if (line != null && line.toUpperCase(Locale.ROOT).startsWith("SIMULATOR_OUTPUT")) {
                ObjectNode s = objectMapper.createObjectNode();
                s.put("title", "Simulator Branch");
                s.put("detail", clampText(afterColon(line), 240));
                simulation.add(s);
            }
        }
        return simulation;
    }

    private ArrayNode buildInfoRequests(List<String> pipelineLogs) {
        ArrayNode requests = objectMapper.createArrayNode();
        if (pipelineLogs == null) {
            return requests;
        }
        for (String line : pipelineLogs) {
            if (line != null && line.toUpperCase(Locale.ROOT).startsWith("INQUISITOR_INPUT")) {
                ObjectNode req = objectMapper.createObjectNode();
                req.put("title", "Inquisitor Request");
                req.put("detail", clampText(afterColon(line), 220));
                req.put("status", "Captured");
                requests.add(req);
            }
        }
        return requests;
    }

    private ObjectNode buildScribeOutput(DeliberationExecutionResult execution) {
        ObjectNode scribe = objectMapper.createObjectNode();
        int rounds = estimateRounds(execution.getPipelineLogs());

        scribe.put("summary", safe(execution.getVerdict(), "No final verdict") + " with post-scribe pipeline trace persisted.");
        scribe.put("confidenceBand", execution.isConsensusReached() ? "85% - 95%" : "55% - 75%");
        scribe.put("rounds", rounds);
        scribe.put("certificate", execution.isConsensusReached()
            ? "Consensus certified by CORTEX with full trace."
            : "No consensus certificate. Trace stored for review.");

        ArrayNode timeline = objectMapper.createArrayNode();
        ObjectNode t1 = objectMapper.createObjectNode();
        t1.put("time", Instant.now().toString());
        t1.put("event", "Scribe normalization completed.");
        timeline.add(t1);

        ObjectNode t2 = objectMapper.createObjectNode();
        t2.put("time", Instant.now().toString());
        t2.put("event", "Post-scribe multi-agent pipeline executed.");
        timeline.add(t2);

        scribe.set("timeline", timeline);
        return scribe;
    }

    private ObjectNode buildGraph(ObjectNode scenario) {
        ObjectNode graph = objectMapper.createObjectNode();
        ArrayNode nodes = objectMapper.createArrayNode();
        ArrayNode edges = objectMapper.createArrayNode();

        Map<String, Integer> nodeIndex = new LinkedHashMap<>();
        ArrayNode agents = scenario.withArray("agents");
        for (int i = 0; i < agents.size(); i++) {
            JsonNode agent = agents.get(i);
            String name = agent.path("name").asText();
            if ("Scribe".equalsIgnoreCase(name)) {
                continue;
            }
            nodeIndex.put(name, nodeIndex.size());
            ObjectNode node = objectMapper.createObjectNode();
            node.put("id", name);
            node.put("label", name);
            node.put("role", agent.path("role").asText());
            nodes.add(node);
        }

        ArrayNode steps = scenario.withArray("steps");
        String prev = null;
        Map<String, Integer> edgeWeights = new LinkedHashMap<>();
        for (int i = 0; i < steps.size(); i++) {
            String current = steps.get(i).path("speaker").asText();
            if ("Scribe".equalsIgnoreCase(current)) {
                continue;
            }
            if (prev != null && !prev.equals(current)) {
                String key = prev + "->" + current;
                edgeWeights.put(key, edgeWeights.getOrDefault(key, 0) + 1);
            }
            prev = current;
        }

        for (Map.Entry<String, Integer> entry : edgeWeights.entrySet()) {
            String[] parts = entry.getKey().split("->", 2);
            if (parts.length != 2) {
                continue;
            }
            ObjectNode edge = objectMapper.createObjectNode();
            edge.put("from", parts[0]);
            edge.put("to", parts[1]);
            edge.put("weight", entry.getValue());
            edge.put("label", "post-scribe flow");
            edges.add(edge);
        }

        graph.set("nodes", nodes);
        graph.set("edges", edges);
        graph.put("note", "Graph excludes Scribe and focuses on post-scribe transitions.");
        return graph;
    }

    private ObjectNode agent(String name, String role, String color, int confidence, String status) {
        ObjectNode a = objectMapper.createObjectNode();
        a.put("name", name);
        a.put("role", role);
        a.put("color", color);
        a.put("confidence", confidence);
        a.put("status", status);
        return a;
    }

    private String toSpeaker(String token) {
        String head = token.toUpperCase(Locale.ROOT);
        if (head.startsWith("CARDIAC_ADVOCATE")) {
            return "Cardiac Advocate";
        }
        if (head.startsWith("SIMULATOR")) {
            return "Simulator";
        }
        if (head.startsWith("INQUISITOR")) {
            return "Inquisitor";
        }
        if (head.startsWith("SKEPTIC")) {
            return "Skeptic";
        }
        if (head.startsWith("SCRIBE")) {
            return "Scribe";
        }
        return "CORTEX";
    }

    private String toRole(String speaker) {
        return switch (speaker) {
            case "Cardiac Advocate" -> "Advocate";
            case "Simulator" -> "Forecaster";
            case "Inquisitor" -> "Info Seeker";
            case "Skeptic" -> "Challenger";
            case "Scribe" -> "Court Reporter";
            default -> "Orchestrator";
        };
    }

    private String toType(String token) {
        String head = token.toUpperCase(Locale.ROOT);
        if (head.startsWith("SIMULATOR")) {
            return "simulation";
        }
        if (head.startsWith("INQUISITOR")) {
            return "info";
        }
        if (head.startsWith("SKEPTIC")) {
            return "challenge";
        }
        if (head.startsWith("SCRIBE")) {
            return "scribe";
        }
        if (head.endsWith("_INPUT")) {
            return "claim";
        }
        return "response";
    }

    private int estimateRounds(List<String> logs) {
        if (logs == null || logs.isEmpty()) {
            return 0;
        }
        int rounds = 0;
        for (String line : logs) {
            if (line != null && line.toUpperCase(Locale.ROOT).startsWith("CORTEX_JUDGE_OUTPUT")) {
                rounds++;
            }
        }
        return Math.max(1, rounds);
    }

    private String summarizeCase(DeliberationExecutionResult execution) {
        if (execution == null || execution.getScribeDetails() == null) {
            return "Live case from CORTEX pipeline.";
        }
        String chief = safe(execution.getScribeDetails().getChiefComplaint(), "unspecified chief complaint");
        return "Patient case with " + chief + ". Graph tracks post-scribe flow between agents.";
    }

    private String clampText(String value, int max) {
        String text = safe(value, "");
        if (text.length() <= max) {
            return text;
        }
        return text.substring(0, Math.max(0, max - 3)) + "...";
    }

    private String afterColon(String line) {
        if (line == null) {
            return "";
        }
        int idx = line.indexOf(':');
        return idx >= 0 ? line.substring(idx + 1).trim() : line;
    }

    private String safe(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private String sanitizeForPath(String value) {
        return safe(value, "unknown").replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private String normalizeStepType(String value) {
        String type = safe(value, "response");
        return switch (type) {
            case "claim", "challenge", "response", "evidence", "info", "simulation", "memory", "scribe" -> type;
            default -> "response";
        };
    }

    private void copyOptionalText(JsonNode source, ObjectNode target, String field) {
        if (source.has(field) && source.path(field).isTextual() && !source.path(field).asText().isBlank()) {
            target.put(field, source.path(field).asText());
        }
    }

    private void copyOptionalObject(JsonNode source, ObjectNode target, String field) {
        if (source.has(field) && source.path(field).isObject()) {
            target.set(field, source.path(field).deepCopy());
        }
    }

    private void applyDiagnosisUpdates(ObjectNode current, JsonNode payload) {
        ObjectNode diagnosisScores = current.with("diagnosisScores");

        if (payload.has("newDiagnosisScores") && payload.path("newDiagnosisScores").isObject()) {
            diagnosisScores.removeAll();
            payload.path("newDiagnosisScores").fields().forEachRemaining(entry -> {
                diagnosisScores.put(entry.getKey(), clampScore(entry.getValue().asDouble(0.0)));
            });
        } else if (payload.has("diagnosisDelta") && payload.path("diagnosisDelta").isObject()) {
            payload.path("diagnosisDelta").fields().forEachRemaining(entry -> {
                double old = diagnosisScores.path(entry.getKey()).asDouble(0.0);
                diagnosisScores.put(entry.getKey(), clampScore(old + entry.getValue().asDouble(0.0)));
            });
        }
    }

    private void applyAgentConfidenceUpdates(ObjectNode current, JsonNode payload) {
        ArrayNode agents = current.withArray("agents");

        Map<String, Double> explicit = new LinkedHashMap<>();
        if (payload.has("agentConfidence") && payload.path("agentConfidence").isObject()) {
            payload.path("agentConfidence").fields().forEachRemaining(entry -> explicit.put(entry.getKey(), entry.getValue().asDouble()));
        }

        Map<String, Double> delta = new LinkedHashMap<>();
        if (payload.has("confidenceDelta") && payload.path("confidenceDelta").isObject()) {
            payload.path("confidenceDelta").fields().forEachRemaining(entry -> delta.put(entry.getKey(), entry.getValue().asDouble()));
        }

        for (int i = 0; i < agents.size(); i++) {
            JsonNode node = agents.get(i);
            if (!(node instanceof ObjectNode agent)) {
                continue;
            }
            String name = agent.path("name").asText();
            if (explicit.containsKey(name)) {
                agent.put("confidence", clampScore(explicit.get(name)));
            } else if (delta.containsKey(name)) {
                agent.put("confidence", clampScore(agent.path("confidence").asDouble(0.0) + delta.get(name)));
            }
        }
    }

    private void applyCaseMetaUpdates(ObjectNode current, JsonNode payload) {
        copyOptionalText(payload, current, "caseId");
        copyOptionalText(payload, current, "title");
        copyOptionalText(payload, current, "caseSummary");
        copyOptionalText(payload, current, "finalDiagnosis");

        if (payload.has("appendEvidence") && payload.path("appendEvidence").isArray()) {
            ArrayNode evidence = current.withArray("evidence");
            payload.path("appendEvidence").forEach(item -> evidence.add(item.deepCopy()));
        }

        if (payload.has("appendSimulation") && payload.path("appendSimulation").isArray()) {
            ArrayNode simulation = current.withArray("simulation");
            payload.path("appendSimulation").forEach(item -> simulation.add(item.deepCopy()));
        }

        if (payload.has("appendInfoRequests") && payload.path("appendInfoRequests").isArray()) {
            ArrayNode infoRequests = current.withArray("infoRequests");
            payload.path("appendInfoRequests").forEach(item -> infoRequests.add(item.deepCopy()));
        }
    }

    private int intOrDefault(JsonNode node, int fallback) {
        return node == null || !node.isNumber() ? fallback : node.asInt(fallback);
    }

    private double clampScore(double value) {
        return Math.max(0.0, Math.min(100.0, value));
    }

    private ObjectNode asObject(JsonNode node) {
        if (node instanceof ObjectNode objectNode) {
            return objectNode;
        }
        return objectMapper.createObjectNode();
    }
}
