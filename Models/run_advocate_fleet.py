import torch
import sys
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

ADAPTER_MAP = {
    "cardiac": "./train_cardiac_advocate_adapter",
}

def run_fleet(adapter_name, patient_input):
    if adapter_name not in ADAPTER_MAP:
        print(f"Error: Adapter '{adapter_name}' not found.")
        return

    base_model_id = "Qwen/Qwen2.5-0.5B-Instruct"
    tokenizer = AutoTokenizer.from_pretrained(base_model_id)
    base_model = AutoModelForCausalLM.from_pretrained(base_model_id)
    model = PeftModel.from_pretrained(base_model, ADAPTER_MAP[adapter_name])

    prompt = f"Patient: {patient_input} Advocate:"
    inputs = tokenizer(prompt, return_tensors="pt")

    outputs = model.generate(
        **inputs,
        max_new_tokens=150,
        pad_token_id=tokenizer.eos_token_id,
        eos_token_id=tokenizer.eos_token_id,
        do_sample=True,
        temperature=0.7
    )
    full_text = tokenizer.decode(outputs[0], skip_special_tokens=True)

    # Clean the output: Split by "Advocate:" and take the last part, or just the part after the prompt
    if "Advocate:" in full_text:
        response = full_text.split("Advocate:", 1)[-1].strip()
        # Further clean if the model repeated the header
        response = response.replace("Advocate:", "").strip()
        return response

    return full_text

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python run_advocate_fleet.py [cardiac] \"Patient Data\"")
    else:
        print(run_fleet(sys.argv[1], sys.argv[2]))