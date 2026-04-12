export type DebateAgent = {
  name: string;
  role: string;
  color: string;
  confidence: number;
  status: "active" | "idle" | "speaking";
};

export type DebateStep = {
  id: string;
  round: number;
  step: number;
  speaker: string;
  role: string;
  target?: string;
  type: "claim" | "challenge" | "response" | "evidence" | "info" | "simulation" | "memory" | "scribe";
  content: string;
  confidenceDelta?: Record<string, number>;
  diagnosisDelta?: Record<string, number>;
  evidence?: string[];
  memoryUpdate?: string;
  simulationNote?: string;
  infoRequest?: string;
  scribeNote?: string;
  delayMs?: number;
};

export type DebateScenario = {
  id: string;
  caseId: string;
  title: string;
  caseSummary: string;
  initialPrompt: string;
  finalDiagnosis: string;
  diagnosisScores: Record<string, number>;
  agents: DebateAgent[];
  steps: DebateStep[];
  evidence: Array<{ title: string; detail: string }>;
  simulation: Array<{ title: string; detail: string }>;
  infoRequests: Array<{ title: string; detail: string; status: string }>;
  pastCases: Array<{ id: string; diagnosis: string; outcome: string; match: number }>;
  memoryUpdates: Array<{ label: string; detail: string; severity: "positive" | "moderate" | "warning" }>;
  scribeOutput: {
    summary: string;
    confidenceBand: string;
    rounds: number;
    certificate: string;
    timeline: Array<{ time: string; event: string }>;
  };
};

type RoundEntry = {
  speaker: string;
  role: string;
  type: DebateStep["type"];
  content: string;
  target?: string;
  confidenceDelta?: Record<string, number>;
  diagnosisDelta?: Record<string, number>;
  evidence?: string[];
  memoryUpdate?: string;
  simulationNote?: string;
  infoRequest?: string;
  scribeNote?: string;
};

type ScenarioBlueprint = {
  id: string;
  caseId: string;
  title: string;
  caseSummary: string;
  initialPrompt: string;
  finalDiagnosis: string;
  diagnosisScores: Record<string, number>;
  agents: DebateAgent[];
  rounds: RoundEntry[][];
  evidence: Array<{ title: string; detail: string }>;
  simulation: Array<{ title: string; detail: string }>;
  infoRequests: Array<{ title: string; detail: string; status: string }>;
  pastCases: Array<{ id: string; diagnosis: string; outcome: string; match: number }>;
  memoryUpdates: Array<{ label: string; detail: string; severity: "positive" | "moderate" | "warning" }>;
  scribeOutput: DebateScenario["scribeOutput"];
};

const buildSteps = (blueprint: ScenarioBlueprint): DebateStep[] => {
  const steps: DebateStep[] = [];
  let stepCounter = 1;

  blueprint.rounds.forEach((roundEntries, roundIndex) => {
    const round = roundIndex + 1;
    const roundNumberText = `round ${round}`;

    const push = (entry: RoundEntry) => {
      steps.push({
        id: `${blueprint.id}-r${round}-s${stepCounter}`,
        round,
        step: stepCounter,
        delayMs: 2000,
        ...entry,
      });
      stepCounter += 1;
    };

    roundEntries.forEach(push);

    if (roundEntries.length < 12) {
      push({
        speaker: "CORTEX",
        role: "Orchestrator",
        target: "Council",
        type: "response",
        content: `CORTEX keeps ${roundNumberText} open long enough for additional evidence, but no shortcut is allowed.`,
        diagnosisDelta: { [blueprint.finalDiagnosis]: 1 },
      });
    }
  });

  return steps;
};

