package com.cortex.controller;

import com.cortex.service.DebateStateService;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Serves frontend graph/state JSON for live debate visualization.
 */
@RestController
@RequestMapping("/api/v1/debate")
@RequiredArgsConstructor
public class DebateStateController {

    private final DebateStateService debateStateService;

    @GetMapping("/state")
    public ResponseEntity<JsonNode> getCurrentState() {
        return ResponseEntity.ok(debateStateService.getCurrentState());
    }

    @GetMapping("/scenario")
    public ResponseEntity<JsonNode> getCurrentScenario() {
        return ResponseEntity.ok(debateStateService.getCurrentScenario());
    }

    @GetMapping("/current")
    public ResponseEntity<JsonNode> getCurrentInProgressOrEmpty() {
        return ResponseEntity.ok(debateStateService.getInProgressScenarioOrEmpty());
    }

    @GetMapping("/last-complete")
    public ResponseEntity<JsonNode> getLastCompleteOrEmpty() {
        return ResponseEntity.ok(debateStateService.getLastCompletedScenarioOrEmpty());
    }

    @PostMapping("/round-end")
    public ResponseEntity<JsonNode> updateRoundEnd(@RequestBody JsonNode payload) {
        return ResponseEntity.ok(debateStateService.applyRoundEndUpdate(payload));
    }
}
