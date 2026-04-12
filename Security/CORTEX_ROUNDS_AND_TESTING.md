# CORTEX Round Persistence & Testing Guide

## Overview

CORTEX now persists all deliberation rounds to a database with:
- **3-round maximum** limit (configurable via `MAX_ROUNDS`)
- **Explicit round persistence** for full audit trail
- **Consensus tracking** with timestamp and scoring
- **Escalation flag** when human review needed
- **Score history** for each round (not overwritten)

---

## Database Schema

### Tables

#### `deliberation_cases`
Stores the overall deliberation session for a patient.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| patient_id | VARCHAR | Patient identifier |
| unified_patient_json | TEXT | Normalized patient data |
| total_rounds | INT | Rounds completed (0-3) |
| max_rounds | INT | Round limit (default 3) |
| consensus_reached | BOOLEAN | Whether threshold met |
| final_verdict | TEXT | Clinical recommendation |
| highest_final_score | DOUBLE | Winning diagnosis confidence |
| winning_diagnosis | VARCHAR | Diagnosis name |
| escalated_to_human | BOOLEAN | Needs human review |
| escalation_reason | TEXT | Why escalated |
| full_transcript | TEXT | Complete debate history |
| initiated_at | TIMESTAMP | Case start time |
| concluded_at | TIMESTAMP | Case end time |
| created_at | TIMESTAMP | Record created |
| updated_at | TIMESTAMP | Record updated |

#### `deliberation_rounds`
Stores individual rounds within a case.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| case_id | UUID | Foreign key to deliberation_cases |
| round_number | INT | Round 1, 2, or 3 |
| advocate_proposal | TEXT | Advocate's diagnosis |
| simulator_analysis | TEXT | Simulator's risk assessment |
| inquisitor_audit | TEXT | Inquisitor's data gaps |
| skeptic_critique | TEXT | Skeptic's logical attacks |
| judge_decision | TEXT | Judge's reasoning |
| highest_score | DOUBLE | Max confidence this round |
| winning_hypothesis | VARCHAR | Leading diagnosis |
| consensus_reached | BOOLEAN | Threshold met this round |
| feedback_for_next_round | TEXT | Judge's guidance |
| created_at | TIMESTAMP | Round timestamp |

#### `case_final_scores`
Stores final confidence scores.

| Column | Type | Description |
|--------|------|-------------|
| case_id | UUID | Foreign key |
| diagnosis | VARCHAR | Diagnosis name |
| confidence_score | DOUBLE | Final confidence (0.0-1.0) |

#### `round_scores`
Stores round-specific scores (not overwritten per round).

| Column | Type | Description |
|--------|------|-------------|
| round_id | UUID | Foreign key |
| diagnosis | VARCHAR | Diagnosis being scored |
| confidence_score | DOUBLE | Confidence at this round |

---

## Configuration

### Maximum Rounds
Located in `CortexOrchestrator.java`:
```java
private static final int MAX_ROUNDS = 3;
```

### Consensus Threshold
```java
private static final double CONSENSUS_THRESHOLD = 0.90;  // 90% confidence
```

Both are application-level constants (not database-driven).

---

## Test Files

### Unit Tests

#### 1. `DeliberationServiceTest`
**Location**: `src/test/java/com/cortex/service/DeliberationServiceTest.java`

**Tests**:
- ✅ `testCreateCase()` - Case creation and persistence
- ✅ `testSaveRound()` - Individual round persistence
- ✅ `testHasReachedMaxRounds_True()` - Max rounds constraint
- ✅ `testHasReachedMaxRounds_False()` - Below limit check
- ✅ `testMarkConsensusReached()` - Consensus state transition
- ✅ `testMarkNonConsensus()` - Escalation state transition
- ✅ `testGetCaseStatistics()` - Statistics calculation

**Run**:
```bash
mvn test -Dtest=DeliberationServiceTest
```

#### 2. `CortexOrchestratorTest`
**Location**: `src/test/java/com/cortex/orchestration/CortexOrchestratorTest.java`

**Tests**:
- ✅ `testExecuteDeliberationLoop_ConsensusReachedRound1()` - Early consensus
- ✅ `testExecuteDeliberationLoop_ReachesMaxRounds()` - All 3 rounds without consensus
- ✅ `testExecuteDeliberationLoop_ConsensusRound2()` - Consensus on round 2
- ✅ `testRoundLimitEnforcement()` - Verifies loop stops at MAX_ROUNDS

**Note**: These are unit tests with mocked dependencies (no database).

