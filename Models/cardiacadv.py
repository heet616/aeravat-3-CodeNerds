import json
import os
from pathlib import Path

import torch
from datasets import Dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer, TrainingArguments
from trl import SFTTrainer

BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "cardiac_data.json"
OUTPUT_DIR = BASE_DIR / "train_cardiac_advocate_output"
ADAPTER_DIR = BASE_DIR / "train_cardiac_advocate_adapter"

def train():
    hf_token = os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_HUB_TOKEN")

    if not hf_token:
        print("Warning: No HF_TOKEN found. Proceeding with anonymous access.")
    else:
        print("HF_TOKEN detected. Authenticating...")

    with DATA_FILE.open("r", encoding="utf-8") as f:
        data = json.load(f)

    dataset = Dataset.from_list([
        {"text": f"Patient: {x['clinical_data']} Advocate: {x['advocacy_argument']}"} for x in data
    ])

    model_id = "Qwen/Qwen2.5-0.5B-Instruct"
    tokenizer = AutoTokenizer.from_pretrained(model_id, token=hf_token)

    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
        tokenizer.pad_token_id = tokenizer.eos_token_id

    model = AutoModelForCausalLM.from_pretrained(model_id, token=hf_token)
    model.config.pad_token_id = tokenizer.pad_token_id

    trainer = SFTTrainer(
        model=model,
        train_dataset=dataset,
        processing_class=tokenizer,
        formatting_func=lambda example: example["text"],
        peft_config=LoraConfig(r=8, target_modules=["q_proj", "v_proj"]),
        args=TrainingArguments(
            output_dir=str(OUTPUT_DIR),
            per_device_train_batch_size=1,
            num_train_epochs=5,
            learning_rate=2e-4,
            dataloader_pin_memory=torch.cuda.is_available(),
            report_to="none",
        )
    )

    print("Starting training...")
    trainer.train()

    trainer.model.save_pretrained(str(ADAPTER_DIR))
    print(f"Training complete. Adapter saved in {ADAPTER_DIR}")

if __name__ == "__main__":
    train()