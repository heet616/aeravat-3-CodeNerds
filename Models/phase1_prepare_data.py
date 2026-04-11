"""
CORTEX-X Phase 1 — Data Preparation
=====================================
Downloads and filters training data for all 6 Advocates from HuggingFace.
Produces one .jsonl file per Advocate in ./data/<advocate>/phase1_cpt.jsonl

Run this FIRST before any training.

Usage:
    python phase1_prepare_data.py

Output structure:
    data/
      cardiac/
        phase1_cpt.jsonl       ← plain text, next-token pretraining
        phase2_sft.jsonl       ← instruction format, reasoning fine-tune
      pulmonary/...
      gi/...
      psych/...
      vascular/...
      rare/...
"""

import json
import os
from pathlib import Path
from datasets import load_dataset

BASE_DIR  = Path(__file__).resolve().parent
DATA_DIR  = BASE_DIR / "data"

# ─────────────────────────────────────────────────────────────
# Advocate → specialty filter mapping
# These map each Advocate to the subject tags in medmcqa
# and the config name in HPAI-BSC/medical-specialities
# ─────────────────────────────────────────────────────────────
ADVOCATES = {
    "cardiac": {
        "medmcqa_subjects":  ["Cardiology", "Medicine"],
        "hpai_config":       "Cardiology",
        "mtsamples_keyword": "cardiovascular",
        "description":       "Cardiac Advocate — argues for cardiac diagnoses",
    },
    "pulmonary": {
        "medmcqa_subjects":  ["Respiratory Medicine", "Medicine"],
        "hpai_config":       "Respiratory",
        "mtsamples_keyword": "pulmonary",
        "description":       "Pulmonary Advocate — argues for respiratory diagnoses",
    },
    "gi": {
        "medmcqa_subjects":  ["Gastroenterology", "Medicine", "Surgery"],
        "hpai_config":       "Gastroenterology",
        "mtsamples_keyword": "gastroenterology",
        "description":       "GI Advocate — argues for gastrointestinal diagnoses",
    },
    "psych": {
        "medmcqa_subjects":  ["Psychiatry", "Medicine"],
        "hpai_config":       None,   # not available in HPAI — use medmcqa only
        "mtsamples_keyword": "psychiatry",
        "description":       "Psychiatric Advocate — argues for psychiatric diagnoses",
    },
    "vascular": {
        "medmcqa_subjects":  ["Surgery", "Cardiology", "Medicine"],
        "hpai_config":       None,
        "mtsamples_keyword": "vascular",
        "description":       "Vascular Advocate — argues for vascular diagnoses",
    },
    "rare": {
        "medmcqa_subjects":  [],    # uses ALL remaining subjects
        "hpai_config":       None,
        "mtsamples_keyword": None,
        "description":       "Rare/Other Advocate — argues for uncommon diagnoses",
    },
}


# ─────────────────────────────────────────────────────────────
# STEP 1A — MedRAG textbooks (foundation for ALL Advocates)
# Plain text. Used in Phase 1 CPT for every model.
# ─────────────────────────────────────────────────────────────
def download_textbooks():
    print("\n[1A] Downloading MedRAG/textbooks (shared foundation)...")
    try:
        ds = load_dataset("MedRAG/textbooks", split="train", trust_remote_code=True)
        out_path = DATA_DIR / "shared" / "textbooks_cpt.jsonl"
        out_path.parent.mkdir(parents=True, exist_ok=True)

        count = 0
        with out_path.open("w") as f:
            for row in ds:
                text = row.get("content") or row.get("text") or row.get("contents") or ""
                text = text.strip()
                if len(text) < 100:
                    continue
                f.write(json.dumps({"text": text}) + "\n")
                count += 1

        print(f"    ✓ {count} textbook chunks → {out_path}")
        return str(out_path)

    except Exception as e:
        print(f"    ✗ Textbook download failed: {e}")
        print("      Skipping — training will proceed without textbook layer")
        return None


