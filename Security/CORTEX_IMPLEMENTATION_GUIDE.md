# CORTEX-X: Multi-Agent Medical Diagnostic System

## Overview

CORTEX-X is a sophisticated Spring Boot application implementing a **hub-and-spoke multi-agent debate system** for medical diagnosis. It orchestrates specialized AI agents (Advocate, Simulator, Inquisitor, Skeptic) in a structured deliberation loop, with a neutral Judge synthesizing all arguments into a medical verdict.

**Key Architecture**: Hub-and-Spoke State Machine with three deliberation rounds maximum.

---

## Project Structure

```
src/main/java/com/cortex/
├── CortexApplication.java              # Spring Boot entry point
├── model/
│   ├── CaseContext.java               # State holder for deliberation
│   └── CortexDecision.java            # Judge's output (structured for BeanOutputConverter)
├── agents/
│   ├── ScribeAgent.java               # Data normalization
│   ├── AdvocateAgent.java             # Cardiac specialist proposer
│   ├── SimulatorAgent.java            # Risk assessment
│   ├── InquisitorAgent.java           # Data auditor
│   ├── SkepticAgent.java              # Logic attacker
│   └── CortexJudgeAgent.java          # Deliberation synthesizer
├── orchestration/
│   └── CortexOrchestrator.java        # Main loop engine
├── controller/
│   └── DiagnosisController.java       # REST API endpoints
├── dto/
│   ├── DiagnoseRequest.java           # API request payload
│   └── DiagnoseResponse.java          # API response payload
└── config/
    └── CortexConfiguration.java       # Spring configuration

src/main/resources/
├── application.yml                    # Application configuration
```

---

## Core Components

### **Data Models**

#### **CaseContext** (`model/CaseContext.java`)
State holder for an entire deliberation case.

**Fields**:
- `String patientId` - Patient identifier
- `String unifiedPatientJson` - Standardized patient data from Scribe
- `StringBuilder debateTranscript` - Full timestamped debate transcript
- `Map<String, Double> confidenceScores` - Current confidence for each diagnosis
- `boolean consensusReached` - Whether we've hit 0.90 threshold
- `String finalVerdict` - Clinical recommendation

**Key Methods**:
- `appendTranscript(String agent, String message)` - Add timestamped entry
- `updateConfidenceScore(String key, Double score)` - Update scores
- `getHighestConfidenceScore()` - Get max confidence across all diagnoses

#### **CortexDecision** (`model/CortexDecision.java`)
Structured output from the Judge agent. **MUST return valid JSON** for Spring AI's `BeanOutputConverter`.

**Fields**:
- `Map<String, Double> newScores` - Updated confidence scores
- `double highestScore` - Highest confidence value
- `String winningHypothesis` - Diagnosis with highest confidence
- `String feedbackForNextRound` - Guidance for agents in next round
- `String verdict` - Clinical recommendation
- `boolean recommendHumanReview` - Flag for escalation

---

### **Agents**

All agents are Spring `@Service` beans using `ChatClient` from Spring AI.

#### **ScribeAgent**
**Role**: Data normalization  
**Input**: Raw clinical text (unstructured)  
**Output**: Standardized JSON with fields: demographics, vitals, labs, medications, etc.  
**Personality**: Clinical data specialist

```java
String unifiedJson = scribeAgent.processPatientData(rawText);
```

#### **AdvocateAgent**
**Role**: Aggressive cardiac specialist  
**Input**: Unified patient JSON  
**Output**: JSON with diagnosis, evidence, treatment plan, confidence  
**Personality**: Tunnel-visioned interventional cardiologist ("time is muscle")

```java
String proposal = advocateAgent.generateHypothesis(patientJson);
```

#### **SimulatorAgent**
**Role**: Safety/risk assessment  
**Input**: Patient JSON + proposed treatment  
**Output**: Risk analysis, contraindications, drug interactions  
**Personality**: Clinical pharmacist + pharmacovigilance expert

```java
String riskAnalysis = simulatorAgent.stressTestTreatment(patientJson, proposal);
```

#### **InquisitorAgent**
**Role**: Data auditor  
**Input**: Patient JSON + proposed diagnosis  
**Output**: Missing tests, unverified assumptions, credibility gaps  
**Personality**: Meticulous data auditor ("show me actual data, not assumptions")

```java
String dataAudit = inquisitorAgent.findMissingData(patientJson, proposal);
```

