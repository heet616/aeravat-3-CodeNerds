import argparse
import os
import zipfile
from pathlib import Path


EXCLUDE_DIRS = {
    ".git",
    ".venv",
    "try",
    "__pycache__",
    "data",
    "dist",
}

SKIP_PREFIXES = [
    Path("logs"),
]


def find_latest_checkpoint(repo_root: Path) -> Path:
    candidates = list((repo_root / "logs" / "training").rglob("*.ckpt"))
    if not candidates:
        raise FileNotFoundError("No checkpoint found in logs/training. Pass --checkpoint.")
    return max(candidates, key=lambda p: p.stat().st_mtime)


def should_skip(rel_path: Path) -> bool:
    parts = set(rel_path.parts)
    if parts & EXCLUDE_DIRS:
        return True

    for prefix in SKIP_PREFIXES:
        if rel_path.parts[: len(prefix.parts)] == prefix.parts:
            return True

    # Keep only selected checkpoint in the zip.
    if rel_path.suffix == ".ckpt":
        return True

    return False


def write_portable_readme(zf: zipfile.ZipFile):
    content = """# Portable ECG Captioning Package

## 1) Setup

On a new machine:

1. Create a Python 3.11 virtual environment.
2. Install runtime dependencies:

   python -m pip install -r requirements_runtime.txt

## 2) Run inference

Use the included script:

powershell -ExecutionPolicy Bypass -File scripts/run_demo_inference.ps1 \\
  -DataRoot D:\\path\\to\\challenge-2021\\1.0.3\\training \\
  -LabelsCsv dataset\\test_labels.csv \\
  -Checkpoint checkpoints\\model.ckpt \\
  -BatchSize 16 \\
  -MaxBatches 2

Output is written to logs/results/demo_predictions.csv.
"""
    zf.writestr("PORTABLE_README.md", content)


def main():
    parser = argparse.ArgumentParser(description="Export a portable zip for reuse on another system")
    parser.add_argument("--output", default="dist/ecg_captioning_portable.zip")
    parser.add_argument("--checkpoint", default=None)
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    output = Path(args.output)
    if not output.is_absolute():
        output = repo_root / output
    output.parent.mkdir(parents=True, exist_ok=True)

    checkpoint = Path(args.checkpoint) if args.checkpoint else find_latest_checkpoint(repo_root)
    if not checkpoint.is_absolute():
        checkpoint = repo_root / checkpoint
    if not checkpoint.exists():
        raise FileNotFoundError(f"Checkpoint not found: {checkpoint}")

    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(repo_root):
            root_path = Path(root)
            rel_root = root_path.relative_to(repo_root)

            dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS and d != "__pycache__"]

            if rel_root != Path(".") and should_skip(rel_root):
                continue

            for file_name in files:
                file_path = root_path / file_name
                rel = file_path.relative_to(repo_root)
                if should_skip(rel):
                    continue
                zf.write(file_path, rel.as_posix())

        # Include selected checkpoint under a stable name for easier reuse.
        zf.write(checkpoint, "checkpoints/model.ckpt")
        write_portable_readme(zf)

    print(f"Portable package written: {output}")
    print(f"Included checkpoint: {checkpoint}")


if __name__ == "__main__":
    main()
