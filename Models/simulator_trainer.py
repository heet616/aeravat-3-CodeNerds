"""RAG service for the prescriptions corpus.

Provides a small FastAPI app that can build/load a FAISS index and serve retrieval
over HTTP so it can be called from other systems (for example Spring-based services).

Endpoints:
- GET /health
- POST /build-index { "model": "all-MiniLM-L6-v2", "outdir": "prescriptions_index" }
- POST /retrieve { "query": "...", "k": 4 }

Run:
  .venv\Scripts\Activate.ps1
  pip install fastapi uvicorn sentence-transformers faiss-cpu
    python -m uvicorn simulator_trainer:app --host 0.0.0.0 --port 8080
"""
from typing import List, Optional
import os
import json
import threading

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

try:
    from sentence_transformers import SentenceTransformer
except Exception:
    raise RuntimeError("sentence-transformers is required. Install it in your environment")

try:
    import faiss
except Exception:
    faiss = None

try:
    import torch
    from transformers import AutoTokenizer, AutoModelForCausalLM
except Exception:
    torch = None
    AutoTokenizer = None
    AutoModelForCausalLM = None

APP_DIR = os.path.dirname(__file__)
CORPUS_PATH = os.path.join(APP_DIR, "prescriptions_aggregated.json")
DEFAULT_INDEX_DIR = os.path.join(APP_DIR, "prescriptions_index")
DEFAULT_GEN_MODEL = "Qwen/Qwen2.5-1.5B-Instruct"

app = FastAPI(title="RAG Service")


class BuildIndexReq(BaseModel):
    model: Optional[str] = "all-MiniLM-L6-v2"
    outdir: Optional[str] = "prescriptions_index"


class RetrieveReq(BaseModel):
    query: str
    k: Optional[int] = 4


class Retriever:
    def __init__(self, index_dir: str, model_name: str = "all-MiniLM-L6-v2"):
        self.index_dir = index_dir
        self.model_name = model_name
        self.model = SentenceTransformer(model_name)
        self.index = None
        self.docs = []
        self.lock = threading.Lock()
        self._loaded = False
        self._load_if_exists()

    def _load_if_exists(self):
        idx_path = os.path.join(self.index_dir, "index.faiss")
        docs_path = os.path.join(self.index_dir, "docs.json")
        if os.path.exists(idx_path) and os.path.exists(docs_path):
            if faiss is None:
                raise RuntimeError("faiss not available in this Python environment")
            self.index = faiss.read_index(idx_path)
            with open(docs_path, "r", encoding="utf-8") as f:
                self.docs = json.load(f)
            self._loaded = True

    def build(self, corpus_path: str, outdir: str):
        texts = self._load_texts(corpus_path)
        os.makedirs(outdir, exist_ok=True)
        emb = self.model.encode(texts, show_progress_bar=True, convert_to_numpy=True)
        dim = emb.shape[1]
        if faiss is None:
            raise RuntimeError("faiss is required to build the index; install faiss-cpu or faiss-gpu")
        index = faiss.IndexFlatL2(dim)
        index.add(emb)
        faiss.write_index(index, os.path.join(outdir, "index.faiss"))
        with open(os.path.join(outdir, "docs.json"), "w", encoding="utf-8") as f:
            json.dump(texts, f, ensure_ascii=False)
        # reload into memory
        with self.lock:
            self.index = index
            self.docs = texts
            self._loaded = True

    def _load_texts(self, corpus_path: str) -> List[str]:
        if not os.path.exists(corpus_path):
            raise FileNotFoundError(corpus_path)
        with open(corpus_path, "r", encoding="utf-8") as f:
            items = json.load(f)
        texts = []
        for it in items:
            name = it.get("name", "")
            sections = it.get("sections", {})
            body = "\n\n".join([v for v in sections.values() if isinstance(v, str) and v.strip()])
            if body.strip():
                texts.append(f"{name}\n\n{body}")
        return texts

    def retrieve(self, query: str, k: int = 4) -> List[str]:
        if not self._loaded:
            raise RuntimeError("Index not loaded. Build or load an index first")
        q_emb = self.model.encode([query], convert_to_numpy=True)
        D, I = self.index.search(q_emb, k)
        results = []
        for idx in I[0]:
            if 0 <= idx < len(self.docs):
                results.append(self.docs[idx])
        return results


# singleton retriever (will lazy-load if index exists at default path)
retriever = Retriever(DEFAULT_INDEX_DIR)

# Lazy-loaded generation model/tokenizer
gen_tokenizer = None
gen_model = None
gen_lock = threading.Lock()


class SimulationReq(BaseModel):
    hypothesis: str
    drugs: List[str]
    k: Optional[int] = 4
    max_new_tokens: Optional[int] = 256
    temperature: Optional[float] = 0.2


def _load_generation_model(model_id: str = DEFAULT_GEN_MODEL):
    global gen_model, gen_tokenizer
    with gen_lock:
        if gen_model is not None and gen_tokenizer is not None:
            return gen_tokenizer, gen_model
        if AutoTokenizer is None or AutoModelForCausalLM is None:
            raise RuntimeError("transformers is required for generation; install transformers")
        gen_tokenizer = AutoTokenizer.from_pretrained(model_id, trust_remote_code=True)
        gen_model = AutoModelForCausalLM.from_pretrained(model_id, trust_remote_code=True)
        device = "cuda" if torch and torch.cuda.is_available() else "cpu"
        gen_model.to(device)
        return gen_tokenizer, gen_model


@app.get("/health")
def health():
    return {"status": "ok", "index_loaded": retriever._loaded}


@app.post("/build-index")
def build_index(req: BuildIndexReq):
    outdir = os.path.join(APP_DIR, req.outdir)
    try:
        retriever.build(CORPUS_PATH, outdir)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    return {"status": "built", "outdir": outdir}


@app.post("/retrieve")
def retrieve(req: RetrieveReq):
    try:
        results = retriever.retrieve(req.query, k=req.k or 4)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    return {"query": req.query, "k": req.k, "results": results}


@app.post("/simulate")
def simulate(req: SimulationReq):
    # retrieve contexts
    try:
        query = f"Hypothesis: {req.hypothesis}\nDrugs: {', '.join(req.drugs)}"
        contexts = retriever.retrieve(query, k=req.k or 4)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"retrieval failed: {e}")

    context_block = "\n\n--- Retrieved ---\n\n".join(contexts)
    prompt = (
        "Instruction: For the hypothesis and list of drugs, simulate the clinical outcomes if the hypothesis is true, "
        "and if it is false. Include possible complications and likely timelines.\n\n"
        "Context:\n" + context_block + "\n\n"
        "Hypothesis:\n" + req.hypothesis + "\n\n"
        "Drugs:\n" + ", ".join(req.drugs) + "\n\n"
        "Answer:\n"
    )

    try:
        tokenizer, model = _load_generation_model()
        device = "cuda" if torch and torch.cuda.is_available() else "cpu"
        inputs = tokenizer(prompt, return_tensors="pt", truncation=True, max_length=2048).to(device)
        gen = model.generate(
            **inputs,
            max_new_tokens=req.max_new_tokens or 256,
            temperature=req.temperature or 0.2,
            do_sample=True,
            eos_token_id=tokenizer.eos_token_id,
        )
        out = tokenizer.decode(gen[0], skip_special_tokens=True)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"generation failed: {e}")

    return {"prompt": prompt, "output": out}