#### **SkepticAgent**
**Role**: Logical critique  
**Input**: Proposed hypothesis  
**Output**: Logical fallacies, cognitive biases, alternative diagnoses  
**Personality**: Ruthless contrarian ("tear this argument apart")

```java
String critique = skepticAgent.attackLogic(proposal);
```

#### **CortexJudgeAgent**
**Role**: Central deliberation engine  
**Input**: Full debate transcript from CaseContext  
**Output**: `CortexDecision` with structured scores and verdict  
**Method**: Uses `BeanOutputConverter<CortexDecision>` to force JSON structure  
**Personality**: Neutral, evidence-based clinical judge

```java
CortexDecision decision = judgeAgent.deliberate(caseContext);
```

---

### **Orchestration Loop**

**CortexOrchestrator** implements the main deliberation loop:

```
Initialize CaseContext
  ↓
Phase 0: Scribe processes raw data
  ↓
For Round = 1 to MAX_ROUNDS (3):
  ├─ Phase 1: Advocate proposes diagnosis
  ├─ Phase 2: Simulator stress-tests treatment
  ├─ Phase 3: Inquisitor audits data
  ├─ Phase 4: Skeptic attacks logic
  ├─ Phase 5: Judge deliberates, updates scores
  ├─ Phase 6: Check if highest_score >= 0.90
  │  ├─ YES: Break, return consensus result
  │  └─ NO: Append judgment feedback, continue loop
  └─ End Round
  ↓
If consensus reached: Return verdict
Else: Escalate for human review
```

**Entry Point**:
```java
String result = orchestrator.executeDeliberationLoop(rawPatientData, patientId);
```

---

## REST API

### **POST /api/v1/diagnose**

Submit a patient case for deliberation.

**Request**:
```json
{
  "patient_id": "P123456",
  "clinical_text": "65M with acute chest pain, diaphoresis, EKG shows ST elevation..."
}
```

**Response** (success):
```json
{
  "success": true,
  "patient_id": "P123456",
  "verdict": "Acute myocardial infarction. Immediate cardiology consult and PCI recommended.",
  "consensus_reached": true,
  "transcript": "[Full deliberation transcript...]",
  "processing_time_ms": 15234
}
```

**Response** (no consensus):
```json
{
  "success": true,
  "patient_id": "P123456",
  "verdict": null,
  "consensus_reached": false,
  "transcript": "[Partial transcript...]",
  "processing_time_ms": 45000,
  "message": "Requires human physician review"
}
```

### **GET /api/v1/health**

Health check endpoint.

**Response**:
```json
{
  "status": "UP",
  "service": "CORTEX Diagnostic Engine",
  "version": "1.0.0"
}
```

---

## Configuration

### **application.yml**

```yaml
spring:
  ai:
    openai:
      api-key: ${OPENAI_API_KEY}      # Set via environment variable
      base-url: https://api.openai.com/v1
      chat:
        options:
          model: gpt-4-turbo           # Use GPT-4 for best results
          temperature: 0.2             # Low temperature for consistency
          max-tokens: 2000
          top-p: 0.9
```

### **Environment Variables**

```bash
export OPENAI_API_KEY=sk-your-key-here
```

---

## Deliberation Parameters

In **CortexOrchestrator**:

```java
private static final int MAX_ROUNDS = 3;              // Max deliberation rounds
private static final double CONSENSUS_THRESHOLD = 0.90; // 90% confidence = victory
```

---

## Running the Application

### **Prerequisites**
- Java 17+
- Maven 3.8+
- OpenAI API key

### **Build**
```bash
mvn clean install
```

### **Run**
```bash
mvn spring-boot:run
```

Or:
```bash
java -jar target/backend-0.0.1-SNAPSHOT.jar
```

### **Test the API**
```bash
curl -X POST http://localhost:8080/api/v1/diagnose \
  -H "Content-Type: application/json" \
  -d '{
    "patient_id": "P001",
    "clinical_text": "65-year-old male with acute chest pain radiating to left arm, diaphoretic, EKG shows ST elevation in leads II, III, aVF"
  }'
```

---

## Key Design Decisions

### **1. Hub-and-Spoke Architecture**
- **Hub**: CaseContext (state) + CortexOrchestrator (orchestrator)
- **Spokes**: Six specialized agents
- **Advantage**: Clean separation of concerns, easy to add/modify agents

