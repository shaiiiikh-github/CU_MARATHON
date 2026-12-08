<#
.SYNOPSIS
    Commits working tree changes (if any) and pushes unpushed commits one by one.

.EXAMPLE
    .\scripts\commit-and-push.ps1 -Message "fix: resolve layout issue"
.EXAMPLE
    .\scripts\commit-and-push.ps1 -Remote origin -Branch main -DryRun
#>
[CmdletBinding()]
param(
    [string]$Message = "",
    [string]$Remote = "origin",
    [string]$Branch = "",
    [switch]$DryRun
)

function Invoke-Git {
    param(
        [Parameter(Mandatory = $true)]
        [string[]]$Arguments,
        [switch]$AllowFailure
    )

    $output = & git @Arguments 2>&1
    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0 -and -not $AllowFailure) {
        $text = ($output | Out-String).Trim()
        throw "git $($Arguments -join ' ') failed with exit code ${exitCode}: $text"
    }
    return [PSCustomObject]@{
        ExitCode = $exitCode
        Output   = $output
    }
}

$repoCheck = Invoke-Git -Arguments @("rev-parse", "--is-inside-work-tree") -AllowFailure
if ($repoCheck.ExitCode -ne 0) {
    Write-Error "Not inside a git repository."
    exit 1
}

if ([string]::IsNullOrWhiteSpace($Branch)) {
    $Branch = ((Invoke-Git -Arguments @("branch", "--show-current")).Output | Out-String).Trim()
}
if ([string]::IsNullOrWhiteSpace($Branch)) {
    Write-Error "Unable to determine current branch (detached HEAD). Pass -Branch explicitly."
    exit 1
}

$remoteCheck = Invoke-Git -Arguments @("remote", "get-url", $Remote) -AllowFailure
if ($remoteCheck.ExitCode -ne 0) {
    Write-Error "Remote '$Remote' does not exist."
    exit 1
}

$dirty = (Invoke-Git -Arguments @("status", "--porcelain")).Output
if ($dirty) {
    if ([string]::IsNullOrWhiteSpace($Message)) {
        if ($DryRun) {
            $Message = "<commit message required>"
        }
        else {
            $Message = Read-Host "Uncommitted changes detected. Enter commit message (leave empty to skip commit)"
        }
    }

    if (-not [string]::IsNullOrWhiteSpace($Message)) {
        if ($DryRun) {
            Write-Host "[DryRun] Would run: git add -A" -ForegroundColor Yellow
            Write-Host "[DryRun] Would run: git commit -m `"$Message`"" -ForegroundColor Yellow
        }
        else {
            Write-Host "Staging and committing local changes..." -ForegroundColor Cyan
            Invoke-Git -Arguments @("add", "-A") | Out-Null
            Invoke-Git -Arguments @("commit", "-m", $Message) | Out-Null
            Write-Host "Created commit: $Message" -ForegroundColor Green
        }
    }
    else {
        Write-Host "Skipping commit of working tree changes." -ForegroundColor Yellow
    }
}

Write-Host "Fetching $Remote/$Branch..." -ForegroundColor Cyan
$fetchRes = Invoke-Git -Arguments @("fetch", $Remote, $Branch) -AllowFailure

$remoteRef = "$Remote/$Branch"
$refCheck = Invoke-Git -Arguments @("rev-parse", "--verify", "--quiet", $remoteRef) -AllowFailure

if ($fetchRes.ExitCode -eq 0 -and $refCheck.ExitCode -eq 0) {
    $revRange = "$remoteRef..HEAD"
}
else {
    Write-Host "Remote branch '$remoteRef' not found; queuing all commits in $Branch." -ForegroundColor Yellow
    $revRange = "HEAD"
}

$commitsRaw = (Invoke-Git -Arguments @("rev-list", "--reverse", $revRange)).Output
$commits = @($commitsRaw | ForEach-Object { $_.ToString().Trim() } | Where-Object { $_ -ne "" })

if ($commits.Count -eq 0) {
    Write-Host "No commits to push. '$Branch' is up to date with '$remoteRef'." -ForegroundColor Green
    exit 0
}

Write-Host "Found $($commits.Count) commit(s) to push one by one to ${Remote}/${Branch}:" -ForegroundColor Cyan

for ($i = 0; $i -lt $commits.Count; $i++) {
    $sha = $commits[$i]
    $summary = ((Invoke-Git -Arguments @("log", "-1", "--format=%h %s", $sha)).Output | Out-String).Trim()
    $step = "[$($i + 1)/$($commits.Count)]"

    if ($DryRun) {
        Write-Host "[DryRun] $step Would push $summary -> ${Remote}/${Branch}" -ForegroundColor Yellow
        continue
    }

    Write-Host "$step Pushing $summary..." -ForegroundColor White
    $pushRes = Invoke-Git -Arguments @("push", $Remote, "${sha}:refs/heads/$Branch") -AllowFailure
    if ($pushRes.ExitCode -ne 0) {
        $errText = ($pushRes.Output | Out-String).Trim()
        Write-Error "$step Failed to push ${summary}: $errText"
        exit $pushRes.ExitCode
    }
    Write-Host "$step Pushed $summary" -ForegroundColor Green
}

if (-not $DryRun) {
    Invoke-Git -Arguments @("fetch", $Remote, $Branch) -AllowFailure | Out-Null
    Write-Host "All $($commits.Count) commit(s) pushed sequentially to ${Remote}/${Branch}." -ForegroundColor Green
}
