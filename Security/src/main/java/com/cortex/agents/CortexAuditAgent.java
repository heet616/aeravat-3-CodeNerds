package com.cortex.agents;

import com.cortex.model.CaseContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * CortexAuditAgent: records all agent inputs and outputs for traceability.
 */
@Service
@Slf4j
public class CortexAuditAgent {

    public void logInput(CaseContext context, List<String> pipelineLogs, String agentName, String payload) {
        record(context, pipelineLogs, agentName, "INPUT", payload);
    }

    public void logOutput(CaseContext context, List<String> pipelineLogs, String agentName, String payload) {
        record(context, pipelineLogs, agentName, "OUTPUT", payload);
    }

    private void record(CaseContext context, List<String> pipelineLogs, String agentName, String direction, String payload) {
        String safePayload = payload == null ? "" : payload;
        String entry = String.format("%s_%s: %s", agentName, direction, safePayload);

        pipelineLogs.add(entry);
        log.info("{}", entry);
    }
}
