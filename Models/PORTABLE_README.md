# Portable ECG Captioning Package

## 1) Setup

On a new machine:

1. Create a Python 3.11 virtual environment.
2. Install runtime dependencies:

   python -m pip install -r requirements_runtime.txt

## 2) Run inference

Use the included script:

powershell -ExecutionPolicy Bypass -File scripts/run_demo_inference.ps1 \
  -DataRoot D:\path\to\challenge-2021\1.0.3\training \
  -LabelsCsv dataset\test_labels.csv \
  -Checkpoint checkpoints\model.ckpt \
  -BatchSize 16 \
  -MaxBatches 2

Output is written to logs/results/demo_predictions.csv.
