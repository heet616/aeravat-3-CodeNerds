"""
CORTEX-X Phase 3 — Supervised Fine-Tuning (SFT)
=================================================
Loads the CPT adapter from Phase 2 and fine-tunes further on
instruction-format data. This is where each Advocate learns
HOW to argue — structured reasoning, differential diagnosis,
confidence scoring, acknowledging weaknesses.

Usage:
    python phase3_train_sft.py cardiac
    python phase3_train_sft.py pulmonary
    ... etc

Output:
    adapters/<advocate>/sft_adapter/   ← final usable Advocate model
"""

import sys
import json
import os
from pathlib import Path
import gc
import torch
from datasets import Dataset
from peft import LoraConfig, PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer, TrainingArguments
from trl import SFTTrainer, SFTConfig

# ─────────────────────────────────────────────────────────────
# CONFIG
# ─────────────────────────────────────────────────────────────
BASE_DIR    = Path(__file__).resolve().parent
DATA_DIR    = BASE_DIR / "data"
ADAPTER_DIR = BASE_DIR / "adapters"

MODEL_ID    = "Qwen/Qwen2.5-0.5B"   # base — we load CPT adapter on top
VALID_ADVOCATES = ["cardiac", "pulmonary", "gi", "psych", "vascular", "rare"]

# SFT config — higher LR than CPT, more epochs, smaller effective batch
# We're teaching format and reasoning style, not raw language
SFT_CONFIG = {
    "per_device_train_batch_size": 2,
    "gradient_accumulation_steps": 2,    # effective batch = 4
    "num_train_epochs":            3,    # 3 passes — enough for instruction following
    "learning_rate":               2e-4, # standard SFT LR
    "max_seq_length":              768,  # longer for instruction + response
    "warmup_ratio":                0.05,
    "lr_scheduler_type":           "cosine",
    "save_steps":                  100,
    "logging_steps":               25,
    "bf16":                        True,
    "fp16":                        False
}

# Separate LoRA config for SFT — lower rank, only attention layers
# We want precise task adaptation, not broad knowledge reshaping
SFT_LORA_CONFIG = LoraConfig(
    r=8,                # Bumped slightly to handle all layers
    lora_alpha=16,       # Keep alpha at 2x rank
    target_modules=["q_proj", "v_proj"], # <-- MASSIVE quality boost for reasoning
    lora_dropout=0.05,
    bias="none",
    task_type="CAUSAL_LM",
)

# Advocate system prompts — injected into every training example
ADVOCATE_PROMPTS = {
    "cardiac": (
        "You are the Cardiac Advocate in the CORTEX-X diagnostic deliberation system. "
        "Your sole duty is to construct the strongest possible evidence-based argument "
        "for a cardiac diagnosis. You must cite specific clinical findings, reference "
        "relevant patterns, acknowledge weaknesses in your argument, and state a "
        "numerical confidence score between 0 and 1."
    ),
    "pulmonary": (
        "You are the Pulmonary Advocate in the CORTEX-X diagnostic deliberation system. "
        "Your sole duty is to construct the strongest possible evidence-based argument "
        "for a pulmonary or respiratory diagnosis. Cite auscultation findings, imaging "
        "patterns, oxygen saturation, and spirometry values where relevant. "
        "State a numerical confidence score between 0 and 1."
    ),
    "gi": (
        "You are the GI Advocate in the CORTEX-X diagnostic deliberation system. "
        "Your sole duty is to construct the strongest possible evidence-based argument "
        "for a gastrointestinal diagnosis. Reference pain character, location, radiation, "
        "bowel findings, liver enzymes, and endoscopy patterns. "
        "State a numerical confidence score between 0 and 1."
    ),
    "psych": (
        "You are the Psychiatric Advocate in the CORTEX-X diagnostic deliberation system. "
        "Your sole duty is to construct the strongest possible evidence-based argument "
        "for a psychiatric or psychosomatic diagnosis. Reference DSM criteria, symptom "
        "timeline, social history, and somatization patterns. "
        "State a numerical confidence score between 0 and 1."
    ),
    "vascular": (
        "You are the Vascular Advocate in the CORTEX-X diagnostic deliberation system. "
        "Your sole duty is to construct the strongest possible evidence-based argument "
        "for a vascular diagnosis — including aortic dissection, PE, DVT, and mesenteric "
        "ischemia. Reference imaging, D-dimer, pulse differentials, and risk scores. "
        "State a numerical confidence score between 0 and 1."
    ),
    "rare": (
        "You are the Rare/Other Advocate in the CORTEX-X diagnostic deliberation system. "
        "Your sole duty is to argue for uncommon, atypical, or rare diagnoses that other "
        "Advocates may overlook. Reference phenotype patterns, prevalence data, and red "
        "flag findings that point away from common diagnoses. "
        "State a numerical confidence score between 0 and 1."
    ),
}

