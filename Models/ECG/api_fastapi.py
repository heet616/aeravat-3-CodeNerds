import csv
import os
import tempfile
import zipfile
from pathlib import Path
from threading import Lock
from typing import Optional

import pandas as pd
import torch
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from torch.utils.data import DataLoader
from torchvision import transforms

from dataset.dataset import ECGDataset, collate_fn
from model.topic_transformer import TopicTransformer
from utils.transforms import ToTensor


BASE_DIR = Path(__file__).resolve().parent
DEFAULT_CHECKPOINT = "checkpoints/trained_available_now.ckpt"
DEFAULT_DATA_ROOT = "data/challenge-2021/training"
DEFAULT_OUTPUT = "logs/results/api_predictions.csv"
SAMPLE_METHOD = {"temp": None, "k": None, "p": None, "greedy": True, "m": None}
MAX_LENGTH = 50


app = FastAPI(title="ECG Captioning API", version="1.0.0")
_model_cache = {}
_cache_lock = Lock()


class PredictRequest(BaseModel):
    data_root: str = Field(..., description="Folder containing ECG records")
    labels_csv: str = Field(..., description="CSV file with EventID and Channel columns")
    checkpoint: str = Field(default=DEFAULT_CHECKPOINT, description="Checkpoint path")
    batch_size: int = Field(default=24, ge=1, le=256)
    max_batches: int = Field(default=0, ge=0, description="0 means all batches")
    write_csv: bool = Field(default=True)
    out_csv: str = Field(default=DEFAULT_OUTPUT)


def _default_data_root() -> str:
    return os.getenv("ECG_DATA_DIR", DEFAULT_DATA_ROOT)


def _default_checkpoint() -> str:
    return os.getenv("ECG_CHECKPOINT", DEFAULT_CHECKPOINT)


def _default_batch_size() -> int:
    try:
        return int(os.getenv("ECG_BATCH_SIZE", "24"))
    except ValueError:
        return 24


def _resolve_repo_path(path_value: str) -> Path:
    candidate = Path(path_value)
    if candidate.is_absolute():
        return candidate
    return BASE_DIR / candidate


def _get_device() -> str:
    return "cuda" if torch.cuda.is_available() else "cpu"


def _get_model(checkpoint_path: Path, device: str) -> TopicTransformer:
    cache_key = f"{checkpoint_path.resolve()}::{device}"
    with _cache_lock:
        if cache_key not in _model_cache:
            model = TopicTransformer.load_from_checkpoint(checkpoint_path=str(checkpoint_path))
            model = model.to(device)
            model.eval()
            _model_cache[cache_key] = model
    return _model_cache[cache_key]


def _read_input_dataframe(input_path: Path) -> pd.DataFrame:
    suffix = input_path.suffix.lower()
    if suffix == ".csv":
        return pd.read_csv(input_path)

    if suffix in {".txt", ".list"}:
        with open(input_path, "r", encoding="utf-8") as file_handle:
            event_ids = [line.strip() for line in file_handle if line.strip()]
        return pd.DataFrame({"EventID": event_ids})

    raise HTTPException(
        status_code=400,
        detail="Unsupported input file. Upload a .csv labels file or .txt list of EventID values.",
    )


def _normalize_input_dataframe(input_df: pd.DataFrame) -> pd.DataFrame:
    if input_df.empty:
        raise HTTPException(status_code=400, detail="Input file is empty.")

    # Accept case variations like eventid/event_id.
    normalized_cols = {str(col).strip().lower(): col for col in input_df.columns}
    event_id_col = None
    for candidate in ["eventid", "event_id"]:
        if candidate in normalized_cols:
            event_id_col = normalized_cols[candidate]
            break

    if event_id_col is None:
        raise HTTPException(status_code=400, detail="Input must contain an EventID column.")

    if event_id_col != "EventID":
        input_df = input_df.rename(columns={event_id_col: "EventID"})

    input_df["EventID"] = input_df["EventID"].astype(str).str.strip()
    input_df = input_df[input_df["EventID"] != ""]
    if input_df.empty:
        raise HTTPException(status_code=400, detail="Input file contains no valid EventID values.")

    # Model dataset class expects Channel and Label columns.
    if "Channel" not in input_df.columns:
        input_df["Channel"] = 0
    input_df["Channel"] = pd.to_numeric(input_df["Channel"], errors="coerce").fillna(0).astype(int)

    if "Label" not in input_df.columns:
        input_df["Label"] = "sinus rhythm at unk bpm"
    input_df["Label"] = input_df["Label"].fillna("sinus rhythm at unk bpm").astype(str)

    return input_df.reset_index(drop=True)