# ─────────────────────────────────────────────────────────────
# STEP 1B — MedMCQA (specialty reasoning, per Advocate)
# Each row: question + explanation. The explanation IS the
# reasoning chain. Filter by subject per Advocate.
# ─────────────────────────────────────────────────────────────
def download_medmcqa(advocate_name, subjects):
    print(f"\n[1B] Downloading medmcqa for {advocate_name} | subjects: {subjects}")
    try:
        ds = load_dataset("openlifescienceai/medmcqa", split="train", trust_remote_code=True)

        records = []
        for row in ds:
            subject = str(row.get("subject_name", "")).strip()

            # For "rare" advocate — use everything NOT covered by other advocates
            if advocate_name == "rare":
                covered = set()
                for adv in ADVOCATES.values():
                    covered.update(adv["medmcqa_subjects"])
                if subject in covered:
                    continue
            else:
                if subject not in subjects:
                    continue

            question    = str(row.get("question",  "")).strip()
            explanation = str(row.get("exp",       "")).strip()
            answer      = str(row.get("cop",       "")).strip()   # correct option index
            opa = str(row.get("opa", ""))
            opb = str(row.get("opb", ""))
            opc = str(row.get("opc", ""))
            opd = str(row.get("opd", ""))

            if not question or not explanation or len(explanation) < 30:
                continue

            # Build options string
            options = f"A) {opa}  B) {opb}  C) {opc}  D) {opd}"

            records.append({
                "question":    question,
                "options":     options,
                "explanation": explanation,
                "subject":     subject,
            })

        out_path = DATA_DIR / advocate_name / "medmcqa_raw.jsonl"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with out_path.open("w") as f:
            for r in records:
                f.write(json.dumps(r) + "\n")

        print(f"    ✓ {len(records)} medmcqa records → {out_path}")
        return records

    except Exception as e:
        print(f"    ✗ medmcqa download failed: {e}")
        return []


# ─────────────────────────────────────────────────────────────
# STEP 1C — HPAI-BSC/medical-specialities (pre-split by specialty)
# ─────────────────────────────────────────────────────────────
def download_hpai(advocate_name, config_name):
    if not config_name:
        print(f"\n[1C] {advocate_name}: no HPAI config — skipping")
        return []

    print(f"\n[1C] Downloading HPAI-BSC/medical-specialities config={config_name}...")
    try:
        ds = load_dataset(
            "HPAI-BSC/medical-specialities",
            config_name,
            split="test",
            trust_remote_code=True,
        )

        records = []
        for row in ds:
            question = str(row.get("question", "")).strip()
            options  = str(row.get("options",  "")).strip()
            answer   = str(row.get("answer",   "")).strip()
            if not question:
                continue
            records.append({
                "question": question,
                "options":  options,
                "answer":   answer,
                "source":   "hpai",
            })

        out_path = DATA_DIR / advocate_name / "hpai_raw.jsonl"
        with out_path.open("w") as f:
            for r in records:
                f.write(json.dumps(r) + "\n")

        print(f"    ✓ {len(records)} HPAI records → {out_path}")
        return records

    except Exception as e:
        print(f"    ✗ HPAI download failed for {config_name}: {e}")
        return []


