# ECG-Captioning-AGSF
This is the official implementation of paper "ECG Captioning with Prior-Knowledge Transformer and Diffusion Probabilistic Model"

## Prerequisites
```
pip install -r requirements.txt
```
- Prepare the **wfdb** library
- Download standford corenlp via this link https://stanfordnlp.github.io/CoreNLP/index.html
- Create folder **checkpoints**
- Project structure:
```
├── checkpoints/
├── dataset/
├── evaluate/
├── logs/
├── model/
├── stanford-corenlp-4.4.0/
├── utils/
├── wfdb/
├── main.py
├── test.py
└── ...
```

### Quick start (Windows + `try` venv)

```powershell
# from project root
.\try\Scripts\python -m pip install -r requirements.txt

# set your dataset root (folder containing ECG waveform records)
$env:ECG_DATA_DIR = "D:\path\to\challenge-2021\1.0.3\training"

# optional for testing if checkpoint path differs
$env:ECG_CHECKPOINT = ".\checkpoints\paper_topic10.ckpt"

# train
.\try\Scripts\python main.py

# test
.\try\Scripts\python test.py
```

### FastAPI inference endpoint

Start server from project root:

```powershell
.\try\Scripts\python -m uvicorn api_fastapi:app --host 0.0.0.0 --port 8000
```

Or:

```powershell
.\scripts\serve_api.ps1 -BindHost 0.0.0.0 -Port 8000
```

Only provide your input file (recommended):

```powershell
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/predict-file" -Form @{
   input_file = Get-Item "dataset/test_labels_64.csv"
}
```

Notes for `predict-file`:
- Uses default data root from `ECG_DATA_DIR` (or `data/challenge-2021/training`).
- Uses default checkpoint from `ECG_CHECKPOINT` (or `checkpoints/trained_available_now.ckpt`).
- If `Channel` or `Label` is missing in uploaded input, the API auto-fills safe defaults.

Request predictions with CSV path already present on server:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8000/predict" -Method Post -ContentType "application/json" -Body (@{
   data_root = "data/challenge-2021/training"
   labels_csv = "dataset/test_labels_64.csv"
   checkpoint = "checkpoints/trained_available_now.ckpt"
   batch_size = 24
   max_batches = 0
   write_csv = $true
   out_csv = "logs/results/api_predictions.csv"
} | ConvertTo-Json)
```

Upload a CSV directly and predict:

```powershell
curl.exe -X POST "http://127.0.0.1:8000/predict-upload" ^
   -F "data_root=data/challenge-2021/training" ^
   -F "checkpoint=checkpoints/trained_available_now.ckpt" ^
   -F "batch_size=24" ^
   -F "max_batches=0" ^
   -F "write_csv=true" ^
   -F "out_csv=logs/results/api_predictions.csv" ^
   -F "labels_file=@dataset/test_labels_64.csv"
```

Upload one ECG record archive and predict (no DataRoot needed):

```powershell
# Create record zip with one .hea and one matching .mat inside, then call:
curl.exe -X POST "http://127.0.0.1:8000/predict-record-file" ^
   -F "input_file=@D:\path\to\single_record.zip" ^
   -F "channel=0"
```

Notes for `predict-record-file`:
- Input must be a `.zip` containing one record pair (`.hea` + `.mat`).
- Endpoint uses default checkpoint from `ECG_CHECKPOINT` or `checkpoints/trained_available_now.ckpt`.
- Response contains one prediction and does not require dataset folder paths.

Health check:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8000/health"
```

### Train once and reuse on another system (minimal setup)

One command for full flow (auto-download subset + GPU train + export zip):

```powershell
.\scripts\train_and_export.ps1 -Epochs 10 -BatchSize 32 -NumWorkers 4 -OutputZip "dist\ecg_captioning_portable_gpu.zip"
```

Notes:
- By default this uses `dataset/train_labels_512.csv`, `dataset/val_labels_128.csv`, and `dataset/test_labels_64.csv` for a faster first run.
- Records are auto-downloaded to `data/challenge-2021/training` unless you pass `-DataRoot`.
- Script enforces CUDA availability and fails early if GPU is not available in the selected Python environment.

1. Train once:

```powershell
.\scripts\train_once.ps1 -DataRoot "D:\path\to\challenge-2021\1.0.3\training" -Epochs 60 -BatchSize 32 -NumWorkers 4
```

2. Export portable package (zip):

```powershell
.\try\Scripts\python scripts\export_portable_zip.py --output dist\ecg_captioning_portable.zip
```

3. On another system:
   - Unzip the package.
   - Install runtime dependencies:

```powershell
.\scripts\setup_runtime.ps1
```

   - Run inference with included checkpoint:

```powershell
.\scripts\run_demo_inference.ps1 -DataRoot "D:\path\to\challenge-2021\1.0.3\training" -LabelsCsv "dataset\test_labels.csv" -Checkpoint ".\checkpoints\model.ckpt"
```

### Download records directly from PhysioNet

```powershell
# Example: download first 256 records referenced by test_labels.csv
.\try\Scripts\python scripts\download_challenge2021.py `
   --labels-csv dataset\test_labels.csv `
   --out-root data\challenge-2021\training `
   --limit 256 `
   --workers 12
```

### Run released pretrained checkpoint on downloaded records

```powershell
.\try\Scripts\python scripts\run_pretrained_demo.py `
   --checkpoint checkpoints\paper_topic10.ckpt `
   --data-root data\challenge-2021\training `
   --labels-csv dataset\test_labels_64.csv `
   --batch-size 16 `
   --max-batches 2
```

## Prepare dataset

- Download the Physionet Challenge 2021 dataset (v1.0.3 | [link](https://physionet.org/content/challenge-2021/1.0.3/))
- We release the train/validation/test sets in folder **dataset**

## Usage

### Training

1. Data: 
   - Set DATA_CONFIG['data_dir'] in file **config.py** by the path to the downloaded Physionet Challenge 2021 dataset, or set environment variable `ECG_DATA_DIR`.
   - To maintain optimal performance during training, please augment the data using the method described in the provided [paper](https://dl.acm.org/doi/abs/10.1145/3591569.3591621). Additionally, ensure that the **train_labels.csv** file in folder **dataset** is recreated to accurately correspond with your augmented data.
   - Can filter and add noise to ECG signal by modifying the values of fields **FILTERED** and **ADD_NOISE** in file **config.py**
2. Run ```python main.py``` to train model.
3. Checkpoints are saved in folder logs/training. 
4. Confusion matrix of each epoch is saved in file logs/results/log_val_cf.csv
5. Modify values in file **config.py** for different variants:
   - M1: TOPIC = False, SPECTRAL = False, FNET_USE = False, GHOSTNET = True 
   - M2: TOPIC = True, SPECTRAL = False, FNET_USE = False, GHOSTNET = True
   - M3: TOPIC = False, SPECTRAL = True, FNET_USE = False, GHOSTNET = True
   - M4: TOPIC = False, SPECTRAL = False, FNET_USE = True, GHOSTNET = True
   - M5: TOPIC = True, SPECTRAL = True, FNET_USE = True, GHOSTNET = True

### Testing

1. Download our released [checkpoint](https://drive.google.com/file/d/1TQnIc0oBQ3ld5Pj6t3H7084I8XWV_q30/view?usp=sharing) and place in folder **checkpoints**
   - You can also set custom checkpoint path via environment variable `ECG_CHECKPOINT`.
2. Run ```python test.py``` to test model. 
3. Test results are saved in folder logs/results, which contains predicted captions and confusion matrix results. 
4. The given example checkpoint is in the mode TOPIC = True, SPECTRAL = False, FNET_USE = False, GHOSTNET = False
5. Current Metrics (NLP + CLS):

| BLEU1 | BLEU2 | BLEU3 | BLEU4 | ROUGE | CIDER | SE_Mean | P+_Mean | F1_Mean |
|:-----:|:-----:|:-----:|:-----:|:-----:|:-----:|:-------:|:-------:|:-------:|
| 0.88  | 0.87  | 0.81  | 0.79  | 0.88  | 8.35  |  0.834  |  0.84   |  0.835  |

## Classify Sinus/Afib rhythm in MIT datasets

1. Download and process datasets:
   - NSRDB: Only Sinus ([link](https://www.physionet.org/content/nsrdb/1.0.0/))
   - AFDB: Sinus + Afib ([link](https://physionet.org/content/afdb/1.0.0/)) 
   - Preprocess downloaded datasets and place in one folder
2. Train & Test model for classification task:
   - Modify paths to preprocessed datasets in file **ghostnet_cls.py**
   - Run ```python ghostet_cls.py``` to train and test model
   - The checkpoints and inference results are saved in folder **logs/ghostnet**

## References

- A Novel Approach for Long ECG Synthesis Utilize Diffusion Probabilistic Model ([paper](https://dl.acm.org/doi/abs/10.1145/3591569.3591621) | [code](https://github.com/tnquoc/ECG-Diffusion-DiffWave))
- Efficient ECG Classification with Light Weight Shuffle GhostNet Architecture ([paper](https://ieeexplore.ieee.org/document/10318918) | [code](https://github.com/tnquoc/SGBNet))

## Citation