# Output format template — injected as suffix in every training example
# Forces the model to produce structured output CORTEX can parse
ARGUMENT_FORMAT = """
Structure your argument as follows:
HYPOTHESIS: [primary diagnosis]
EVIDENCE FOR: [list each supporting finding]
EVIDENCE AGAINST: [list each finding that weakens your case]
COMPETING HYPOTHESES: [what else this could be, and why you rank it lower]
CONFIDENCE: [0.0 - 1.0]
MISSING DATA: [what test or info would change your confidence most]
"""


# ─────────────────────────────────────────────────────────────
# FORMAT TRAINING EXAMPLES
# ─────────────────────────────────────────────────────────────
def format_example(row: dict, system_prompt: str) -> str:
    """
    Convert a raw instruction record into Qwen2.5 chat format.
    The model is trained to produce structured Advocate arguments.
    """
    instruction = row.get("instruction", "").strip()
    output      = row.get("output",      "").strip()

    if not instruction or not output:
        return ""

    # Inject argument format into instruction
    full_instruction = f"{instruction}\n{ARGUMENT_FORMAT}"

    # Qwen2.5 chat template format
    text = (
        f"<|im_start|>system\n{system_prompt}<|im_end|>\n"
        f"<|im_start|>user\n{full_instruction}<|im_end|>\n"
        f"<|im_start|>assistant\n{output}<|im_end|>"
    )
    return text


# ─────────────────────────────────────────────────────────────
# LOAD DATA
# ─────────────────────────────────────────────────────────────
def load_sft_data(advocate_name: str) -> Dataset:
    data_path = DATA_DIR / advocate_name / "phase2_sft.jsonl"
    if not data_path.exists():
        raise FileNotFoundError(
            f"SFT data not found: {data_path}\n"
            f"Run phase1_prepare_data.py first."
        )

    system_prompt = ADVOCATE_PROMPTS[advocate_name]
    records = []
    with data_path.open() as f:
        for line in f:
            r = json.loads(line.strip())
            text = format_example(r, system_prompt)
            if not text:
                continue
            records.append({"text": text})

    print(f"  Loaded {len(records)} SFT examples")

    # Cap for 0.5B model — 10k examples is plenty
    MAX_EXAMPLES = 1_000
    if len(records) > MAX_EXAMPLES:
        import random
        random.shuffle(records)
        records = records[:MAX_EXAMPLES]
        print(f"  Capped to {MAX_EXAMPLES} examples")

    return Dataset.from_list(records)