**Run**:
```bash
mvn test -Dtest=CortexOrchestratorTest
```

### Integration Tests

#### 3. `DeliberationServiceIntegrationTest`
**Location**: `src/test/java/com/cortex/service/DeliberationServiceIntegrationTest.java`

**Tests** (with real H2 database):
- ✅ `testCreateAndRetrieveCase()` - Case CRUD
- ✅ `testPersist3Rounds()` - All rounds saved correctly
- ✅ `testMaxRoundsEnforcement()` - Database-level enforcement
- ✅ `testConsensusMarkingAndRetrieval()` - Consensus persistence
- ✅ `testEscalationMarking()` - Escalation flag on retrieval
- ✅ `testFindCasesByPatient()` - Patient history retrieval
- ✅ `testAuditTrailRetrieval()` - Full round sequence
- ✅ `testCaseStatistics()` - Aggregated statistics
- ✅ `testRoundScoresPersisted()` - Score maps preserved

**Run**:
```bash
mvn test -Dtest=DeliberationServiceIntegrationTest
```

#### 4. `CortexDeliberationE2ETest`
**Location**: `src/test/java/com/cortex/orchestration/CortexDeliberationE2ETest.java`

**Tests** (with real database, no LLM):
- ✅ `testCasePersistenceAndRoundRelationship()` - Schema validation
- ✅ `testMaxRoundsConstraint()` - Round counter limits
- ✅ `testCaseStateTransitions()` - State machine verification
- ✅ `testEscalationFlow()` - Escalation path
- ✅ `testMultipleCasesPerPatient()` - Patient history
- ✅ `testMostRecentCaseRetrieval()` - Latest case query
- ✅ `testStatisticsAggregation()` - Analytics

**Run**:
```bash
mvn test -Dtest=CortexDeliberationE2ETest
```

---

## Running Tests

### All Tests
```bash
mvn test
```

### Specific Test Class
```bash
mvn test -Dtest=DeliberationServiceTest
```

### Specific Test Method
```bash
mvn test -Dtest=CortexOrchestratorTest#testRoundLimitEnforcement
```

### With Coverage Report
```bash
mvn test jacoco:report
# Open: target/site/jacoco/index.html
```

### Integration Tests Only
```bash
mvn test -Dtest=*IntegrationTest
```

### Unit Tests Only (exclude integration)
```bash
mvn test -Dtest=*Test -DexcludedGroups=integration
```

---

## Test Scenarios

### Scenario 1: Consensus on Round 1
**Test**: `testExecuteDeliberationLoop_ConsensusReachedRound1`

```
Round 1:
  Advocate proposes: CAD (confidence 0.95) ✓
  Judge decides: 0.95 >= 0.90 ✓ CONSENSUS
  → Case marked as consensus
  → Only 1 round persisted
  → Others not called
```

### Scenario 2: No Consensus - Max Rounds
**Test**: `testExecuteDeliberationLoop_ReachesMaxRounds`

```
Round 1: confidence 0.65 (no consensus)
Round 2: confidence 0.68 (no consensus)
Round 3: confidence 0.70 (no consensus)
  → Loop terminates (MAX_ROUNDS = 3)
  → All 3 rounds persisted
  → Case escalated to human
  → escalatedToHuman = true
```

### Scenario 3: Consensus on Round 2
**Test**: `testExecuteDeliberationLoop_ConsensusRound2`

```
Round 1: confidence 0.72 (no consensus)
  → Feedback: "Confidence improving"
Round 2: confidence 0.91 >= 0.90 ✓ CONSENSUS
  → Case marked as consensus
  → 2 rounds persisted (round 3 not executed)
  → Judge called 2 times only
```

---

## Data Structures

### DeliberationCase Entity
```java
@Entity
@Table(name = "deliberation_cases")
public class DeliberationCase {
    private String id;                      // UUID
    private String patientId;               // Patient ID
    private String unifiedPatientJson;      // Normalized data
    private List<DeliberationRound> rounds; // All rounds for this case
    private int totalRounds;                // 1, 2, or 3
    private int maxRounds;                  // Always 3
    private boolean consensusReached;       // Final state
    private double highestFinalScore;       // Max confidence
    private String winningDiagnosis;        // Final diagnosis
    private boolean escalatedToHuman;       // Needs review
    // ... timestamps, transcripts
}
```

