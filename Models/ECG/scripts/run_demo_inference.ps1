param(
    [Parameter(Mandatory = $true)]
    [string]$DataRoot,

    [Parameter(Mandatory = $true)]
    [string]$LabelsCsv,

    [string]$Checkpoint = ".\\checkpoints\\model.ckpt",
    [int]$BatchSize = 16,
    [int]$MaxBatches = 2,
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

if (-not (Test-Path $Checkpoint)) {
    throw "Checkpoint not found: $Checkpoint"
}

& $PythonExe scripts/run_pretrained_demo.py `
    --checkpoint $Checkpoint `
    --data-root $DataRoot `
    --labels-csv $LabelsCsv `
    --batch-size $BatchSize `
    --max-batches $MaxBatches
