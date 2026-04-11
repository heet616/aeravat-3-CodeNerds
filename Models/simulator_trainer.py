"""
simulator_trainer.py

Lightweight training-only script to build and save a LoRA adapter
from the prescriptions corpus. No server code included.

Usage:
  python simulator_trainer.py train [adapter_name]

By default the adapter path is taken from ADAPTER_MAP; you can pass
an explicit adapter name present in ADAPTER_MAP.
"""
import os
import json
import argparse
import torch

from transformers import AutoTokenizer, AutoModelForCausalLM, TrainingArguments, Trainer, DataCollatorForLanguageModeling
from datasets import Dataset
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training


APP_DIR = os.path.dirname(__file__)
CORPUS_PATH = os.path.join(APP_DIR, "prescriptions_aggregated.json")
BASE_MODEL_ID = "Qwen/Qwen2.5-0.5B-Instruct"

# Where to save adapters by logical name. Update if you want different paths.
ADAPTER_MAP = {
    "cardiac": os.path.join(APP_DIR, "train_cardiac_advocate_adapter"),
}


def load_examples_from_corpus(min_chars=40):
    if not os.path.exists(CORPUS_PATH):
        raise FileNotFoundError(f"Corpus not found: {CORPUS_PATH}")

    with open(CORPUS_PATH, "r", encoding="utf-8") as f:
        items = json.load(f)

    examples = []
    for it in items:
        name = it.get("name", "")
        sections = it.get("sections", {})
        # prefer adverse reactions section as a training target
        adv = sections.get("adverse_reactions") or sections.get("adverse reactions") or ""
        if not adv or len(adv) < min_chars:
            # fall back to clinical_pharmacology or warnings
            adv = sections.get("clinical_pharmacology") or sections.get("warnings_and_precautions") or ""
        if not adv or len(adv) < min_chars:
            continue

        prompt = (
            f"Instruction: Summarize the main adverse reactions and monitoring recommendations for the drug {name}.\n\n"
            "Context:\n"
            f"{adv}\n\n"
            "Answer:"
        )
        text = prompt + " " + adv
        examples.append({"text": text})

    return examples


def tokenize_and_prepare_dataset(tokenizer, examples, max_length=1024):
    ds = Dataset.from_list(examples)

    def tokenize_fn(ex):
        return tokenizer(ex["text"], truncation=True, max_length=max_length)

    tokenized = ds.map(tokenize_fn, batched=False, remove_columns=["text"])
    return tokenized


def train_adapter(
    adapter_output_dir: str,
    base_model_id: str = BASE_MODEL_ID,
    num_train_epochs: int = 1,
    per_device_train_batch_size: int = 2,
    max_length: int = 1024,
):
    print("Preparing training examples from corpus...")
    examples = load_examples_from_corpus()
    if len(examples) == 0:
        raise RuntimeError("No suitable training examples found in corpus.")

    print(f"Found {len(examples)} examples; loading tokenizer and base model {base_model_id}...")
    tokenizer = AutoTokenizer.from_pretrained(base_model_id, trust_remote_code=True)
    model = AutoModelForCausalLM.from_pretrained(base_model_id, trust_remote_code=True)

    tokenized = tokenize_and_prepare_dataset(tokenizer, examples, max_length=max_length)
    data_collator = DataCollatorForLanguageModeling(tokenizer=tokenizer, mlm=False)

    # prepare model for PEFT LoRA training
    model = prepare_model_for_kbit_training(model)
    lora_config = LoraConfig(
        r=8,
        lora_alpha=32,
        target_modules=["q_proj", "v_proj", "k_proj", "o_proj"],
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
    )
    model = get_peft_model(model, lora_config)

    training_args = TrainingArguments(
        output_dir=adapter_output_dir + "_train",
        num_train_epochs=num_train_epochs,
        per_device_train_batch_size=per_device_train_batch_size,
        logging_steps=10,
        save_strategy="no",
        fp16=torch.cuda.is_available(),
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=tokenized,
        data_collator=data_collator,
    )

    print("Starting training (this may take time depending on your hardware)...")
    trainer.train()

    os.makedirs(adapter_output_dir, exist_ok=True)
    print(f"Saving adapter to {adapter_output_dir}...")
    model.save_pretrained(adapter_output_dir)
    print("Adapter saved.")


def main():
    parser = argparse.ArgumentParser(description="Train a LoRA adapter from the prescriptions corpus.")
    sub = parser.add_subparsers(dest="cmd")

    t = sub.add_parser("train", help="Train adapter")
    t.add_argument("adapter_name", nargs="?", help="Adapter key from ADAPTER_MAP to save into")
    t.add_argument("--epochs", type=int, default=1)
    t.add_argument("--batch-size", type=int, default=2)

    args = parser.parse_args()

    if args.cmd == "train":
        adapter_name = args.adapter_name or list(ADAPTER_MAP.keys())[0]
        if adapter_name not in ADAPTER_MAP:
            raise KeyError(f"Adapter name '{adapter_name}' not in ADAPTER_MAP: {list(ADAPTER_MAP.keys())}")
        outdir = ADAPTER_MAP[adapter_name]
        train_adapter(
            adapter_output_dir=outdir,
            num_train_epochs=args.epochs,
            per_device_train_batch_size=args.batch_size,
        )
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