def _run_inference(
    data_root: Path,
    labels_csv: Path,
    checkpoint: Path,
    batch_size: int,
    max_batches: int,
    out_csv: Optional[Path],
):
    if not data_root.is_dir():
        raise HTTPException(status_code=400, detail=f"Data root not found: {data_root}")
    if not labels_csv.is_file():
        raise HTTPException(status_code=400, detail=f"Labels CSV not found: {labels_csv}")
    if not checkpoint.is_file():
        raise HTTPException(status_code=400, detail=f"Checkpoint not found: {checkpoint}")

    device = _get_device()
    model = _get_model(checkpoint, device)

    test_df = _normalize_input_dataframe(_read_input_dataframe(labels_csv))
    dataset = ECGDataset(
        length=len(test_df),
        dataset=test_df,
        vocab=model.vocab,
        training=False,
        waveform_dir=str(data_root),
        transform=transforms.Compose([ToTensor()]),
    )
    loader = DataLoader(dataset, batch_size=batch_size, num_workers=0, collate_fn=collate_fn)

    rows = []
    for batch_idx, batch in enumerate(loader):
        if max_batches > 0 and batch_idx >= max_batches:
            break

        waveforms, specs, ids, targets, *_ = batch
        waveforms = waveforms.to(device)
        specs = specs.to(device)

        with torch.no_grad():
            words = model.sample(waveforms, specs, SAMPLE_METHOD, MAX_LENGTH)

        generated = model.vocab.decode(words, skip_first=False)
        truth = model.vocab.decode(targets)

        for i in range(len(ids)):
            event_id = test_df.iloc[ids[i]]["EventID"]
            rows.append(
                {
                    "EventID": str(event_id),
                    "TechnicianComments": truth[i],
                    "PredictComments": generated[i],
                }
            )

    out_csv_path = None
    if out_csv is not None:
        out_csv.parent.mkdir(parents=True, exist_ok=True)
        with open(out_csv, "w", newline="", encoding="utf-8") as file_handle:
            writer = csv.DictWriter(
                file_handle,
                fieldnames=["EventID", "TechnicianComments", "PredictComments"],
            )
            writer.writeheader()
            writer.writerows(rows)
        out_csv_path = str(out_csv.resolve())

    return {
        "count": len(rows),
        "device": device,
        "checkpoint": str(checkpoint.resolve()),
        "out_csv": out_csv_path,
        "predictions": rows,
    }


def _extract_record_name_from_header(header_text: str) -> str:
    lines = [line for line in header_text.splitlines() if line.strip()]
    if not lines:
        raise HTTPException(status_code=400, detail="Header file is empty.")

    first_parts = lines[0].split()
    if not first_parts:
        raise HTTPException(status_code=400, detail="Invalid header file format.")

    return Path(first_parts[0]).name


def _run_inference_record_archive(archive_path: Path, checkpoint: Path, channel: int):
    if archive_path.suffix.lower() != ".zip":
        raise HTTPException(status_code=400, detail="Input file must be a .zip archive.")

    with tempfile.TemporaryDirectory() as temp_dir:
        temp_root = Path(temp_dir)

        try:
            with zipfile.ZipFile(archive_path, "r") as zip_handle:
                zip_handle.extractall(temp_root)
        except zipfile.BadZipFile as exc:
            raise HTTPException(status_code=400, detail="Invalid zip archive.") from exc

        header_files = sorted(temp_root.rglob("*.hea"))
        if not header_files:
            raise HTTPException(status_code=400, detail="Zip must include a .hea file.")

        header_path = header_files[0]
        header_text = header_path.read_text(encoding="utf-8", errors="ignore")
        record_name = _extract_record_name_from_header(header_text)

        record_dir = header_path.parent
        expected_mat_name = f"{record_name}.mat"
        expected_mat_path = record_dir / expected_mat_name

        if not expected_mat_path.exists():
            mat_files = sorted(temp_root.rglob("*.mat"))
            if len(mat_files) != 1:
                raise HTTPException(
                    status_code=400,
                    detail="Zip must include exactly one matching .mat file for the record.",
                )
            mat_files[0].replace(expected_mat_path)

        # Normalize header so wfdb resolves the local .mat path reliably.
        header_lines = header_text.splitlines()
        if not header_lines:
            raise HTTPException(status_code=400, detail="Invalid .hea content.")

        first_parts = header_lines[0].split()
        if not first_parts:
            raise HTTPException(status_code=400, detail="Invalid .hea first line.")

        first_parts[0] = record_name
        normalized_lines = [" ".join(first_parts)]

        signal_count = 0
        if len(first_parts) > 1:
            try:
                signal_count = int(first_parts[1])
            except ValueError:
                signal_count = 0

        for idx, line in enumerate(header_lines[1:], start=1):
            if idx <= signal_count and line.strip() and not line.strip().startswith("#"):
                parts = line.split()
                if parts:
                    parts[0] = expected_mat_name
                    normalized_lines.append(" ".join(parts))
                else:
                    normalized_lines.append(line)
            else:
                normalized_lines.append(line)

        normalized_header_path = record_dir / f"{record_name}.hea"
        normalized_header_path.write_text("\n".join(normalized_lines) + "\n", encoding="utf-8")

        event_id = str(normalized_header_path.relative_to(temp_root).with_suffix("")).replace("\\", "/")
        one_row_csv = temp_root / "input.csv"
        pd.DataFrame(
            [
                {
                    "EventID": event_id,
                    "Channel": int(channel),
                    "Label": "sinus rhythm at unk bpm",
                }
            ]
        ).to_csv(one_row_csv, index=False)

        result = _run_inference(
            data_root=temp_root,
            labels_csv=one_row_csv,
            checkpoint=checkpoint,
            batch_size=1,
            max_batches=1,
            out_csv=None,
        )
        result["record_name"] = record_name
        return result


