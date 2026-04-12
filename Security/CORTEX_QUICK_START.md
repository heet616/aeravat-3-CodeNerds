# CORTEX-X Quick Start Guide

## What is CORTEX-X?

CORTEX-X is a **multi-agent medical diagnostic system** that orchestrates a debate between specialized AI agents to reach a clinical verdict. Think of it as a *digital grand rounds* where specialists argue, evidence is challenged, and a neutral judge synthesizes the discussion.

**Key Feature**: Spring Boot 3.x + Spring AI, structured deliberation loop (max 3 rounds), 90% confidence threshold for consensus.

---

## Prerequisites

- **Java 17+** (check: `java -version`)
- **Maven 3.8+** (check: `mvn -version`)
- **OpenAI API Key** (get from https://platform.openai.com/api-keys)

---

## Quick Setup

### **1. Set OpenAI API Key**

```bash
# macOS/Linux
export OPENAI_API_KEY=sk-your-key-here

# Windows (PowerShell)
$env:OPENAI_API_KEY="sk-your-key-here"

# Windows (Command Prompt)
set OPENAI_API_KEY=sk-your-key-here
```

### **2. Build Project**

```bash
cd d:\projects\aeravat-3\aeravat-3-CodeNerds\Security
mvn clean install
```

### **3. Run Application**

```bash
mvn spring-boot:run
```

**Expected Output**:
```
  .   ____          _            __ _ _
 /\\ / ___'_ __ _ _(_)_ __  __ _ \ \ \ \
( ( )\___ | '_ | '_| | '_ \/ _` | \ \ \ \
 \\/  ___)| |_)| | | | | || (_| |  ) ) ) )
  '  |____| .__|_| |_|_| |_|\__, | / / / /
 =========|_|==============|___/=/_/_/_/
...
2026-04-12 10:00:00 - CORTEX Diagnostic Engine started on port 8080
```

---

## Test the API

### **Using curl**

```bash
curl -X POST http://localhost:8080/api/v1/diagnose \
  -H "Content-Type: application/json" \
  -d '{
    "patient_id": "P001",
    "clinical_text": "65-year-old male presents with acute onset substernal chest pain radiating to left arm, associated with diaphoresis and dyspnea. EKG shows ST elevation in leads II, III, aVF. Troponin I: 2.5 ng/mL (elevated). Patient has history of hypertension and diabetes."
  }'
```

### **Using Postman**

1. Create **POST** request to `http://localhost:8080/api/v1/diagnose`
2. **Body** (raw JSON):
```json
{
  "patient_id": "P001",
  "clinical_text": "65-year-old male with acute chest pain, ST elevation, elevated troponin"
}
```
3. **Send** and view response

### **Health Check**

```bash
curl http://localhost:8080/api/v1/health
```

**Response**:
```json
{
  "status": "UP",
  "service": "CORTEX Diagnostic Engine",
  "version": "1.0.0"
}
```

---

## Response Format

### **Success (Consensus Reached)**

```json
{
  "success": true,
  "patient_id": "P001",
  "consensus_reached": true,
  "verdict": "Acute myocardial infarction (STEMI). Recommend immediate cardiology evaluation and percutaneous coronary intervention.",
  "transcript": "[Full deliberation with all 6 agents' contributions...]",
  "processing_time_ms": 23456
}
```

### **Success (No Consensus - Human Review Required)**

```json
{
  "success": true,
  "patient_id": "P001",
  "consensus_reached": false,
  "verdict": null,
  "transcript": "[Partial transcript - agents couldn't agree...]",
  "processing_time_ms": 45000
}
```

### **Error**

```json
{
  "success": false,
  "error": "clinical_text is required",
  "patient_id": null
}
```

---

## Understanding the Deliberation

When you submit a case, CORTEX executes this flow:

```
Round 1, 2, 3 (max):

  [SCRIBE] Normalizes raw patient data
    ↓
  [CARDIAC_ADVOCATE] "This is acute MI. Here's why..."
    ↓
  [SIMULATOR] "Safety check: Heparin + patient history = OK"
  [INQUISITOR] "But troponin hasn't been drawn - critical gap!"
  [SKEPTIC] "Chest pain alone doesn't prove MI"
    ↓
  [CORTEX_JUDGE] "Recalculating scores based on all input..."
    ↓
  ✓ Consensus Reached? (score >= 0.90)
    YES → Return final verdict
    NO  → Append feedback, loop to next round
```

**You receive**: Full transcript showing this entire debate.

---

## Configuration

### **application.yml** (src/main/resources/)

```yaml
spring:
  ai:
    openai:
      api-key: ${OPENAI_API_KEY}      # Uses env variable
      model: gpt-4-turbo
      temperature: 0.2                # Low = consistent, deterministic
      max-tokens: 2000
```

### **Tuning Parameters** (CortexOrchestrator.java)

