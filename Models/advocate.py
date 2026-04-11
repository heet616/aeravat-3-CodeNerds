from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

app = FastAPI(title="Advocate AI Fleet API")

# Configuration
ADAPTER_MAP = {
    "cardiac": "./train_cardiac_advocate_adapter",
}
BASE_MODEL_ID = "Qwen/Qwen2.5-0.5B-Instruct"

# Global models (Load once at startup)
print("Loading model into memory...")
tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL_ID)
base_model = AutoModelForCausalLM.from_pretrained(BASE_MODEL_ID)
models = {name: PeftModel.from_pretrained(base_model, path) for name, path in ADAPTER_MAP.items()}
print("Model ready.")

class InferenceRequest(BaseModel):
    model: str
    input: str

@app.post("/predict")
async def predict(request: InferenceRequest):
    if request.model not in models:
        raise HTTPException(status_code=404, detail="Model not found")

    model = models[request.model]
    prompt = f"Patient: {request.input} Advocate:"
    inputs = tokenizer(prompt, return_tensors="pt")

    outputs = model.generate(
        **inputs,
        max_new_tokens=150,
        pad_token_id=tokenizer.eos_token_id,
        do_sample=True,
        temperature=0.7
    )

    full_text = tokenizer.decode(outputs[0], skip_special_tokens=True)
    response = full_text.split("Advocate:", 1)[-1].strip() if "Advocate:" in full_text else full_text

    return {"advocacy_argument": response}

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5000)