### DeliberationRound Entity
```java
@Entity
@Table(name = "deliberation_rounds")
public class DeliberationRound {
    private String id;
    private DeliberationCase deliberationCase;  // Parent case
    private int roundNumber;                    // 1, 2, or 3
    private String advocateProposal;            // Agent output
    private String simulatorAnalysis;
    private String inquisitorAudit;
    private String skepticCritique;
    private String judgeDecision;               // Full reasoning
    private Map<String, Double> roundScores;    // Score map
    private double highestScore;                // Best score this round
    private String feedbackForNextRound;        // Judge's guidance
    private boolean consensusReached;           // Met threshold?
}
```

---

## Service Methods

### DeliberationService

```java
// Create new case
DeliberationCase createCase(String patientId, String unifiedJson, int maxRounds);

// Save individual round (called after each phase 5)
DeliberationRound saveRound(DeliberationCase case, int roundNumber, 
    String proposal, String sim, String inq, String skep, CortexDecision decision);

// Check if max rounds reached
boolean hasReachedMaxRounds(DeliberationCase case);

// Consensus state transition
void markConsensusReached(DeliberationCase case, CortexDecision decision, String transcript);

// Escalation state transition
void markNonConsensus(DeliberationCase case, String reason, String transcript);

// Retrieve all rounds for audit
List<DeliberationRound> getAuditTrail(String caseId);

// Statistics
CaseStatistics getCaseStatistics();
```

---

## Persistence Flow in CortexOrchestrator

```
executeDeliberationLoop(rawPatientData, patientId):
  1. Create DeliberationCase → database
  2. For round 1 to MAX_ROUNDS:
     a. Advocate, Simulator, Inquisitor, Skeptic phases
     b. Judge deliberates → CortexDecision
     c. SAVE ROUND to database ← NEW!
     d. Check consensus >= 0.90
     e. If consensus: markConsensusReached() → database, break
     f. Else if round < MAX_ROUNDS: append feedback, continue
  3. If exit loop without consensus:
     markNonConsensus() → database, escalate to human
  4. Return formatted result
```

---

## Audit Trail Example

```json
{
  "case_id": "550e8400-e29b-41d4-a716-446655440000",
  "patient_id": "P001",
  "total_rounds": 3,
  "consensus_reached": false,
  "escalated_to_human": true,
  "rounds": [
    {
      "round_number": 1,
      "highest_score": 0.72,
      "winning_hypothesis": "CAD",
      "feedback_for_next_round": "Confidence improving. Additional imaging would help."
    },
    {
      "round_number": 2,
      "highest_score": 0.75,
      "winning_hypothesis": "CAD",
      "feedback_for_next_round": "Continue stress testing. Look for contraindications."
    },
    {
      "round_number": 3,
      "highest_score": 0.80,
      "winning_hypothesis": "CAD",
      "feedback_for_next_round": "Max rounds reached. Recommend human intervention."
    }
  ],
  "escalation_reason": "Exhausted max 3 rounds without reaching consensus threshold of 0.90"
}
```

---

## Common Issues & Troubleshooting

### Issue: Tests fail with "No database"
**Solution**: Add `@DataJpaTest` or `@SpringBootTest` with H2 test database configured in `application-test.properties`

### Issue: "Table not found: DELIBERATION_CASES"
**Solution**: Ensure Flyway migrations are run or use `ddl-auto: create-drop` for tests

### Issue: Round scores not persisting
**Solution**: Verify `@ElementCollection` mapping on `roundScores` Map in DeliberationRound.java

### Issue: Case not found after save
**Solution**: Add `entityManager.flush()` in integration tests to force persistence

---

## Next Steps

1. **Run all tests**:
   ```bash
   mvn clean test
   ```

2. **Add database migrations** (Flyway):
   ```sql
   -- src/main/resources/db/migration/V1_0__create_deliberation_tables.sql
   CREATE TABLE deliberation_cases (...)
   CREATE TABLE deliberation_rounds (...)
   ```

3. **Add rest endpoint to query case audit trail**:
   ```java
   @GetMapping("/api/v1/cases/{caseId}/audit-trail")
   public List<DeliberationRound> getAuditTrail(@PathVariable String caseId) {
       return deliberationService.getAuditTrail(caseId);
   }
   ```

4. **Add statistics endpoint**:
   ```java
   @GetMapping("/api/v1/statistics")
   public CaseStatistics getStatistics() {
       return deliberationService.getCaseStatistics();
   }
   ```

5. **Create dashboard** to visualize:
   - Consensus rate over time
   - Average rounds per case
   - Most common diagnoses
   - Escalation reasons
