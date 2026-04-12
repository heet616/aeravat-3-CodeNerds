-- Flyway Migration: Create CORTEX deliberation tables
-- Version: 1.0
-- Description: Initial schema for deliberation case and round persistence

CREATE TABLE IF NOT EXISTS deliberation_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id VARCHAR(100) NOT NULL,
    unified_patient_json TEXT,
    total_rounds INT DEFAULT 0,
    max_rounds INT DEFAULT 3,
    consensus_reached BOOLEAN DEFAULT FALSE,
    final_verdict TEXT,
    highest_final_score DOUBLE PRECISION,
    winning_diagnosis VARCHAR(255),
    escalated_to_human BOOLEAN DEFAULT FALSE,
    escalation_reason TEXT,
    full_transcript TEXT,
    initiated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    concluded_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_patient_id FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_deliberation_cases_patient_id ON deliberation_cases(patient_id);
CREATE INDEX idx_deliberation_cases_created_at ON deliberation_cases(created_at);
CREATE INDEX idx_deliberation_cases_consensus ON deliberation_cases(consensus_reached);
CREATE INDEX idx_deliberation_cases_escalated ON deliberation_cases(escalated_to_human);

-- ============================================================

CREATE TABLE IF NOT EXISTS deliberation_rounds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL,
    round_number INT NOT NULL,
    advocate_proposal TEXT,
    simulator_analysis TEXT,
    inquisitor_audit TEXT,
    skeptic_critique TEXT,
    judge_decision TEXT,
    highest_score DOUBLE PRECISION,
    winning_hypothesis VARCHAR(255),
    consensus_reached BOOLEAN DEFAULT FALSE,
    feedback_for_next_round TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_case_id FOREIGN KEY (case_id) REFERENCES deliberation_cases(id) ON DELETE CASCADE,
    CONSTRAINT uq_case_round UNIQUE (case_id, round_number)
);

CREATE INDEX idx_deliberation_rounds_case_id ON deliberation_rounds(case_id);
CREATE INDEX idx_deliberation_rounds_round_number ON deliberation_rounds(round_number);

-- ============================================================

CREATE TABLE IF NOT EXISTS case_final_scores (
    case_id UUID NOT NULL,
    diagnosis VARCHAR(255) NOT NULL,
    confidence_score DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (case_id, diagnosis),
    CONSTRAINT fk_case_final_scores FOREIGN KEY (case_id) REFERENCES deliberation_cases(id) ON DELETE CASCADE
);

CREATE INDEX idx_case_final_scores_case_id ON case_final_scores(case_id);

-- ============================================================

CREATE TABLE IF NOT EXISTS round_scores (
    round_id UUID NOT NULL,
    diagnosis VARCHAR(255) NOT NULL,
    confidence_score DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (round_id, diagnosis),
    CONSTRAINT fk_round_scores FOREIGN KEY (round_id) REFERENCES deliberation_rounds(id) ON DELETE CASCADE
);

CREATE INDEX idx_round_scores_round_id ON round_scores(round_id);

-- ============================================================
-- Audit Triggers
-- ============================================================

CREATE OR REPLACE FUNCTION update_deliberation_cases_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_deliberation_cases_updated_at ON deliberation_cases;
CREATE TRIGGER trigger_update_deliberation_cases_updated_at
    BEFORE UPDATE ON deliberation_cases
    FOR EACH ROW
    EXECUTE FUNCTION update_deliberation_cases_updated_at();

-- ============================================================
-- Views for Analytics
-- ============================================================

CREATE OR REPLACE VIEW v_case_statistics AS
SELECT
    COUNT(*) as total_cases,
    SUM(CASE WHEN consensus_reached THEN 1 ELSE 0 END) as consensus_cases,
    SUM(CASE WHEN escalated_to_human THEN 1 ELSE 0 END) as escalated_cases,
    ROUND(
        CAST(SUM(CASE WHEN consensus_reached THEN 1 ELSE 0 END) AS DECIMAL) /
        NULLIF(COUNT(*), 0) * 100, 2
    ) as consensus_rate_percent,
    AVG(total_rounds) as avg_rounds,
    MAX(created_at) as last_case_at
FROM deliberation_cases;

CREATE OR REPLACE VIEW v_patient_case_history AS
SELECT
    dc.patient_id,
    COUNT(*) as total_deliberations,
    SUM(CASE WHEN consensus_reached THEN 1 ELSE 0 END) as successful_cases,
    MAX(dc.created_at) as most_recent_at,
    (
        SELECT dr.winning_hypothesis
        FROM deliberation_rounds dr
        WHERE dr.case_id = dc.id
        ORDER BY dr.round_number DESC
        LIMIT 1
    ) as most_recent_diagnosis
FROM deliberation_cases dc
GROUP BY dc.patient_id;