@app.get("/health")
def health():
    return {
        "status": "ok",
        "cuda_available": torch.cuda.is_available(),
        "default_data_root": str(_resolve_repo_path(_default_data_root())),
        "default_checkpoint": str(_resolve_repo_path(_default_checkpoint())),
    }


@app.post("/predict")
def predict(request: PredictRequest):
    data_root = _resolve_repo_path(request.data_root)
    labels_csv = _resolve_repo_path(request.labels_csv)
    checkpoint = _resolve_repo_path(request.checkpoint)
    out_csv = _resolve_repo_path(request.out_csv) if request.write_csv else None

    return _run_inference(
        data_root=data_root,
        labels_csv=labels_csv,
        checkpoint=checkpoint,
        batch_size=request.batch_size,
        max_batches=request.max_batches,
        out_csv=out_csv,
    )


@app.post("/predict-upload")
async def predict_upload(
    data_root: str = Form(...),
    checkpoint: str = Form(DEFAULT_CHECKPOINT),
    batch_size: int = Form(24),
    max_batches: int = Form(0),
    write_csv: bool = Form(True),
    out_csv: str = Form(DEFAULT_OUTPUT),
    labels_file: UploadFile = File(...),
):
    suffix = Path(labels_file.filename or "labels.csv").suffix or ".csv"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
        temp_path = Path(temp_file.name)
        temp_file.write(await labels_file.read())

    try:
        data_root_path = _resolve_repo_path(data_root)
        checkpoint_path = _resolve_repo_path(checkpoint)
        out_csv_path = _resolve_repo_path(out_csv) if write_csv else None
        return _run_inference(
            data_root=data_root_path,
            labels_csv=temp_path,
            checkpoint=checkpoint_path,
            batch_size=batch_size,
            max_batches=max_batches,
            out_csv=out_csv_path,
        )
    finally:
        if temp_path.exists():
            temp_path.unlink()


@app.post("/predict-file")
async def predict_file(
    input_file: UploadFile = File(...),
    max_batches: int = Form(0),
    write_csv: bool = Form(True),
    out_csv: str = Form(DEFAULT_OUTPUT),
    batch_size: int = Form(_default_batch_size()),
    data_root: str = Form(_default_data_root()),
    checkpoint: str = Form(_default_checkpoint()),
):
    suffix = Path(input_file.filename or "input.csv").suffix or ".csv"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
        temp_path = Path(temp_file.name)
        temp_file.write(await input_file.read())

    try:
        data_root_path = _resolve_repo_path(data_root)
        checkpoint_path = _resolve_repo_path(checkpoint)
        out_csv_path = _resolve_repo_path(out_csv) if write_csv else None
        return _run_inference(
            data_root=data_root_path,
            labels_csv=temp_path,
            checkpoint=checkpoint_path,
            batch_size=batch_size,
            max_batches=max_batches,
            out_csv=out_csv_path,
        )
    finally:
        if temp_path.exists():
            temp_path.unlink()


@app.post("/predict-record-file")
async def predict_record_file(
    input_file: UploadFile = File(...),
    channel: int = Form(0),
    checkpoint: str = Form(_default_checkpoint()),
):
    suffix = Path(input_file.filename or "record.zip").suffix or ".zip"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
        temp_path = Path(temp_file.name)
        temp_file.write(await input_file.read())

    try:
        checkpoint_path = _resolve_repo_path(checkpoint)
        if not checkpoint_path.is_file():
            raise HTTPException(status_code=400, detail=f"Checkpoint not found: {checkpoint_path}")
        return _run_inference_record_archive(temp_path, checkpoint_path, channel)
    finally:
        if temp_path.exists():
            temp_path.unlink()
