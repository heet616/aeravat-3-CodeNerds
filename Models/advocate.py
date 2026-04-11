from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import json
import os
import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel

app = FastAPI(title="Advocate AI Fleet API")

# Configuration
ADAPTER_MAP = {
    "cardiac": "./train_cardiac_advocate_adapter",
}
BASE_MODEL_ID = "Qwen/Qwen2.5-0.5B-Instruct"
CORPUS_PATH = os.path.join(os.path.dirname(__file__), "prescriptions_aggregated.json")

# Globals set at startup
tokenizer = None
base_model = None
models = {}
vectorizer = None
tfidf_matrix = None
docs = []
meta = []


def load_corpus(path):
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    d = []
    m = []
    for item in data:
        pid = item.get("product_id")
        name = item.get("name", "")
        sections = item.get("sections", {})
        for sec_name, sec_text in sections.items():
            text = f"Product: {name}\nSection: {sec_name}\n{sec_text}"
            d.append(text)
            m.append({"product_id": pid, "name": name, "section": sec_name})
    return d, m


def retrieve(query, top_k=3):
    q_vec = vectorizer.transform([query])
    sims = linear_kernel(q_vec, tfidf_matrix).flatten()
    top_idx = sims.argsort()[::-1][:top_k]
    results = []
    for idx in top_idx:
        results.append({"score": float(sims[idx]), "text": docs[idx], "meta": meta[idx]})
    return results


def build_prompt(drug_name, disease, hypothesis, retrieved):
    ctx_parts = []
    for r in retrieved:
        hdr = f"--- {r['meta']['name']} | {r['meta']['section']} (score={r['score']:.3f}) ---"
        ctx_parts.append(hdr + "\n" + r["text"])

    context = "\n\n".join(ctx_parts)

    prompt = (
        "You are a clinical reasoning simulation engine. Using the provided clinical/external documents below, "
        "evaluate the hypothesis about using the drug for a given disease.\n\n"
        f"Hypothesis: {hypothesis}\nDrug: {drug_name}\nDisease/Indication: {disease}\n\n"
        "INSTRUCTIONS:\n"
        "- Provide two structured scenarios: IF THE HYPOTHESIS IS TRUE, and IF THE HYPOTHESIS IS FALSE.\n"
        "- For each scenario include: likely therapeutic effects, expected timeline, probable side effects and complications, pathophysiologic rationale, monitoring recommendations, and key uncertainties.\n"
        "- Base your statements on the supplied documents; where you must speculate, label it clearly as speculation and explain strengths/weaknesses of the evidence.\n\n"
        "DOCUMENTS:\n"
        f"{context}\n\n"
        "SYNTHESIZE YOUR VERBAL SIMULATION NOW:\n"
    )
    return prompt


@app.on_event("startup")
def startup_event():
    global tokenizer, base_model, models, vectorizer, tfidf_matrix, docs, meta, device

    print("Initializing Advocate server: loading corpus and models...")

    if not os.path.exists(CORPUS_PATH):
        raise RuntimeError(f"Corpus file not found: {CORPUS_PATH}")

    docs, meta = load_corpus(CORPUS_PATH)
    vectorizer = TfidfVectorizer(stop_words="english", max_features=50000)
    tfidf_matrix = vectorizer.fit_transform(docs)
    print(f"Indexed {len(docs)} document chunks.")

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Loading base model {BASE_MODEL_ID} on {device}...")
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL_ID, trust_remote_code=True)
    base_model = AutoModelForCausalLM.from_pretrained(BASE_MODEL_ID, trust_remote_code=True)
    base_model.to(device)

    # Load adapters if present
    for name, path in ADAPTER_MAP.items():
        try:
            print(f"Loading adapter {name} from {path}...")
            mdl = PeftModel.from_pretrained(base_model, path)
            mdl.to(device)
            models[name] = mdl
        except Exception as e:
            print(f"Failed to load adapter {name}: {e}")

    print("Advocate server ready.")


class InferenceRequest(BaseModel):
    model: str = "base"
    drug_name: str
    disease: str
    hypothesis: str
    top_k: int = 3
    temperature: float = 0.7
    max_new_tokens: int = 400


@app.post("/predict")
async def predict(request: InferenceRequest):
    # choose model: adapter if available, else base
    if request.model != "base" and request.model not in models:
        raise HTTPException(status_code=404, detail="Model not found")

    model = models[request.model] if request.model != "base" else base_model

    # retrieval
    query = f"{request.drug_name} {request.disease} {request.hypothesis}"
    retrieved = retrieve(query, top_k=request.top_k)

    prompt = build_prompt(request.drug_name, request.disease, request.hypothesis, retrieved)

    inputs = tokenizer(prompt, return_tensors="pt", truncation=True, max_length=2048)
    input_ids = inputs.input_ids.to(device)

    with torch.no_grad():
        outputs = model.generate(
            input_ids,
            max_new_tokens=request.max_new_tokens,
            do_sample=True,
            temperature=request.temperature,
            pad_token_id=tokenizer.eos_token_id,
        )

    text = tokenizer.decode(outputs[0], skip_special_tokens=True)
    # Strip prompt if present
    if prompt in text:
        response = text.split(prompt, 1)[1].strip()
    else:
        response = text

    return {"simulation": response, "retrieved": retrieved}


if __name__ == '__main__':
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=5000)