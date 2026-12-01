# 5.13.8: offline review of the previously generated release gate reports.
# Does not connect to SQL, build, test, modify source, or write Git history.
param(
    [Parameter(Mandatory=$true)][string]$EvidenceDirectory,
    [ValidateRange(1,20)][int]$Repeat = 5,
    [ValidateRange(1,2147483647)][int]$ExpectedFullCount = 597
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $EvidenceDirectory -PathType Container)) { throw 'Evidence directory not found.' }
$root = (Resolve-Path -LiteralPath $EvidenceDirectory).Path
function Read-Suite([string]$Name, [int]$Expected) {
    $path = Join-Path $root "$Name.trx"
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing report: $Name.trx" }
    [xml]$doc = Get-Content -LiteralPath $path -Raw
    $c = $doc.SelectSingleNode("/*[local-name()='TestRun']/*[local-name()='ResultSummary']/*[local-name()='Counters']")
    if ($null -eq $c) { throw "Missing test counters: $Name" }
    if ([int]$c.total -ne $Expected -or [int]$c.passed -ne $Expected -or [int]$c.executed -ne $Expected -or [int]$c.failed -ne 0) { throw "Unexpected test counts: $Name" }
    $rows = @($doc.SelectNodes("/*[local-name()='TestRun']/*[local-name()='Results']/*[local-name()='UnitTestResult']"))
    if ($rows.Count -ne $Expected -or @($rows | Where-Object { $_.GetAttribute('outcome') -cne 'Passed' -or [string]::IsNullOrWhiteSpace($_.GetAttribute('testName')) }).Count -ne 0) { throw "Incomplete or nonpassing test results: $Name" }
    $names = @($rows | ForEach-Object { $_.GetAttribute('testName') } | Sort-Object -CaseSensitive)
    Write-Host "$Name : $Expected/$Expected passed"
    return [pscustomobject]@{ Names = $names; Count = $Expected }
}
$source = Join-Path $root 'source-state.txt'
if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw 'Missing source-state.txt.' }
$first = Get-Content -LiteralPath $source -TotalCount 1
if ($first -notmatch '^HEAD=([0-9a-fA-F]{40}|[0-9a-fA-F]{64})$') { throw 'Invalid HEAD in source-state.txt.' }
Write-Host "Recorded $first (review any working-tree changes separately)."
$focusedClasses = [ordered]@{
    BackendArchitectureTests = 6
    BackendDatabaseSchemaTests = 3
    BackendSecurityTests = 5
    BackendPerformanceTests = 6
    BackendApiContractTests = 3
    BackendDeploymentTests = 17
}
$individual = @()
foreach ($name in $focusedClasses.Keys) { $individual += (Read-Suite $name $focusedClasses[$name]).Names }
$focused = Read-Suite 'backend-final-audit' 40
$notification = Read-Suite 'notification-all' 75
if (([string]::Join("`n", @($individual | Sort-Object -CaseSensitive))) -cne ([string]::Join("`n", $focused.Names))) { throw 'Focused class results differ from combined audit.' }
$race = $null
for ($i = 1; $i -le $Repeat; $i++) {
    $current = Read-Suite "concurrency-$i" 37
    if ($null -ne $race -and ([string]::Join("`n", $race.Names)) -cne ([string]::Join("`n", $current.Names))) { throw 'Concurrency test set changed between iterations.' }
    $race = $current
}
$debug = Read-Suite 'full-debug' $ExpectedFullCount
$release = Read-Suite 'full-release' $ExpectedFullCount
if (([string]::Join("`n", $debug.Names)) -cne ([string]::Join("`n", $release.Names))) { throw 'Debug and Release test names differ.' }
foreach ($name in @($focused.Names) + @($notification.Names) + @($race.Names)) {
    if ($name -cnotin $release.Names) { throw 'A focused test is missing from the full run.' }
}
$publish = Join-Path $root 'publish'
foreach ($name in @('FlowerShop.API.dll','FlowerShop.API.runtimeconfig.json','appsettings.json')) {
    if (-not (Test-Path -LiteralPath (Join-Path $publish $name) -PathType Leaf)) { throw "Missing publish file: $name" }
}
$private = @(Get-ChildItem -LiteralPath $publish -Recurse -File -Force | Where-Object { $_.Name -match '^(appsettings\.(Development|Local|Production|Staging)\.json|appsettings\..*\.local\.json|secrets\.json|\.env(\..*)?|.*\.(pfx|p12|key))$' })
if ($private.Count -ne 0) { throw 'Private filenames found in publish output. Review locally.' }
$config = Get-Content -LiteralPath (Join-Path $publish 'appsettings.json') -Raw | ConvertFrom-Json
if ($null -ne $config.ConnectionStrings -and @($config.ConnectionStrings.PSObject.Properties | Where-Object { -not [string]::IsNullOrWhiteSpace([string]$_.Value) }).Count -gt 0) { throw 'Connection string value found in published base config.' }
foreach ($value in @($config.Jwt.Key, $config.Cloudinary.ApiKey, $config.Cloudinary.ApiSecret)) { if (-not [string]::IsNullOrWhiteSpace([string]$value)) { throw 'Known secret slot populated in published base config.' } }
$hash = (Get-FileHash -LiteralPath (Join-Path $publish 'FlowerShop.API.dll') -Algorithm SHA256).Hash
Write-Host "API DLL SHA256: $hash"
Write-Host "Backend release evidence PASS: $ExpectedFullCount/$ExpectedFullCount in Debug and Release."
Write-Host 'Offline consistency check only. Review SQL audits, Git history, exact source/diff and manual acceptance separately.'
