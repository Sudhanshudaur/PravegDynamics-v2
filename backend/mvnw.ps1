# mvnw.ps1 — PowerShell Maven wrapper script for Windows
# Equivalent of ./mvnw but works without Git Bash on pure PowerShell.
# Used by CI and by the Makefile when running in a Windows environment.

$MVN_HOME = "C:\Apps\apache-maven-3.9.16"
$JAVA_HOME_ENV = $env:JAVA_HOME

if (-not $JAVA_HOME_ENV) {
    # Try to discover Java automatically
    $javaPath = (Get-Command java -ErrorAction SilentlyContinue)?.Source
    if (-not $javaPath) {
        Write-Error "Java not found. Set JAVA_HOME or add java to PATH."
        exit 1
    }
}

$mvnExe = Join-Path $MVN_HOME "bin\mvn.cmd"
if (-not (Test-Path $mvnExe)) {
    # Fall back to mvn on PATH
    $mvnExe = "mvn"
}

& $mvnExe @args