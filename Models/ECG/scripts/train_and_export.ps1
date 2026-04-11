param(
    [string]$DataRoot = "data\\challenge-2021\\training",

    [int]$Epochs = 60,
    [int]$BatchSize = 32,
    [int]$NumWorkers = 4,
    [double]$LearningRate = 0.0001,

    [string]$TrainLabelsCsv = "",
    [string]$ValLabelsCsv = "",
    [string]$TestLabelsCsv = "",

    [string]$OutputZip = "dist\\ecg_captioning_portable.zip",
    [string]$Checkpoint = "",
    [string]$PythonExe = "",

    [bool]$InstallDependencies = $true,
    [bool]$AutoDownload = $true,
    [bool]$UseSubsetLabels = $true,
    [int]$DownloadWorkers = 32,
    [int]$DownloadRetries = 5,
    [int]$DownloadConnectTimeout = 15,
    [int]$DownloadReadTimeout = 60,
    [int]$DownloadProgressEvery = 100
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot

function Resolve-RepoPath {
    param([Parameter(Mandatory = $true)][string]$PathValue)
    if ([System.IO.Path]::IsPathRooted($PathValue)) {
        return $PathValue
    }
    return Join-Path $RepoRoot $PathValue
}

Push-Location $RepoRoot
try {
    if ([string]::IsNullOrWhiteSpace($PythonExe)) {
        if (Test-Path ".\\try\\Scripts\\python.exe") {
            $PythonExe = ".\\try\\Scripts\\python.exe"
        }
        elseif (Test-Path ".\\.venv\\Scripts\\python.exe") {
            $PythonExe = ".\\.venv\\Scripts\\python.exe"
        }
        else {
            $PythonExe = "python"
        }
    }

    if (-not (Test-Path $PythonExe)) {
        $cmd = Get-Command $PythonExe -ErrorAction SilentlyContinue
        if (-not $cmd) {
            throw "Python executable not found: $PythonExe"
        }
    }

    $ResolvedDataRoot = Resolve-RepoPath -PathValue $DataRoot
    New-Item -ItemType Directory -Force -Path $ResolvedDataRoot | Out-Null

    if ([string]::IsNullOrWhiteSpace($TrainLabelsCsv) -or [string]::IsNullOrWhiteSpace($ValLabelsCsv) -or [string]::IsNullOrWhiteSpace($TestLabelsCsv)) {
        if ($UseSubsetLabels -and (Test-Path "dataset\\train_labels_512.csv") -and (Test-Path "dataset\\val_labels_128.csv") -and (Test-Path "dataset\\test_labels_64.csv")) {
            $TrainLabelsCsv = "dataset\\train_labels_512.csv"
            $ValLabelsCsv = "dataset\\val_labels_128.csv"
            $TestLabelsCsv = "dataset\\test_labels_64.csv"
            Write-Host "Using subset label CSVs for faster download/training."
        }
        else {
            $TrainLabelsCsv = "dataset\\train_labels.csv"
            $ValLabelsCsv = "dataset\\val_labels.csv"
            $TestLabelsCsv = "dataset\\test_labels.csv"
            Write-Host "Using full label CSVs."
        }
    }

    $ResolvedTrainLabels = Resolve-RepoPath -PathValue $TrainLabelsCsv
    $ResolvedValLabels = Resolve-RepoPath -PathValue $ValLabelsCsv
    $ResolvedTestLabels = Resolve-RepoPath -PathValue $TestLabelsCsv

    foreach ($labelsPath in @($ResolvedTrainLabels, $ResolvedValLabels, $ResolvedTestLabels)) {
        if (-not (Test-Path $labelsPath)) {
            throw "Labels CSV not found: $labelsPath"
        }
    }

    if ($InstallDependencies) {
        & $PythonExe -m pip install -r requirements.txt
    }

    if ($AutoDownload) {
        foreach ($labelsPath in @($ResolvedTrainLabels, $ResolvedValLabels, $ResolvedTestLabels)) {
            Write-Host "Downloading records listed in: $labelsPath"
            & $PythonExe scripts/download_challenge2021.py --labels-csv $labelsPath --out-root $ResolvedDataRoot --workers $DownloadWorkers --retries $DownloadRetries --connect-timeout $DownloadConnectTimeout --read-timeout $DownloadReadTimeout --progress-every $DownloadProgressEvery
        }
    }

    $gpuInfo = & $PythonExe -c "import torch; print('CUDA_AVAILABLE=' + str(torch.cuda.is_available())); print('GPU_NAME=' + (torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'))"
    $gpuInfo | ForEach-Object { Write-Host $_ }
    if (-not ($gpuInfo -match "CUDA_AVAILABLE=True")) {
        throw "CUDA GPU not available in current Python environment. Install CUDA-enabled torch and retry."
    }

    $env:ECG_USE_GPU = "1"
    $env:ECG_DATA_DIR = $ResolvedDataRoot
    $env:ECG_EPOCHS = "$Epochs"
    $env:ECG_BATCH_SIZE = "$BatchSize"
    $env:ECG_NUM_WORKERS = "$NumWorkers"
    $env:ECG_LEARNING_RATE = "$LearningRate"
    $env:ECG_TRAIN_LABELS_CSV = $ResolvedTrainLabels
    $env:ECG_VAL_LABELS_CSV = $ResolvedValLabels
    $env:ECG_TEST_LABELS_CSV = $ResolvedTestLabels

    & $PythonExe main.py

    if ([string]::IsNullOrWhiteSpace($Checkpoint)) {
        & $PythonExe scripts/export_portable_zip.py --output $OutputZip
    }
    else {
        & $PythonExe scripts/export_portable_zip.py --checkpoint $Checkpoint --output $OutputZip
    }
    Write-Host "Completed. Portable package:" (Resolve-RepoPath -PathValue $OutputZip)
}
finally {
    Pop-Location
}