# ─────────────────────────────────────────────────────────────
# STEP 1D — MTSamples filter (you already have this file)
# Adds clinical note language layer per Advocate
# ─────────────────────────────────────────────────────────────
def filter_mtsamples(advocate_name, keyword):
    mtsamples_path = BASE_DIR / "mtsamples.csv"
    if not mtsamples_path.exists() or not keyword:
        print(f"\n[1D] {advocate_name}: MTSamples not found or no keyword — skipping")
        return []

    print(f"\n[1D] Filtering MTSamples for {advocate_name} | keyword={keyword}...")
    try:
        import pandas as pd
        df = pd.read_csv(mtsamples_path)
        df = df.dropna(subset=["transcription"])

        # Filter by specialty column
        mask = df["medical_specialty"].str.lower().str.contains(keyword, na=False)
        filtered = df[mask]

        records = []
        for _, row in filtered.iterrows():
            text = str(row["transcription"]).strip()
            if len(text) < 100:
                continue
            records.append({"text": text, "source": "mtsamples", "specialty": keyword})

        out_path = DATA_DIR / advocate_name / "mtsamples_raw.jsonl"
        with out_path.open("w") as f:
            for r in records:
                f.write(json.dumps(r) + "\n")

        print(f"    ✓ {len(records)} MTSamples notes → {out_path}")
        return records

    except Exception as e:
        print(f"    ✗ MTSamples filter failed: {e}")
        return []


# ─────────────────────────────────────────────────────────────
# STEP 1E — PTB-XL reports (Cardiac Advocate only)
# ─────────────────────────────────────────────────────────────
def add_ptbxl_to_cardiac():
    ptbxl_path = BASE_DIR / "ptb-xl-a-large-publicly-available-electrocardiography-dataset-1.0.3" / "ptbxl_database.csv"
    if not ptbxl_path.exists():
        print("\n[1E] PTB-XL not found — skipping")
        return []

    print("\n[1E] Adding PTB-XL reports to cardiac corpus...")
    try:
        import pandas as pd
        df = pd.read_csv(ptbxl_path)
        df = df.dropna(subset=["report"])

        records = []
        for _, row in df.iterrows():
            report = str(row["report"]).strip()
            scp    = str(row.get("scp_codes", ""))
            age    = row.get("age", "unknown")
            sex    = "male" if row.get("sex", 1) == 1 else "female"
            if not report or report == "nan":
                continue
            text = f"ECG report for {age}-year-old {sex}: {report}. Diagnosis codes: {scp}."
            records.append({"text": text, "source": "ptbxl"})

        out_path = DATA_DIR / "cardiac" / "ptbxl_raw.jsonl"
        with out_path.open("w") as f:
            for r in records:
                f.write(json.dumps(r) + "\n")

        print(f"    ✓ {len(records)} PTB-XL records → {out_path}")
        return records

    except Exception as e:
        print(f"    ✗ PTB-XL failed: {e}")
        return []


# ─────────────────────────────────────────────────────────────
# ASSEMBLE Phase 1 CPT corpus (plain text, next-token prediction)
# and Phase 2 SFT corpus (instruction format)
# ─────────────────────────────────────────────────────────────
def assemble_phase1_cpt(advocate_name, textbook_path):
    """Merge all plain text sources into one CPT file."""
    print(f"\n[ASSEMBLE CPT] {advocate_name}...")
    out_path = DATA_DIR / advocate_name / "phase1_cpt.jsonl"
    count = 0

    with out_path.open("w") as out:
        # 1. Shared textbooks
        if textbook_path and Path(textbook_path).exists():
            with open(textbook_path) as f:
                for line in f:
                    out.write(line)
                    count += 1

        # 2. MTSamples plain text
        mt_path = DATA_DIR / advocate_name / "mtsamples_raw.jsonl"
        if mt_path.exists():
            with mt_path.open() as f:
                for line in f:
                    r = json.loads(line)
                    out.write(json.dumps({"text": r["text"]}) + "\n")
                    count += 1

        # 3. PTB-XL (cardiac only)
        ptbxl_path = DATA_DIR / advocate_name / "ptbxl_raw.jsonl"
        if ptbxl_path.exists():
            with ptbxl_path.open() as f:
                for line in f:
                    r = json.loads(line)
                    out.write(json.dumps({"text": r["text"]}) + "\n")
                    count += 1

    print(f"    ✓ Phase 1 CPT: {count} plain text records → {out_path}")


