"""
CORTEX-X Phase 2 — Continued Pretraining (CPT)
================================================
Trains the BASE Qwen model on plain medical text for one Advocate.
This is next-token prediction — no instruction format, no Q&A.
It teaches the model WHAT medical language means before it learns
to reason with it.

Usage:
    python phase2_train_cpt.py cardiac
    python phase2_train_cpt.py pulmonary
    python phase2_train_cpt.py gi
    python phase2_train_cpt.py psych
    python phase2_train_cpt.py vascular
    python phase2_train_cpt.py rare

    # Or train all sequentially:
    for adv in cardiac pulmonary gi psych vascular rare; do
        python phase2_train_cpt.py $adv
    done

Output:
    adapters/<advocate>/cpt_adapter/   ← LoRA adapter after CPT
"""

import sys
import json
import os
from pathlib import Path

import torch
from datasets import Dataset
from peft import LoraConfig
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    DataCollatorForLanguageModeling,
)
from trl import SFTTrainer, SFTConfig   

# ─────────────────────────────────────────────────────────────
# CONFIG
# ─────────────────────────────────────────────────────────────
BASE_DIR    = Path(__file__).resolve().parent
DATA_DIR    = BASE_DIR / "data"
ADAPTER_DIR = BASE_DIR / "adapters"

# Use the BASE model for CPT (not Instruct)
# Base model learns raw language patterns better without instruction tuning
MODEL_ID    = "Qwen/Qwen2.5-0.5B"       # swap to 7B when you have GPU budget

VALID_ADVOCATES = ["cardiac", "pulmonary", "gi", "psych", "vascular", "rare"]

# CPT training config — conservative settings
# Lower LR than SFT because we're nudging weights, not rewriting them
CPT_CONFIG = {
    "per_device_train_batch_size": 2,
    "gradient_accumulation_steps": 8,    # effective batch = 16
    "num_train_epochs":            1,    # 1 pass over corpus for CPT
    "learning_rate":               1e-5, # LOW — we're nudging, not rewriting
    "max_seq_length":              512,
    "warmup_ratio":                0.05,
    "lr_scheduler_type":           "cosine",
    "save_steps":                  200,
    "logging_steps":               50,
    "bf16":                        torch.cuda.is_bf16_supported() if torch.cuda.is_available() else False,
    "fp16":                       (not torch.cuda.is_bf16_supported()) if torch.cuda.is_available() else True,  # set True if GPU supports it
}

LORA_CONFIG = LoraConfig(
    r=8,                          # higher rank for CPT vs SFT
    lora_alpha=32,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj",
                    "gate_proj", "up_proj", "down_proj"],
    lora_dropout=0.05,
    bias="none",
    task_type="CAUSAL_LM",
)


# ─────────────────────────────────────────────────────────────
# LOAD DATA
# ─────────────────────────────────────────────────────────────
def load_cpt_data(advocate_name: str, tokenizer, max_seq_length: int):
    data_path = DATA_DIR / advocate_name / "phase1_cpt.jsonl"
    if not data_path.exists():
        raise FileNotFoundError(
            f"CPT data not found: {data_path}\n"
            f"Run phase1_prepare_data.py first."
        )

    print(f"  Loading CPT data from {data_path}...")
    records = []
    with data_path.open() as f:
        for line in f:
            r = json.loads(line.strip())
            text = r.get("text", "").strip()
            if len(text) < 50:
                continue
            records.append({"text": text})

    print(f"  Loaded {len(records)} plain text records")

    # Sample cap — for 0.5B model, 50k records is plenty for CPT
    # Remove cap when scaling to 7B
    MAX_RECORDS = 1_000
    if len(records) > MAX_RECORDS:
        import random
        random.shuffle(records)
        records = records[:MAX_RECORDS]
        print(f"  Capped to {MAX_RECORDS} records for this run")

    return Dataset.from_list(records)


