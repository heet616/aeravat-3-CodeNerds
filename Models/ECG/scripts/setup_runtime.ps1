param(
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

& $PythonExe -m pip install -r requirements_runtime.txt
