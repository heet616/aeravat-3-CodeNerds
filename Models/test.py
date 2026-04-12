import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel
from pathlib import Path

# 1. Setup paths and IDs
BASE_MODEL_ID = "Qwen/Qwen2.5-0.5B"
ADAPTER_PATH = Path("./adapters/pulmonary/sft_adapter") 

print("Loading tokenizer and base model...")
tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL_ID)
base_model = AutoModelForCausalLM.from_pretrained(
    BASE_MODEL_ID,
    torch_dtype=torch.bfloat16,
    device_map="auto"
)

# 2. Attach your trained LoRA adapter
print(f"Loading trained weights from {ADAPTER_PATH}...")
model = PeftModel.from_pretrained(base_model, str(ADAPTER_PATH))

# 3. Define the Prompt Components
system_prompt = (
    "You are the Lead Psychiatric & Psychosomatic Advocate within the CORTEX-X Multi-Agent Diagnostic System. "
    "Your core mandate is to rigorously evaluate the clinical presentation exclusively through the lens of psychiatry. "
    "Even when symptoms appear overtly physiological (e.g., chest pain, diaphoresis), "
    "your duty is to construct the most compelling argument for a psychiatric etiology. "
    "Reference DSM criteria, symptom timeline, and somatization patterns. "
    "State a numerical confidence score between 0.0 and 1.0."
    "Follow the format strictly and give output in json format."
)

clinical_case = "Patient is a 55yo male presenting with crushing substernal chest pain, radiating to the left arm. BP is 160/90. Diaphoretic."

# 4. Manually format the prompt (Crucial for Base Models)
# This matches the <|im_start|> format used in your training script
raw_prompt = (
    f"<|im_start|>system\n{system_prompt}<|im_end|>\n"
    f"<|im_start|>user\nCLINICAL CASE:\n{clinical_case}\n\n"
    f"Structure your argument as follows:\n"
    f"HYPOTHESIS:\nEVIDENCE FOR:\nEVIDENCE AGAINST:\nCOMPETING HYPOTHESES:\n"
    f"CONFIDENCE:\nMISSING DATA:<|im_end|>\n"
    f"<|im_start|>assistant\n"
)

inputs = tokenizer(raw_prompt, return_tensors="pt").to(model.device)

# 5. Generate Response
print("\nThinking...\n" + "="*40)
with torch.no_grad():
    outputs = model.generate(
        **inputs,
        max_new_tokens=400,
        temperature=0.1,      # Lower temperature for more consistent formatting
        repetition_penalty=1.1, 
        do_sample=True,
        pad_token_id=tokenizer.eos_token_id
    )

# 6. Print Result
response = tokenizer.decode(outputs[0][inputs["input_ids"].shape[-1]:], skip_special_tokens=True)
print(response)