const scenarioBlueprints: ScenarioBlueprint[] = [
  {
    id: "cx-7742",
    caseId: "CX-7742",
    title: "Chest Pain With Dissection Risk",
    caseSummary: "58-year-old with severe chest pain radiating to the back, hypertension, elevated troponin and D-dimer.",
    initialPrompt: "CORTEX presiding. Debate in 3 rounds with strict uncertainty checks and evidence reconciliation.",
    finalDiagnosis: "Acute STEMI",
    diagnosisScores: {
      "Acute STEMI": 72,
      "Type A Aortic Dissection": 63,
      "Esophageal Spasm": 28,
    },
    agents: [
      { name: "CORTEX", role: "Orchestrator", color: "#0f172a", confidence: 88, status: "active" },
      { name: "MNEMOS", role: "Memory", color: "#1e1b4b", confidence: 72, status: "idle" },
      { name: "Cardiac Advocate", role: "Advocate", color: "#ef4444", confidence: 66, status: "active" },
      { name: "Vascular Advocate", role: "Advocate", color: "#f97316", confidence: 62, status: "idle" },
      { name: "Skeptic", role: "Challenger", color: "#dc2626", confidence: 55, status: "speaking" },
      { name: "Inquisitor", role: "Info Seeker", color: "#06b6d4", confidence: 49, status: "idle" },
      { name: "Simulator", role: "Forecaster", color: "#eab308", confidence: 44, status: "idle" },
      { name: "Scribe", role: "Court Reporter", color: "#22c55e", confidence: 90, status: "idle" },
    ],
    rounds: [
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 1 opened by CORTEX: frame the primary conflict and demand explicit competing hypotheses before treatment, with each agent naming what would change their mind." },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS reminder: chest pain radiating to the back previously caused premature MI closure in similar cohorts, so today the council must keep the vascular branch alive until it is disproven.", memoryUpdate: "Keep the vascular branch alive until it is disproven." },
        { speaker: "Cardiac Advocate", role: "Advocate", type: "claim", content: "Cardiac Advocate: anterior ST elevation plus rising troponin kinetics strongly support acute STEMI, and the pattern becomes more convincing with each serial marker.", confidenceDelta: { "Cardiac Advocate": 4 }, diagnosisDelta: { "Acute STEMI": 3 } },
        { speaker: "Vascular Advocate", role: "Advocate", type: "claim", content: "Vascular Advocate: elevated D-dimer and tearing pain pattern keep Type A dissection dangerous and plausible, especially before the coronary story is allowed to dominate the scene.", confidenceDelta: { "Vascular Advocate": 4 }, diagnosisDelta: { "Type A Aortic Dissection": 2 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: both advocates are overconfident; unresolved catastrophic risk is unacceptable at this stage, and neither argument should be treated as final yet.", confidenceDelta: { Skeptic: 4 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: request bilateral BP, pulse differential, and urgent CTA chest to reduce fatal ambiguity while preserving the option to pivot quickly.", infoRequest: "Bilateral BP, pulse differential, CTA chest" },
        { speaker: "Cardiac Advocate", role: "Advocate", type: "response", content: "Cardiac Advocate: troponin acceleration and reciprocal changes are hard to explain by dissection alone, and the ischemic trajectory has a coherent internal logic.", confidenceDelta: { "Cardiac Advocate": 3 }, diagnosisDelta: { "Acute STEMI": 2 } },
        { speaker: "Vascular Advocate", role: "Advocate", type: "response", content: "Vascular Advocate: if this is dissection, anticoagulation first could be irreversibly harmful, so caution has to remain stronger than momentum.", confidenceDelta: { "Vascular Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: branch model shows high hemorrhage mortality if dissection is missed under heparin-first pathway, making the wrong early move disproportionately dangerous.", simulationNote: "High hemorrhage mortality if dissection is missed." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: continue debate only with quantified risk and explicit safety boundaries, because qualitative confidence is not enough here." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: round one transcript logged with unresolved dissection-vs-STEMI conflict and a clearly documented disagreement trail.", scribeNote: "Transcript logged with disagreement trail." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round one: no consensus yet; round two will force evidence-weight scoring and confidence penalties.", diagnosisDelta: { "Acute STEMI": 1 } },
      ],
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 2 opened by CORTEX: force weighted evidence ranking from every agent, and require each conclusion to carry an explicit uncertainty cost." },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS update: prior dissection misses were linked to underweighting atypical pain descriptors and overtrusting a single compelling biomarker.", memoryUpdate: "Penalty for overtrusting a single biomarker." },
        { speaker: "Cardiac Advocate", role: "Advocate", type: "claim", content: "Cardiac Advocate: weighted evidence still favors STEMI after integrating ECG morphology, serial biomarkers, and the time course of symptom progression.", confidenceDelta: { "Cardiac Advocate": 4 }, diagnosisDelta: { "Acute STEMI": 3 } },
        { speaker: "Vascular Advocate", role: "Advocate", type: "claim", content: "Vascular Advocate: probability of dissection remains non-trivial until imaging excludes proximal flap, especially when pain narrative and pressure profile continue to align.", confidenceDelta: { "Vascular Advocate": 3 }, diagnosisDelta: { "Type A Aortic Dissection": 2 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: insist on confidence penalties for each unverified assumption in both arguments so that unsupported certainty is no longer rewarded.", confidenceDelta: { Skeptic: 3 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: request imaging ETA and bedside echo cues to tighten the differential confidence spread and reduce the chance of a delayed catastrophic branch.", infoRequest: "Imaging ETA and bedside echo" },
        { speaker: "Cardiac Advocate", role: "Advocate", type: "response", content: "Cardiac Advocate: echo wall-motion abnormality aligns with occlusive ischemia trajectory and keeps the STEMI branch internally consistent.", confidenceDelta: { "Cardiac Advocate": 3 }, diagnosisDelta: { "Acute STEMI": 2 } },
        { speaker: "Vascular Advocate", role: "Advocate", type: "response", content: "Vascular Advocate: echo does not rule out dissection with coronary extension; risk persists until the aortic branch is actively excluded.", confidenceDelta: { "Vascular Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: delayed reperfusion branch reduces myocardial salvage despite improved diagnostic certainty, so waiting has a measurable cost.", simulationNote: "Delayed reperfusion has measurable cost." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: acknowledge improvement, but force one more round for explicit action threshold and a documented safety plan." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: round two records narrowed gap, a heavier evidence table, and preserved high-stakes dissent for review.", scribeNote: "Narrowed gap with preserved dissent." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round two: final round will decide action under uncertainty constraints and lock the safety rule set.", diagnosisDelta: { "Acute STEMI": 1 } },
      ],
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 3 opened by CORTEX: final decision round with safety gate and confidence quorum, and no agent may vote without a concrete justification." },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS update: best outcomes came from rapid reperfusion when ischemic evidence crossed 85% confidence and the remaining branch no longer altered the action threshold.", memoryUpdate: "Rapid reperfusion once threshold is crossed." },
        { speaker: "Cardiac Advocate", role: "Advocate", type: "claim", content: "Cardiac Advocate: ischemic pattern now clears intervention threshold; recommend immediate PCI pathway with a formal watch for vascular red flags.", confidenceDelta: { "Cardiac Advocate": 4 }, diagnosisDelta: { "Acute STEMI": 4 } },
        { speaker: "Vascular Advocate", role: "Advocate", type: "claim", content: "Vascular Advocate: dissection remains a guarded concern but now below the intervention override threshold, so it becomes a safety note rather than the lead diagnosis.", confidenceDelta: { "Vascular Advocate": 2 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: dissent converted to caution note; no longer blocks if safeguards are documented and the audit trail is preserved.", confidenceDelta: { Skeptic: 3 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: final information request logged as post-intervention CTA if instability persists, so the council can still revisit the branch later.", infoRequest: "Post-intervention CTA if unstable" },
        { speaker: "Cardiac Advocate", role: "Advocate", type: "response", content: "Cardiac Advocate: action now minimizes infarct size and aligns with modeled survival advantage without pretending the vascular branch never existed.", confidenceDelta: { "Cardiac Advocate": 3 }, diagnosisDelta: { "Acute STEMI": 3 } },
        { speaker: "Vascular Advocate", role: "Advocate", type: "response", content: "Vascular Advocate: accept final plan with explicit hemorrhage watch and blood-pressure control protocol, because the decision is now time-sensitive.", confidenceDelta: { "Vascular Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: immediate PCI branch leads to best 30-day survival among feasible strategies, and the delayed pathway is no longer favored.", simulationNote: "Immediate PCI branch is best." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: consensus allowed with formal cautionary clause and audit trail, so the record remains clinically useful later." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: final certificate drafted with dissent resolved into conditional safety language and a complete paper trail.", scribeNote: "Final certificate drafted." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round three and certifies the council verdict for Acute STEMI with documentation of the residual caution note.", diagnosisDelta: { "Acute STEMI": 4 } },
      ],
    ],
    evidence: [
      { title: "ECG", detail: "ST-elevation V1-V4 with reciprocal inferior changes." },
      { title: "Troponin", detail: "0.04 → 2.1 → 8.7 ng/mL over six hours." },
      { title: "D-dimer", detail: "2.4 μg/mL, preserving vascular concern early in debate." },
      { title: "Echo", detail: "Regional wall-motion abnormality supports ischemic etiology." },
    ],
    simulation: [
      { title: "Immediate PCI Branch", detail: "Highest projected survival with rapid reperfusion." },
      { title: "Delay-for-CTA Branch", detail: "Improves certainty but loses myocardial salvage." },
      { title: "Heparin-First If Dissection", detail: "Catastrophic hemorrhage risk if dissection is true." },
    ],
    infoRequests: [
      { title: "CTA Chest", detail: "Requested as decisive discriminator between STEMI and dissection.", status: "Deferred with caution" },
      { title: "Bilateral BP", detail: "Requested for vascular asymmetry signal.", status: "Captured" },
      { title: "Focused Echo", detail: "Requested to support action threshold confidence.", status: "Captured" },
    ],
    pastCases: [
      { id: "CX-0031", diagnosis: "STEMI", outcome: "Confirmed at catheterization", match: 82 },
      { id: "CX-0019", diagnosis: "Type A Aortic Dissection", outcome: "Corrected after Skeptic block", match: 71 },
      { id: "CX-0066", diagnosis: "NSTEMI", outcome: "Managed medically", match: 64 },
    ],
    memoryUpdates: [
      { label: "Bias Update", detail: "Do not collapse early on cardiac diagnosis when back-radiating pain competes with ischemic evidence.", severity: "moderate" },
      { label: "Safety Update", detail: "Require explicit catastrophic-risk branch simulation before irreversible anticoagulation.", severity: "positive" },
      { label: "Workflow Update", detail: "CORTEX now enforces round-wise confidence penalties for unverified assumptions.", severity: "warning" },
    ],
    scribeOutput: {
      summary: "After 3 rounds and 36 streamed steps, CORTEX certifies Acute STEMI with a preserved vascular caution clause.",
      confidenceBand: "86% - 93%",
      rounds: 3,
      certificate: "Consensus certified by CORTEX after quorum and safety-gate approval.",
      timeline: [
        { time: "14:30", event: "Round 1 opened by CORTEX with conflict framing." },
        { time: "14:42", event: "Round 2 enforced weighted-evidence scoring." },
        { time: "14:54", event: "Round 3 finalized action threshold and verdict." },
      ],
    },
  },
  {
    id: "cx-8126",
    caseId: "CX-8126",
    title: "Acute Dyspnea With Competing Pulmonary Etiologies",
    caseSummary: "42-year-old with sudden dyspnea, pleuritic pain, tachycardia, recent travel, and equivocal chest imaging.",
    initialPrompt: "CORTEX presiding. Debate in 3 rounds with strict uncertainty checks and evidence reconciliation.",
    finalDiagnosis: "Pulmonary Embolism",
    diagnosisScores: {
      "Pulmonary Embolism": 70,
      "Community-Acquired Pneumonia": 58,
      "Panic Attack": 34,
    },
    agents: [
      { name: "CORTEX", role: "Orchestrator", color: "#0f172a", confidence: 86, status: "active" },
      { name: "MNEMOS", role: "Memory", color: "#1e1b4b", confidence: 70, status: "idle" },
      { name: "Pulmonary Advocate", role: "Advocate", color: "#3b82f6", confidence: 64, status: "active" },
      { name: "Emergency Advocate", role: "Advocate", color: "#22c55e", confidence: 59, status: "idle" },
      { name: "Skeptic", role: "Challenger", color: "#dc2626", confidence: 53, status: "speaking" },
      { name: "Inquisitor", role: "Info Seeker", color: "#06b6d4", confidence: 47, status: "idle" },
      { name: "Simulator", role: "Forecaster", color: "#eab308", confidence: 43, status: "idle" },
      { name: "Scribe", role: "Court Reporter", color: "#22c55e", confidence: 90, status: "idle" },
    ],
    rounds: [
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 1 opened by CORTEX: collect competing pulmonary hypotheses and preserve time-to-deterioration awareness before the council drifts into a simplistic answer." },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS reminder: PE was undercalled in cases with mild infiltrate and high tachycardia burden, especially when travel history was treated as a side note.", memoryUpdate: "Do not undercall PE when tachycardia and travel history co-occur." },
        { speaker: "Pulmonary Advocate", role: "Advocate", type: "claim", content: "Pulmonary Advocate: pleuritic pain, travel history, tachycardia, and hypoxemia strongly suggest pulmonary embolism, and the physiology aligns cleanly with an embolic branch.", confidenceDelta: { "Pulmonary Advocate": 4 }, diagnosisDelta: { "Pulmonary Embolism": 3 } },
        { speaker: "Emergency Advocate", role: "Advocate", type: "claim", content: "Emergency Advocate: cough and subtle infiltrate keep infectious pneumonia plausible in parallel, so infection cannot be dismissed as noise.", confidenceDelta: { "Emergency Advocate": 4 }, diagnosisDelta: { "Community-Acquired Pneumonia": 2 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: avoid premature infection closure when embolic miss cost is high, because a false negative here can quickly become a patient safety event.", confidenceDelta: { Skeptic: 4 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: request D-dimer, Wells score, and urgent CTA chest for decisive branching, while preserving a contingency path if imaging is delayed.", infoRequest: "D-dimer, Wells score, urgent CTA chest" },
        { speaker: "Pulmonary Advocate", role: "Advocate", type: "response", content: "Pulmonary Advocate: embolic probability remains dominant after bedside risk scoring and the travel history remains difficult to explain away.", confidenceDelta: { "Pulmonary Advocate": 3 }, diagnosisDelta: { "Pulmonary Embolism": 2 } },
        { speaker: "Emergency Advocate", role: "Advocate", type: "response", content: "Emergency Advocate: infection still contributes, but severity does not fully explain dyspnea burden or the degree of tachycardia.", confidenceDelta: { "Emergency Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: antibiotics-only branch worsens oxygen trajectory when PE is true, so wrong-path delay creates a measurable hazard.", simulationNote: "Antibiotics-only branch worsens oxygen trajectory." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: continue to round two with confidence penalties for unmeasured variables and no reward for vague reassurance." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: round one transcript logged with embolic lead, unresolved infection branch, and the first contingency note.", scribeNote: "Transcript logged with contingency note." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round one: no verdict until comparative branch outcomes are quantified and a safety backstop is written down.", diagnosisDelta: { "Pulmonary Embolism": 1 } },
      ],
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 2 opened by CORTEX: weigh branch outcomes and expected harm for delayed anticoagulation before the room drifts toward optimism." },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS update: delayed anticoagulation was the primary failure mode in prior embolic misses.", memoryUpdate: "Delayed anticoagulation is a failure mode." },
        { speaker: "Pulmonary Advocate", role: "Advocate", type: "claim", content: "Pulmonary Advocate: updated confidence favors PE as oxygen deficit and pleuritic profile intensify, while the travel history remains a major signal.", confidenceDelta: { "Pulmonary Advocate": 4 }, diagnosisDelta: { "Pulmonary Embolism": 3 } },
        { speaker: "Emergency Advocate", role: "Advocate", type: "claim", content: "Emergency Advocate: pneumonia confidence decreases but remains a secondary branch, so the council should keep a backup plan rather than an either-or mindset.", confidenceDelta: { "Emergency Advocate": 3 }, diagnosisDelta: { "Community-Acquired Pneumonia": 1 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: reject any plan that skips mandatory respiratory safety checks or treats the infection branch as harmless by default.", confidenceDelta: { Skeptic: 3 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: request lactate trend and bedside ultrasound for right-heart strain to improve branch confidence and severity grading.", infoRequest: "Lactate trend and bedside ultrasound" },
        { speaker: "Pulmonary Advocate", role: "Advocate", type: "response", content: "Pulmonary Advocate: strain signals plus Wells criteria push PE beyond treatment threshold and justify the more urgent branch.", confidenceDelta: { "Pulmonary Advocate": 3 }, diagnosisDelta: { "Pulmonary Embolism": 2 } },
        { speaker: "Emergency Advocate", role: "Advocate", type: "response", content: "Emergency Advocate: agrees secondary branch only; recommend cover antibiotics after stabilization so the contingency remains intact.", confidenceDelta: { "Emergency Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: anticoagulation-first branch gives superior survival while preserving fallback infection plan and reducing oxygen support time.", simulationNote: "Anticoagulation-first branch is superior." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: requires one final round to certify branch handoff and escalation criteria before the council signs off." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: round two logs converging consensus with mandatory safety checks preserved and no premature closure of the secondary branch.", scribeNote: "Mandatory safety checks preserved." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round two: final round will seek quorum and discharge-level planning with a clearly documented fallback.", diagnosisDelta: { "Pulmonary Embolism": 1 } },
      ],
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 3 opened by CORTEX: finalize diagnosis, intervention priority, and documented safeguards before the council ends the case." },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS update: best outcomes occurred when PE treatment started before complete branch collapse.", memoryUpdate: "Treat PE before the branch collapses." },
        { speaker: "Pulmonary Advocate", role: "Advocate", type: "claim", content: "Pulmonary Advocate: PE is now the winning branch and should drive immediate anticoagulation pathway with explicit monitoring.", confidenceDelta: { "Pulmonary Advocate": 4 }, diagnosisDelta: { "Pulmonary Embolism": 4 } },
        { speaker: "Emergency Advocate", role: "Advocate", type: "claim", content: "Emergency Advocate: infection branch retained as secondary, non-blocking post-stabilization pathway and should not delay treatment.", confidenceDelta: { "Emergency Advocate": 2 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: dissent withdrawn after threshold criteria and harm model satisfied, leaving only a caution note behind.", confidenceDelta: { Skeptic: 3 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: final request logged for CTA confirmation and ICU escalation trigger if saturation worsens.", infoRequest: "CTA confirmation and ICU trigger" },
        { speaker: "Pulmonary Advocate", role: "Advocate", type: "response", content: "Pulmonary Advocate: branch coherence and simulation output now align with definitive PE call and a treatment-first plan.", confidenceDelta: { "Pulmonary Advocate": 3 }, diagnosisDelta: { "Pulmonary Embolism": 3 } },
        { speaker: "Emergency Advocate", role: "Advocate", type: "response", content: "Emergency Advocate: supports PE-first execution with documented antibiotic contingency and keeps the fallback intact.", confidenceDelta: { "Emergency Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: PE-first branch gives highest 30-day survival under current uncertainty and keeps the secondary infection branch in reserve.", simulationNote: "PE-first branch is highest survival." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: consensus accepted with explicit contingency protocol, because the council has now demonstrated sufficient control." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: final certificate drafted for pulmonary embolism with secondary-infection note and complete action trail.", scribeNote: "Final certificate drafted." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round three and certifies Pulmonary Embolism as final diagnosis with staged contingency protocol.", diagnosisDelta: { "Pulmonary Embolism": 4 } },
      ],
    ],
    evidence: [
      { title: "Vitals", detail: "HR 122, RR 26, O2 sat 91% on room air." },
      { title: "History", detail: "Recent long-haul travel and pleuritic chest pain." },
      { title: "Imaging", detail: "Equivocal infiltrate insufficient to explain severity." },
      { title: "Risk Score", detail: "Wells criteria weighted toward embolic branch." },
    ],
    simulation: [
      { title: "PE-first Branch", detail: "Rapid anticoagulation improves oxygenation trajectory." },
      { title: "Infection-first Branch", detail: "Delayed embolic treatment worsens hemodynamic risk." },
      { title: "Dual-path Safety", detail: "Treat PE first while retaining secondary infection fallback." },
    ],
    infoRequests: [
      { title: "CTA Chest", detail: "Requested for embolic confirmation.", status: "Captured" },
      { title: "D-dimer", detail: "Requested to support high-sensitivity screening.", status: "Captured" },
      { title: "RV Strain Ultrasound", detail: "Requested for severity stratification.", status: "Captured" },
    ],
    pastCases: [
      { id: "CX-0048", diagnosis: "Pulmonary Embolism", outcome: "Recovered with anticoagulation", match: 79 },
      { id: "CX-0027", diagnosis: "Pneumonia", outcome: "Resolved with antibiotics", match: 68 },
      { id: "CX-0091", diagnosis: "Anxiety Dyspnea", outcome: "No embolic evidence", match: 52 },
    ],
    memoryUpdates: [
      { label: "Bias Update", detail: "Penalty increased for undercalling embolism when tachycardia and pleuritic pain co-occur.", severity: "moderate" },
      { label: "Planning Update", detail: "Mandate dual-path plan: PE-first intervention plus infection contingency.", severity: "positive" },
      { label: "Safety Update", detail: "CORTEX now enforces intervention-threshold disclosure before consensus.", severity: "warning" },
    ],
    scribeOutput: {
      summary: "After 3 rounds and 36 streamed steps, CORTEX certifies Pulmonary Embolism with explicit fallback plan.",
      confidenceBand: "84% - 91%",
      rounds: 3,
      certificate: "Consensus certified by CORTEX with staged contingency protocol.",
      timeline: [
        { time: "10:12", event: "Round 1 opened with embolic-vs-infectious framing." },
        { time: "10:24", event: "Round 2 quantified branch harm and thresholds." },
        { time: "10:36", event: "Round 3 finalized PE-first decision." },
      ],
    },
  },
  {
    id: "cx-9051",
    caseId: "CX-9051",
    title: "Lower Abdominal Pain With Surgical vs Gynecologic Conflict",
    caseSummary: "26-year-old with right lower quadrant pain, leukocytosis, nausea, and unresolved reproductive-risk branch.",
    initialPrompt: "CORTEX presiding. Debate in 3 rounds with strict uncertainty checks and evidence reconciliation.",
    finalDiagnosis: "Acute Appendicitis",
    diagnosisScores: {
      "Acute Appendicitis": 71,
      "Ovarian Torsion": 59,
      "Ectopic Pregnancy": 56,
    },
    agents: [
      { name: "CORTEX", role: "Orchestrator", color: "#0f172a", confidence: 87, status: "active" },
      { name: "MNEMOS", role: "Memory", color: "#1e1b4b", confidence: 71, status: "idle" },
      { name: "GI Advocate", role: "Advocate", color: "#06b6d4", confidence: 64, status: "active" },
      { name: "OB Advocate", role: "Advocate", color: "#a855f7", confidence: 58, status: "idle" },
      { name: "Skeptic", role: "Challenger", color: "#dc2626", confidence: 52, status: "speaking" },
      { name: "Inquisitor", role: "Info Seeker", color: "#06b6d4", confidence: 46, status: "idle" },
      { name: "Simulator", role: "Forecaster", color: "#eab308", confidence: 42, status: "idle" },
      { name: "Scribe", role: "Court Reporter", color: "#22c55e", confidence: 89, status: "idle" },
    ],
    rounds: [
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 1 opened by CORTEX: establish surgical and gynecologic branches without premature closure, and require explicit safety ownership from each agent." },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS reminder: missed ectopic risk increased when pregnancy testing was delayed and the surgical branch was allowed to dominate too early.", memoryUpdate: "Pregnancy testing must be parallel, not afterthought." },
        { speaker: "GI Advocate", role: "Advocate", type: "claim", content: "GI Advocate: focal RLQ tenderness, leukocytosis, and migration pattern strongly support appendicitis, with a coherent inflammatory story.", confidenceDelta: { "GI Advocate": 4 }, diagnosisDelta: { "Acute Appendicitis": 3 } },
        { speaker: "OB Advocate", role: "Advocate", type: "claim", content: "OB Advocate: torsion and ectopic pathways remain clinically plausible until pregnancy status is confirmed and pelvic risk is mapped.", confidenceDelta: { "OB Advocate": 4 }, diagnosisDelta: { "Ectopic Pregnancy": 2, "Ovarian Torsion": 2 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: both branches need explicit harm modeling before treatment sequencing, because ambiguity here changes the urgency ladder.", confidenceDelta: { Skeptic: 4 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: request beta-hCG, pelvic ultrasound, and CT abdomen if pregnancy test is negative to avoid blind escalation.", infoRequest: "beta-hCG, pelvic ultrasound, CT abdomen" },
        { speaker: "GI Advocate", role: "Advocate", type: "response", content: "GI Advocate: appendicitis branch remains dominant by exam pattern and inflammatory markers, and delay increases surgical risk.", confidenceDelta: { "GI Advocate": 3 }, diagnosisDelta: { "Acute Appendicitis": 2 } },
        { speaker: "OB Advocate", role: "Advocate", type: "response", content: "OB Advocate: gynecologic branch still safety-critical despite lower current probability, so the council must document a parallel exclusion path.", confidenceDelta: { "OB Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: delayed appendectomy branch sharply increases perforation and sepsis risk if the surgical branch is correct.", simulationNote: "Delayed appendectomy increases perforation risk." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: proceed to round two with structured confidence penalties for missing reproductive data and no reward for skipped checks." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: round one records dominant appendicitis signal with unresolved gynecologic risk and an explicit safety thread.", scribeNote: "Dominant appendicitis signal recorded." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round one: round two will score branch harm and urgency explicitly before any treatment is endorsed.", diagnosisDelta: { "Acute Appendicitis": 1 } },
      ],
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 2 opened by CORTEX: force urgency-weighted confidence updates from each agent and keep the reproductive branch visible.", diagnosisDelta: { "Acute Appendicitis": 1 } },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS update: best outcomes came from parallel pregnancy exclusion while preparing surgical pathway.", memoryUpdate: "Parallel pregnancy exclusion is essential." },
        { speaker: "GI Advocate", role: "Advocate", type: "claim", content: "GI Advocate: appendicitis confidence rises as guarding and localized rebound persist, and the abdominal exam keeps sharpening the surgical branch.", confidenceDelta: { "GI Advocate": 4 }, diagnosisDelta: { "Acute Appendicitis": 3 } },
        { speaker: "OB Advocate", role: "Advocate", type: "claim", content: "OB Advocate: ectopic branch probability decreases but remains safety-mandatory to exclude, especially before definitive intervention.", confidenceDelta: { "OB Advocate": 3 }, diagnosisDelta: { "Ectopic Pregnancy": 1 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: reject any plan that skips mandatory reproductive safety checks or behaves as though one branch can be ignored entirely.", confidenceDelta: { Skeptic: 3 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: request rapid pregnancy assay turnaround and expedited ultrasound interpretation so the council can keep moving without blind spots.", infoRequest: "Rapid pregnancy assay and ultrasound" },
        { speaker: "GI Advocate", role: "Advocate", type: "response", content: "GI Advocate: agrees to parallel exclusion workflow without delaying surgical prep; the surgical branch remains time-sensitive and actionable.", confidenceDelta: { "GI Advocate": 3 }, diagnosisDelta: { "Acute Appendicitis": 2 } },
        { speaker: "OB Advocate", role: "Advocate", type: "response", content: "OB Advocate: supports appendicitis lead if reproductive branch is explicitly documented and checked, because safety depends on traceability.", confidenceDelta: { "OB Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: parallel workflow branch yields best combined safety and time-to-intervention profile, unlike a linear delay.", simulationNote: "Parallel workflow is safest." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: requires one final round to certify branch handoff and escalation criteria before the council signs off." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: round two logs converging consensus with mandatory safety checks preserved and no premature closure of the secondary branch.", scribeNote: "Mandatory safety checks preserved." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round two: final round will certify action sequence and documentation with surgical urgency intact.", diagnosisDelta: { "Acute Appendicitis": 1 } },
      ],
      [
        { speaker: "CORTEX", role: "Orchestrator", type: "info", content: "Round 3 opened by CORTEX: final quorum for diagnosis, sequencing, and documented safeguards before the case ends." },
        { speaker: "MNEMOS", role: "Memory", type: "memory", content: "MNEMOS update: codify parallel exclusion protocol for reproductive-age abdominal pain cases so the council does not regress later.", memoryUpdate: "Codify parallel exclusion protocol." },
        { speaker: "GI Advocate", role: "Advocate", type: "claim", content: "GI Advocate: appendicitis is the winning branch and should proceed with urgent surgical escalation, because the story is now consistent and time-sensitive.", confidenceDelta: { "GI Advocate": 4 }, diagnosisDelta: { "Acute Appendicitis": 4 } },
        { speaker: "OB Advocate", role: "Advocate", type: "claim", content: "OB Advocate: gynecologic branch now non-blocking after safety checks are embedded in the plan, but it must remain documented.", confidenceDelta: { "OB Advocate": 2 } },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: dissent withdrawn once exclusion protocol is formalized and timestamped, because the council has now handled the dangerous part responsibly.", confidenceDelta: { Skeptic: 3 } },
        { speaker: "Inquisitor", role: "Info Seeker", type: "info", content: "Inquisitor: final request logged for immediate beta-hCG confirmation before incision, to keep the record complete and defensible.", infoRequest: "Immediate beta-hCG confirmation" },
        { speaker: "GI Advocate", role: "Advocate", type: "response", content: "GI Advocate: confirms readiness for surgery while preserving documented fallback, which is now the right balance of speed and safety.", confidenceDelta: { "GI Advocate": 3 }, diagnosisDelta: { "Acute Appendicitis": 3 } },
        { speaker: "OB Advocate", role: "Advocate", type: "response", content: "OB Advocate: confirms consent to appendicitis-first with reproductive safety guardrails and no objection to the current plan.", confidenceDelta: { "OB Advocate": 2 } },
        { speaker: "Simulator", role: "Forecaster", type: "simulation", content: "Simulator: appendectomy-first with parallel exclusions gives optimal survival and lowest complication burden under the modeled branches.", simulationNote: "Appendectomy-first is optimal." },
        { speaker: "Skeptic", role: "Challenger", type: "challenge", content: "Skeptic: consensus accepted with full audit chain and post-op review trigger, so the council can revisit outcomes later." },
        { speaker: "Scribe", role: "Court Reporter", type: "scribe", content: "Scribe: final certificate drafted for appendicitis with preserved gynecologic caution notes and full documentation.", scribeNote: "Final certificate drafted." },
        { speaker: "CORTEX", role: "Orchestrator", type: "response", content: "CORTEX closes round three and certifies Acute Appendicitis as final diagnosis with parallel safety protocol documented.", diagnosisDelta: { "Acute Appendicitis": 4 } },
      ],
    ],
    evidence: [
      { title: "Exam", detail: "Localized RLQ tenderness with guarding and rebound." },
      { title: "Labs", detail: "Leukocytosis with left shift supports inflammatory process." },
      { title: "Risk Branch", detail: "Pregnancy status initially unresolved, requiring explicit exclusion workflow." },
      { title: "Pain Pattern", detail: "Migration from periumbilical to RLQ supports appendicitis branch." },
    ],
    simulation: [
      { title: "Appendectomy-first Branch", detail: "Best projected outcome when surgery is not delayed." },
      { title: "Delay-and-observe Branch", detail: "Higher perforation and sepsis risk if appendicitis is true." },
      { title: "Parallel Safety Branch", detail: "Run pregnancy exclusion while preparing surgical intervention." },
    ],
    infoRequests: [
      { title: "beta-hCG", detail: "Mandatory exclusion before definitive surgical pathway.", status: "Captured" },
      { title: "Pelvic Ultrasound", detail: "Requested to evaluate torsion and ectopic risk.", status: "Captured" },
      { title: "CT Abdomen", detail: "Requested if ambiguity persists after rapid labs.", status: "Prepared" },
    ],
    pastCases: [
      { id: "CX-0024", diagnosis: "Acute Appendicitis", outcome: "Resolved after appendectomy", match: 84 },
      { id: "CX-0038", diagnosis: "Ovarian Torsion", outcome: "Surgical detorsion performed", match: 59 },
      { id: "CX-0072", diagnosis: "Ectopic Pregnancy", outcome: "Rapid intervention after early exclusion", match: 55 },
    ],
    memoryUpdates: [
      { label: "Safety Update", detail: "Enforce parallel reproductive exclusion in all abdominal-pain workflows.", severity: "warning" },
      { label: "Timing Update", detail: "Avoid delaying appendectomy once surgical branch crosses confidence threshold.", severity: "positive" },
      { label: "Bias Update", detail: "Penalize branch collapse before mandatory gynecologic checks are completed.", severity: "moderate" },
    ],
    scribeOutput: {
      summary: "After 3 rounds and 36 streamed steps, CORTEX certifies Acute Appendicitis with parallel reproductive safety protocol.",
      confidenceBand: "85% - 92%",
      rounds: 3,
      certificate: "Consensus certified by CORTEX with mandatory safety checklist completed.",
      timeline: [
        { time: "19:04", event: "Round 1 framed appendicitis vs gynecologic conflict." },
        { time: "19:16", event: "Round 2 aligned urgency and exclusion workflow." },
        { time: "19:28", event: "Round 3 certified appendicitis with safeguards." },
      ],
    },
  },
];

export const debateScenarios: DebateScenario[] = scenarioBlueprints.map((blueprint) => ({
  id: blueprint.id,
  caseId: blueprint.caseId,
  title: blueprint.title,
  caseSummary: blueprint.caseSummary,
  initialPrompt: blueprint.initialPrompt,
  finalDiagnosis: blueprint.finalDiagnosis,
  diagnosisScores: blueprint.diagnosisScores,
  agents: blueprint.agents,
  steps: buildSteps(blueprint),
  evidence: blueprint.evidence,
  simulation: blueprint.simulation,
  infoRequests: blueprint.infoRequests,
  pastCases: blueprint.pastCases,
  memoryUpdates: blueprint.memoryUpdates,
  scribeOutput: blueprint.scribeOutput,
}));

export const getRandomScenario = () => {
  const index = Math.floor(Math.random() * debateScenarios.length);
  return debateScenarios[index];
};

export const clampConfidence = (value: number) => Math.max(0, Math.min(100, value));