```java
private static final int MAX_ROUNDS = 3;              // More rounds = more time but more thorough
private static final double CONSENSUS_THRESHOLD = 0.90; // Higher = more certain but fewer consensus cases
```

---

## Common Issues

### Issue: "OPENAI_API_KEY not set"

**Solution**: Ensure environment variable is exported.

```bash
# Verify it's set
echo $OPENAI_API_KEY

# If empty, set it
export OPENAI_API_KEY=sk-...
```

### Issue: "Connection refused" on 8080

**Solution**: Port already in use. Change in `application.yml`:

```yaml
server:
  port: 8081  # Or any available port
```

### Issue: "LLM response parsing failed"

**Solution**: This is normal if LLM returns markdown. System falls back to safety decision (escalates to human). Can retry.

### Issue: "Always returns consensus_reached: false"

**Solution**: Threshold might be too high. Lower in code:

```java
private static final double CONSENSUS_THRESHOLD = 0.85; // Down from 0.90
```

---

## Project Structure

```
CORTEX-X/
├── pom.xml                                          # Maven config (Spring AI deps)
├── src/main/
│   ├── java/com/cortex/
│   │   ├── CortexApplication.java                  # Entry point
│   │   ├── model/
│   │   │   ├── CaseContext.java                    # State holder
│   │   │   └── CortexDecision.java                 # Judge's output
│   │   ├── agents/
│   │   │   ├── ScribeAgent.java                    # Data normalization
│   │   │   ├── AdvocateAgent.java                  # Cardiac specialist
│   │   │   ├── SimulatorAgent.java                 # Risk assessment
│   │   │   ├── InquisitorAgent.java                # Data auditor
│   │   │   ├── SkepticAgent.java                   # Logic critic
│   │   │   └── CortexJudgeAgent.java               # Judge
│   │   ├── orchestration/
│   │   │   └── CortexOrchestrator.java             # Main loop
│   │   ├── controller/
│   │   │   └── DiagnosisController.java            # REST API
│   │   ├── dto/
│   │   │   ├── DiagnoseRequest.java
│   │   │   └── DiagnoseResponse.java
│   │   └── config/
│   │       └── CortexConfiguration.java            # Spring beans
│   └── resources/
│       └── application.yml                         # Configuration
└── docs/
    └── CORTEX_IMPLEMENTATION_GUIDE.md             # Full documentation
```

---

## Next Steps

1. **Understand the architecture**: Read [CORTEX_IMPLEMENTATION_GUIDE.md](./CORTEX_IMPLEMENTATION_GUIDE.md)
2. **Customize agents**: Edit persona prompts in each agent's `SYSTEM_PROMPT`
3. **Add more specialists**: Create `PulmonaryAdvocateAgent`, `NeurologyAdvocateAgent`, etc.
4. **Integration**: Connect to your EHR system for real patient data
5. **Monitoring**: Add logging, metrics, audit trails for production

---

## API Reference

### **POST /api/v1/diagnose**

**Request**:
```json
{
  "patient_id": "string (required)",
  "clinical_text": "string (required, raw clinical notes)"
}
```

**Response**:
```json
{
  "success": boolean,
  "patient_id": "string",
  "verdict": "string or null",
  "transcript": "string (full deliberation)",
  "consensus_reached": boolean,
  "processing_time_ms": number,
  "error": "string or null"
}
```

### **GET /api/v1/health**

**Response**:
```json
{
  "status": "UP",
  "service": "CORTEX Diagnostic Engine",
  "version": "1.0.0"
}
```

---

## Architecture at a Glance

```
Raw Patient Data
    ↓
[SCRIBE] → Unified JSON
    ↓
[CORTEX LOOP] × 3 Rounds Max
  ├─ Advocate proposes
  ├─ Simulator tests safety
  ├─ Inquisitor audits data
  ├─ Skeptic attacks logic
  └─ Judge evaluates → Update scores
    ↓
  Consensus? (score ≥ 0.90)
    ├─ YES → 🎯 Return Verdict
    └─ NO  → 👤 Escalate to Human
```

---

## Performance Expectations

- **First round**: ~5-10 seconds (LLM cold start)
- **Subsequent rounds**: ~3-5 seconds each
- **Total for 3 rounds**: ~15-30 seconds
- **Token cost**: ~3000-5000 tokens per case

---

## Support & Troubleshooting

**Check logs**:
```bash
# Enable debug logging
# Edit application.yml:
logging:
  level:
    com.cortex: DEBUG
    org.springframework.ai: DEBUG
```

**Full documentation**: See [CORTEX_IMPLEMENTATION_GUIDE.md](./CORTEX_IMPLEMENTATION_GUIDE.md)

---

## License

Licensed under Apache 2.0. See LICENSE file for details.

---

**Ready to use! Start with**: `mvn spring-boot:run`