### **2. Structured JSON Outputs**
- All LLM responses must be valid JSON
- Uses Spring AI's `BeanOutputConverter<CortexDecision>` for type safety
- Fallback: If parsing fails, return safety decision (escalate to human)

### **3. Persona Prompting**
- Each agent has a distinct personality in its system prompt
- Prevents "mode collapse" (all agents converging to safe middle)
- Promotes healthy debate and edge case detection

### **4. Consensus via Threshold**
- Not majority vote, but **highest confidence across all diagnoses**
- Threshold: 0.90 (90%) to avoid false confidence
- Forces trade-off between speed and certainty

### **5. Human Escalation**
- If max rounds exhausted without consensus: Flag for human review
- Entire transcript provided for physician to analyze
- No automated decision when uncertain

---

## Example Deliberation Flow

**Round 1**:
- Advocate: "This is acute MI. Troponin elevated, ST elevation, chest pain."
- Simulator: "Heparin treatment safe given no ulcer history."
- Inquisitor: "Troponin verified in labs. EKG verified. Good."
- Skeptic: "Chest pain alone ≠ MI. Could be pericarditis or GERD."
- Judge: Scores MI at 0.70 (good, but not consensual)

**Round 2**:
- Advocate: "Additional evidence: Patient has diabetes, hypertension. Risk factors for MI."
- Simulator: "Dual antiplatelet therapy safe."
- Inquisitor: "Echocardiogram not done yet - CRITICAL GAP."
- Skeptic: "Still just chest pain + risk factors. Could be stable angina."
- Judge: MI score stays 0.70. Inquisitor's data gap prevents consensus.

**Result**: 
- Max rounds reached without 0.90 consensus
- System escalates for human cardiologist review
- Full transcript provided for physician analysis

---

## Extensibility

### **Add a New Agent**

1. Create `com.cortex.agents.NewAgent.java`:
```java
@Service
@RequiredArgsConstructor
public class PulmonaryAdvocateAgent {
    private final ChatClient chatClient;
    
    public String proposePulmonaryDiagnosis(String patientJson) {
        // Implementation
    }
}
```

2. Integrate into `CortexOrchestrator.executeDeliberationLoop()`:
```java
String pulmonaryProposal = pulmonaryAdvocateAgent.proposePulmonaryDiagnosis(unifiedPatientJson);
caseContext.appendTranscript("PULMONARY_ADVOCATE", pulmonaryProposal);
```

### **Customize Agent Personality**

Edit the `SYSTEM_PROMPT` constant in any agent to change its behavior:

```java
private static final String SYSTEM_PROMPT = """
    You are Dr. NewPersonality, with these traits:
    - ...
    - ...
""";
```

---

## Logging

Enable debug logging in `application.yml`:

```yaml
logging:
  level:
    com.cortex: DEBUG
    org.springframework.ai: DEBUG
```

Then check logs for detailed execution trace.

---

## Performance Notes

- **Per-round latency**: ~3-5 seconds per agent call (depends on LLM provider)
- **Total deliberation**: ~15-30 seconds for 3 rounds
- **Token usage**: ~2000-5000 tokens per case (depends on transcript length)
- **Bottleneck**: LLM API latency (CloudFlare, internet)

---

## Troubleshooting

| Issue | Cause | Solution |
|-------|-------|----------|
| API key not recognized | Missing env variable | `export OPENAI_API_KEY=...` |
| JSON parsing errors | LLM returns markdown | Add `retries` + stricter prompt |
| Always "CONSENSUS FAILED" | Threshold too high | Lower to 0.85 or debug Judge scoring |
| Slow responses | LLM latency | Check OpenAI status page |
| OutOfMemory | Large transcripts | Implement transcript truncation |

---

## Future Enhancements

1. **Parallel agents**: Run multiple Advocates (Cardiac, Pulmonary, Neuro) in parallel
2. **Vector storage**: Integrate Chroma for medical knowledge RAG
3. **Persistent storage**: Save cases to database for audit trail
4. **Feedback loops**: Track which diagnoses were correct to improve scoring
5. **Explainability**: Return score change justifications
6. **Multi-round refinement**: Let Advocate revise based on feedback

---

## References

- Spring Boot: https://spring.io/projects/spring-boot
- Spring AI: https://spring.io/projects/spring-ai
- OpenAI API: https://platform.openai.com/docs
- Medical AI Ethics: FDA guidance on clinical decision support systems

---

**Built with Java 17+ and Spring Boot 3.x**