# ─────────────────────────────────────────────────────────────
# TRAIN
# ─────────────────────────────────────────────────────────────
def train_cpt(advocate_name: str):
    print(f"\n{'='*55}")
    print(f"  PHASE 2 — CPT: {advocate_name.upper()} ADVOCATE")
    print(f"  Model: {MODEL_ID}")
    print(f"{'='*55}")

    hf_token = os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_HUB_TOKEN")
    output_dir  = BASE_DIR / "training_output" / advocate_name / "cpt"
    adapter_dir = ADAPTER_DIR / advocate_name / "cpt_adapter"
    output_dir.mkdir(parents=True, exist_ok=True)
    adapter_dir.mkdir(parents=True, exist_ok=True)

    # ── Tokenizer ─────────────────────────────────────────────
    print("\n  Loading tokenizer...")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, token=hf_token)
    if tokenizer.pad_token is None:
        tokenizer.pad_token    = tokenizer.eos_token
        tokenizer.pad_token_id = tokenizer.eos_token_id

    # ── Dataset ───────────────────────────────────────────────
    dataset = load_cpt_data(advocate_name, tokenizer, CPT_CONFIG["max_seq_length"])

    # ── Model ─────────────────────────────────────────────────
    print("\n  Loading base model...")
    model = AutoModelForCausalLM.from_pretrained(
        MODEL_ID,
        token=hf_token,
        dtype=torch.bfloat16 if CPT_CONFIG["bf16"] else torch.float32,
        device_map="auto" if torch.cuda.is_available() else None,
        attn_implementation="sdpa",
    )
    model.config.pad_token_id = tokenizer.pad_token_id

    # ── Trainer ───────────────────────────────────────────────
    training_args = SFTConfig(
        output_dir=str(output_dir),
        per_device_train_batch_size=CPT_CONFIG["per_device_train_batch_size"],
        gradient_accumulation_steps=CPT_CONFIG["gradient_accumulation_steps"],
        num_train_epochs=CPT_CONFIG["num_train_epochs"],
        learning_rate=CPT_CONFIG["learning_rate"],
        warmup_steps=CPT_CONFIG["warmup_ratio"],
        lr_scheduler_type=CPT_CONFIG["lr_scheduler_type"],
        save_steps=CPT_CONFIG["save_steps"],
        logging_steps=CPT_CONFIG["logging_steps"],
        fp16=CPT_CONFIG["fp16"],
        bf16=CPT_CONFIG["bf16"],
        dataloader_pin_memory=torch.cuda.is_available(),
        report_to="none",
        save_total_limit=2,
        max_length=CPT_CONFIG["max_seq_length"], 
        packing=True,
        optim="adamw_torch_fused",
        dataloader_num_workers=4,
    )

    # For CPT we use SFTTrainer but format as plain text — no labels masked
    trainer = SFTTrainer(
        model=model,
        train_dataset=dataset,
        processing_class=tokenizer,
        formatting_func=lambda example: example["text"],
        peft_config=LORA_CONFIG,
        args=training_args,
    )

    # ── Run ───────────────────────────────────────────────────
    print(f"\n  Starting CPT for {advocate_name}...")
    print(f"  Records: {len(dataset)}")
    print(f"  Epochs:  {CPT_CONFIG['num_train_epochs']}")
    print(f"  LR:      {CPT_CONFIG['learning_rate']}")
    trainer.train()

    # ── Save ──────────────────────────────────────────────────
    trainer.model.save_pretrained(str(adapter_dir))
    tokenizer.save_pretrained(str(adapter_dir))
    print(f"\n  ✓ CPT adapter saved → {adapter_dir}")
    print(f"  Next: run  python phase3_train_sft.py {advocate_name}")


# ─────────────────────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────────────────────
if __name__ == "__main__":
    # if len(sys.argv) < 2 or sys.argv[1] not in VALID_ADVOCATES:
    #     print(f"Usage: python phase2_train_cpt.py <advocate>")
    #     print(f"  advocates: {', '.join(VALID_ADVOCATES)}")
    #     print(f"\n  Or train all:")
    #     print(f"  for adv in {' '.join(VALID_ADVOCATES)}; do")
    #     print(f"      python phase2_train_cpt.py $adv")
    #     print(f"  done")
    #     sys.exit(1)
    
    for i in ["pulmonary", "gi" ,"psych", "vascular", "rare"]:
    # for i in ["cardiac", "pulmonary", "gi" ,"psych", "vascular", "rare"]:
        train_cpt(i)