def assemble_phase2_sft(advocate_name, advocate_cfg):
    """
    Convert medmcqa + hpai records into instruction-response format.
    The 'explanation' field in medmcqa is the reasoning chain —
    this is what teaches the Advocate HOW to argue, not just what to know.
    """
    print(f"\n[ASSEMBLE SFT] {advocate_name}...")
    out_path = DATA_DIR / advocate_name / "phase2_sft.jsonl"
    description = advocate_cfg["description"]
    count = 0

    with out_path.open("w") as out:

        # From medmcqa — rich explanation field
        mq_path = DATA_DIR / advocate_name / "medmcqa_raw.jsonl"
        if mq_path.exists():
            with mq_path.open() as f:
                for line in f:
                    r = json.loads(line)
                    instruction = (
                        f"You are the {description}. "
                        f"Given the following clinical question, provide the strongest "
                        f"evidence-based argument for the most likely diagnosis. "
                        f"Acknowledge competing hypotheses and state your confidence.\n\n"
                        f"Question: {r['question']}\n"
                        f"Options: {r['options']}"
                    )
                    response = (
                        f"Clinical reasoning: {r['explanation']}\n"
                        f"Subject domain: {r['subject']}"
                    )
                    record = {
                        "instruction": instruction,
                        "input":       "",
                        "output":      response,
                        "source":      "medmcqa",
                    }
                    out.write(json.dumps(record) + "\n")
                    count += 1

        # From HPAI
        hpai_path = DATA_DIR / advocate_name / "hpai_raw.jsonl"
        if hpai_path.exists():
            with hpai_path.open() as f:
                for line in f:
                    r = json.loads(line)
                    instruction = (
                        f"You are the {description}. "
                        f"Evaluate the following clinical scenario and argue for the "
                        f"most appropriate diagnosis from your specialty perspective.\n\n"
                        f"Question: {r['question']}"
                    )
                    response = r.get("answer", "")
                    if not response:
                        continue
                    record = {
                        "instruction": instruction,
                        "input":       "",
                        "output":      response,
                        "source":      "hpai",
                    }
                    out.write(json.dumps(record) + "\n")
                    count += 1

    print(f"    ✓ Phase 2 SFT: {count} instruction records → {out_path}")


# ─────────────────────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("╔══════════════════════════════════════════╗")
    print("║  CORTEX-X Phase 1 — Data Preparation     ║")
    print("╚══════════════════════════════════════════╝")

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    # Download shared textbook corpus once
    textbook_path = download_textbooks()

    # Process each Advocate
    for advocate_name, cfg in ADVOCATES.items():
        print(f"\n{'='*55}")
        print(f"  Preparing: {advocate_name.upper()} ADVOCATE")
        print(f"{'='*55}")

        (DATA_DIR / advocate_name).mkdir(parents=True, exist_ok=True)

        # Download specialty data
        download_medmcqa(advocate_name, cfg["medmcqa_subjects"])
        download_hpai(advocate_name, cfg["hpai_config"])
        filter_mtsamples(advocate_name, cfg["mtsamples_keyword"])

        # Cardiac gets PTB-XL on top
        if advocate_name == "cardiac":
            add_ptbxl_to_cardiac()

        # Assemble final training files
        assemble_phase1_cpt(advocate_name, textbook_path)
        assemble_phase2_sft(advocate_name, cfg)

    print("\n" + "="*55)
    print("Data preparation complete.")
    print(f"Training files in: {DATA_DIR}")
    for adv in ADVOCATES:
        p1 = DATA_DIR / adv / "phase1_cpt.jsonl"
        p2 = DATA_DIR / adv / "phase2_sft.jsonl"
        p1_count = sum(1 for _ in open(p1)) if p1.exists() else 0
        p2_count = sum(1 for _ in open(p2)) if p2.exists() else 0
        print(f"  {adv:12s}  CPT: {p1_count:6d} records   SFT: {p2_count:6d} records")
    print("="*55)
    print("\nNext: run  python phase2_train_cpt.py  <advocate_name>")
    