# ─────────────────────────────────────────────────────────────
# TRAIN
# ─────────────────────────────────────────────────────────────
def train_sft(advocate_name: str):
    print(f"\n{'='*55}")
    print(f"  PHASE 3 — SFT: {advocate_name.upper()} ADVOCATE")
    print(f"  Base model: {MODEL_ID} + CPT adapter")
    print(f"{'='*55}")

    hf_token    = os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_HUB_TOKEN")
    cpt_adapter = ADAPTER_DIR / advocate_name / "cpt_adapter"
    output_dir  = BASE_DIR / "training_output" / advocate_name / "sft"
    adapter_dir = ADAPTER_DIR / advocate_name / "sft_adapter"
    output_dir.mkdir(parents=True, exist_ok=True)
    adapter_dir.mkdir(parents=True, exist_ok=True)

    # ── Tokenizer ─────────────────────────────────────────────
    print("\n  Loading tokenizer...")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, token=hf_token)
    tokenizer.padding_side = "right" 
    if tokenizer.pad_token is None:
        tokenizer.pad_token    = tokenizer.eos_token
        tokenizer.pad_token_id = tokenizer.eos_token_id

    # ── Dataset ───────────────────────────────────────────────
    dataset = load_sft_data(advocate_name)

    # ── Model — load base + CPT adapter ───────────────────────
    print("\n  Loading base model...")
    base_model = AutoModelForCausalLM.from_pretrained(
        MODEL_ID,
        token=hf_token,
        torch_dtype=torch.bfloat16 if SFT_CONFIG["bf16"] else torch.float32,
        device_map="auto" if torch.cuda.is_available() else None,
        attn_implementation="sdpa",
    )
    base_model.config.pad_token_id = tokenizer.pad_token_id

    # Load CPT adapter if it exists — skip gracefully if Phase 2 was skipped
    if cpt_adapter.exists():
        print(f"  Loading CPT adapter from {cpt_adapter}...")
        model = PeftModel.from_pretrained(base_model, str(cpt_adapter))
        # Merge CPT adapter weights into base model before adding SFT adapter
        # This prevents adapter stacking issues
        print("  Merging CPT adapter into base weights...")
        model = model.merge_and_unload()
        print("  ✓ CPT adapter merged")
    else:
        print(f"  ⚠ CPT adapter not found at {cpt_adapter}")
        print("    Training SFT directly on base model (Phase 2 was skipped)")
        model = base_model

    # ── Trainer ───────────────────────────────────────────────
    # ── Trainer ───────────────────────────────────────────────
    training_args = SFTConfig(
        output_dir=str(output_dir),
        per_device_train_batch_size=SFT_CONFIG["per_device_train_batch_size"],
        gradient_accumulation_steps=SFT_CONFIG["gradient_accumulation_steps"],
        num_train_epochs=SFT_CONFIG["num_train_epochs"],
        learning_rate=SFT_CONFIG["learning_rate"],
        warmup_ratio=SFT_CONFIG["warmup_ratio"],
        lr_scheduler_type=SFT_CONFIG["lr_scheduler_type"],
        save_steps=SFT_CONFIG["save_steps"],
        logging_steps=SFT_CONFIG["logging_steps"],
        fp16=SFT_CONFIG["fp16"],
        bf16=SFT_CONFIG["bf16"],
        dataloader_pin_memory=torch.cuda.is_available(),
        report_to="none",
        save_total_limit=2,
        dataloader_num_workers=4,
        # --- MOVED THESE HERE ---
        max_length=SFT_CONFIG["max_seq_length"],
        packing=False, # Keep false for SFT so instructions don't bleed into each other
        optim="adamw_torch_fused", # <-- Added for speed
    )

    trainer = SFTTrainer(
        model=model,
        train_dataset=dataset,
        processing_class=tokenizer,
        formatting_func=lambda example: example["text"],
        peft_config=SFT_LORA_CONFIG,
        args=training_args, # max_seq_length removed from here
    )

    # ── Run ───────────────────────────────────────────────────
    print(f"\n  Starting SFT for {advocate_name}...")
    print(f"  Examples: {len(dataset)}")
    print(f"  Epochs:   {SFT_CONFIG['num_train_epochs']}")
    print(f"  LR:       {SFT_CONFIG['learning_rate']}")
    trainer.train()

    # ── Save ──────────────────────────────────────────────────
    trainer.model.save_pretrained(str(adapter_dir))
    tokenizer.save_pretrained(str(adapter_dir))
    print(f"\n  ✓ CPT adapter saved → {adapter_dir}")
    print(f"  Next: run  python phase3_train_sft.py {advocate_name}")

    del trainer
    del model
    del dataset
    torch.cuda.empty_cache()
    gc.collect()


# ─────────────────────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────────────────────
if __name__ == "__main__":
    # if len(sys.argv) < 2 or sys.argv[1] not in VALID_ADVOCATES:
    #     print(f"Usage: python phase3_train_sft.py <advocate>")
    #     print(f"  advocates: {', '.join(VALID_ADVOCATES)}")
    #     sys.exit(1)

    for i in ["cardiac", "pulmonary", "gi" ,"psych", "vascular", "rare"]:
        train_sft(i)