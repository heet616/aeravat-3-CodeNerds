param(
    [Parameter(Mandatory = $true)]
    [string]$DataRoot,

    [int]$Epochs = 60,
    [int]$BatchSize = 32,
    [int]$NumWorkers = 4,
    [double]$LearningRate = 0.0001,

    [bool]$UseGpu = $true,

    [string]$PythonExe = ""
)

$ErrorActionPreference = "Stop"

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

$env:ECG_DATA_DIR = $DataRoot
$env:ECG_EPOCHS = "$Epochs"
$env:ECG_BATCH_SIZE = "$BatchSize"
$env:ECG_NUM_WORKERS = "$NumWorkers"
$env:ECG_LEARNING_RATE = "$LearningRate"
$env:ECG_USE_GPU = $(if ($UseGpu) { "1" } else { "0" })

& $PythonExe -m pip install -r requirements.txt
& $PythonExe main.py
