package com.cortex.service;

import com.cortex.model.AdvocateHypothesis;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Provides lightweight retrieval over the prescriptions_index corpus
 * to augment simulation safety checks with label-derived evidence.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class PrescriptionSafetyKnowledgeService {

    private static final TypeReference<List<String>> DOCS_TYPE = new TypeReference<>() {};

    private final ObjectMapper objectMapper;

    @Value("${cortex.prescriptions-index.docs-path:../Models/prescriptions_index/docs.json}")
    private String docsPath;

    @Value("${cortex.prescriptions-index.faiss-path:../Models/prescriptions_index/index.faiss}")
    private String faissPath;

    @Value("${cortex.prescriptions-index.top-k:3}")
    private int topK;

    private volatile List<String> cachedDocs;

    public String retrieveForSimulation(String patientJson, AdvocateHypothesis hypothesis) {
        List<String> docs = loadDocs();
        if (docs.isEmpty()) {
            return "No prescription safety context available (prescriptions index not loaded).";
        }

        List<String> anchorPhrases = buildAnchorPhrases(hypothesis, patientJson);
        Set<String> tokens = buildTokens(anchorPhrases);
        if (anchorPhrases.isEmpty() && tokens.isEmpty()) {
            return "No strong retrieval anchors found in hypothesis/patient context.";
        }

        List<ScoredDoc> ranked = new ArrayList<>();
        for (int i = 0; i < docs.size(); i++) {
            String doc = docs.get(i);
            double score = scoreDocument(doc, anchorPhrases, tokens);
            if (score > 0.0d) {
                ranked.add(new ScoredDoc(i, score, doc));
            }
        }

        if (ranked.isEmpty()) {
            return "No relevant entries matched the hypothesis in prescriptions index.";
        }

        ranked.sort(Comparator.comparingDouble(ScoredDoc::score).reversed());
        int limit = Math.max(1, topK);

        List<String> snippets = ranked.stream()
            .limit(limit)
            .map(scored -> formatSnippet(scored, anchorPhrases, tokens))
            .toList();

        return String.join("\n\n", snippets);
    }

    private List<String> loadDocs() {
        if (cachedDocs != null) {
            return cachedDocs;
        }
        synchronized (this) {
            if (cachedDocs != null) {
                return cachedDocs;
            }
            Path resolved = resolveDocsPath();
            if (resolved == null) {
                cachedDocs = List.of();
                return cachedDocs;
            }
            Path faissIndex = resolvePathWithFallbacks(faissPath, "index.faiss");
            if (faissIndex == null) {
                log.warn("Could not locate FAISS index file. Retrieval will continue using docs companion only.");
            } else {
                log.info("Detected FAISS index at {}", faissIndex);
            }
            try {
                List<String> docs = objectMapper.readValue(resolved.toFile(), DOCS_TYPE);
                cachedDocs = docs == null ? List.of() : docs;
                log.info("Loaded {} prescription safety docs from {}", cachedDocs.size(), resolved);
            } catch (Exception e) {
                log.warn("Failed to load prescription safety docs from {}: {}", resolved, e.getMessage());
                cachedDocs = List.of();
            }
            return cachedDocs;
        }
    }

    private Path resolveDocsPath() {
        Path resolved = resolvePathWithFallbacks(docsPath, "docs.json");
        if (resolved != null) {
            return resolved;
        }

        log.warn("Could not locate prescriptions_index docs.json. Tried configured path '{}' and common fallbacks.", docsPath);
        return null;
    }

    private Path resolvePathWithFallbacks(String configuredPath, String fileName) {
        List<Path> candidates = new ArrayList<>();
        candidates.add(Paths.get(configuredPath));

        Path userDir = Paths.get("").toAbsolutePath();
        candidates.add(userDir.resolve("Models/prescriptions_index/" + fileName));
        candidates.add(userDir.resolve("../Models/prescriptions_index/" + fileName));
        candidates.add(userDir.resolve("../../Models/prescriptions_index/" + fileName));

        for (Path candidate : candidates) {
            try {
                Path normalized = candidate.toAbsolutePath().normalize();
                if (Files.exists(normalized) && Files.isRegularFile(normalized)) {
                    return normalized;
                }
            } catch (Exception ignored) {
                // Continue trying other candidates.
            }
        }
        return null;
    }

    private List<String> buildAnchorPhrases(AdvocateHypothesis hypothesis, String patientJson) {
        LinkedHashSet<String> phrases = new LinkedHashSet<>();
        if (hypothesis != null) {
            addIfMeaningful(phrases, hypothesis.getDiagnosis());
            if (hypothesis.getProposedTreatment() != null) {
                hypothesis.getProposedTreatment().forEach(value -> addIfMeaningful(phrases, value));
            }
            addIfMeaningful(phrases, hypothesis.getRiskAssessment());
        }
        addIfMeaningful(phrases, extractChiefComplaint(patientJson));
        return new ArrayList<>(phrases);
    }

    private String extractChiefComplaint(String patientJson) {
        if (patientJson == null || patientJson.isBlank()) {
            return "";
        }
        try {
            Map<String, Object> asMap = objectMapper.readValue(patientJson, new TypeReference<Map<String, Object>>() {});
            Object chiefComplaint = asMap.get("chief_complaint");
            return chiefComplaint == null ? "" : String.valueOf(chiefComplaint);
        } catch (Exception ignored) {
            return "";
        }
    }

    private Set<String> buildTokens(List<String> phrases) {
        if (phrases == null || phrases.isEmpty()) {
            return Collections.emptySet();
        }

        return phrases.stream()
            .flatMap(p -> Arrays.stream(p.toLowerCase(Locale.ROOT).split("[^a-z0-9]+")))
            .map(String::trim)
            .filter(token -> token.length() >= 4)
            .filter(token -> !STOP_WORDS.contains(token))
            .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private double scoreDocument(String doc, List<String> anchorPhrases, Set<String> tokens) {
        if (doc == null || doc.isBlank()) {
            return 0.0d;
        }

        String lowerDoc = doc.toLowerCase(Locale.ROOT);
        double score = 0.0d;

        for (String phrase : anchorPhrases) {
            String lowerPhrase = phrase.toLowerCase(Locale.ROOT);
            if (!lowerPhrase.isBlank() && lowerDoc.contains(lowerPhrase)) {
                score += 4.0d;
            }
        }

        for (String token : tokens) {
            if (lowerDoc.contains(token)) {
                score += 1.0d;
            }
        }

        for (String keyword : SAFETY_KEYWORDS) {
            if (lowerDoc.contains(keyword)) {
                score += 0.25d;
            }
        }

        return score;
    }

    private String formatSnippet(ScoredDoc scored, List<String> phrases, Set<String> tokens) {
        String text = normalizeWhitespace(scored.doc());
        int hitIndex = firstHitIndex(text.toLowerCase(Locale.ROOT), phrases, tokens);
        int start = Math.max(0, hitIndex - 260);
        int end = Math.min(text.length(), start + 720);
        String snippet = text.substring(start, end).trim();

        return "doc_id=" + scored.docId()
            + ", score=" + String.format(Locale.ROOT, "%.2f", scored.score())
            + "\n" + snippet;
    }

    private int firstHitIndex(String lowerText, List<String> phrases, Set<String> tokens) {
        int best = Integer.MAX_VALUE;

        for (String phrase : phrases) {
            String lower = phrase.toLowerCase(Locale.ROOT);
            if (!lower.isBlank()) {
                int idx = lowerText.indexOf(lower);
                if (idx >= 0 && idx < best) {
                    best = idx;
                }
            }
        }

        for (String token : tokens) {
            int idx = lowerText.indexOf(token);
            if (idx >= 0 && idx < best) {
                best = idx;
            }
        }

        return best == Integer.MAX_VALUE ? 0 : best;
    }

    private String normalizeWhitespace(String input) {
        return input == null ? "" : input.replaceAll("\\s+", " ").trim();
    }

    private void addIfMeaningful(Set<String> values, String candidate) {
        if (candidate == null) {
            return;
        }
        String trimmed = candidate.trim();
        if (trimmed.length() >= 3) {
            values.add(trimmed);
        }
    }

    private record ScoredDoc(int docId, double score, String doc) {}

    private static final Set<String> STOP_WORDS = Set.of(
        "with", "from", "that", "this", "have", "been", "were", "will", "into", "would",
        "patient", "patients", "treatment", "therapy", "assessment", "risk", "severe", "history"
    );

    private static final List<String> SAFETY_KEYWORDS = List.of(
        "contraindication",
        "contraindications",
        "adverse",
        "side effect",
        "side effects",
        "warning",
        "warnings",
        "not indicated",
        "drug interaction",
        "interactions"
    );
}
