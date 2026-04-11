param(
    [string]$BindHost = "0.0.0.0",
    [int]$Port = 8000,
    [string]$PythonExe = ""
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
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

    & $PythonExe -m uvicorn api_fastapi:app --host $BindHost --port $Port
}
finally {
    Pop-Location
}
