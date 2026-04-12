import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel
from pathlib import Path

BASE_MODEL_ID = "Qwen/Qwen3.5-0.5B"
ADAPTER_PATH = Path("./adapters/psych/sft_adapter") 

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

# 3. Create a prompt using the exact format it was trained on
system_prompt = (
    "You are the Psychiatric Advocate in the CORTEX-X diagnostic deliberation system. "
    "Your sole duty is to construct the strongest possible evidence-based argument "
    "for a psychiatric or psychosomatic diagnosis. Reference DSM criteria, symptom "
    "timeline, social history, and somatization patterns. "
    "State a numerical confidence score between 0 and 1."
)
clinical_case = "Patient is a 55yo male presenting with crushing substernal chest pain, radiating to the left arm. BP is 160/90. Diaphoretic."

# 4. Format into chat template
messages = [
    {"role": "system", "content": system_prompt},
    {"role": "user", "content": f"{clinical_case}\n\nStructure your argument as follows:\nHYPOTHESIS:\nEVIDENCE FOR:\nEVIDENCE AGAINST:\nCOMPETING HYPOTHESES:\nCONFIDENCE:\nMISSING DATA:"}
]




raw_prompt = (
    f"<|im_start|>system\n{system_prompt}<|im_end|>\n"
    f"<|im_start|>user\n{clinical_case}\n\nStructure your argument as follows:\n"
    f"HYPOTHESIS:\nEVIDENCE FOR:\nEVIDENCE AGAINST:\nCOMPETING HYPOTHESES:\n"
    f"CONFIDENCE:\nMISSING DATA:<|im_end|>\n"
    f"<|im_start|>assistant\n"
)
inputs = tokenizer(raw_prompt, return_tensors="pt").to(model.device)


# 5. Generate Response (Adding a repetition penalty to stop the looping)
print("\nThinking...\n" + "="*40)
with torch.no_grad():
    outputs = model.generate(
        **inputs,
        max_new_tokens=300,
        temperature=0.3,
        repetition_penalty=1.1, # <-- Add this to stop it from repeating "diaphoretic behavior"
        do_sample=True,
        pad_token_id=tokenizer.eos_token_id
    )

# 6. Print the output
response = tokenizer.decode(outputs[0][inputs["input_ids"].shape[-1]:], skip_special_tokens=True)
print(response)