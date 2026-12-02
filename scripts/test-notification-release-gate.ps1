# Run from Solution root. No source changes, no database migration, no Git operations.
param(
    [string]$ResultsDirectory = (Join-Path ([System.IO.Path]::GetTempPath()) ('FlowerShop-Notification-Release-' + [Guid]::NewGuid().ToString('N'))),
    [ValidateRange(1,20)][int]$Repeat = 5
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath 'FlowerShop.slnx')) { throw 'Run from FlowerShop solution root.' }
if ([string]::IsNullOrWhiteSpace($env:FLOWERSHOP_TEST_CONNECTION_STRING)) { throw 'Set FLOWERSHOP_TEST_CONNECTION_STRING.' }
try {
    $connection = [System.Data.Common.DbConnectionStringBuilder]::new()
    $connection.ConnectionString = $env:FLOWERSHOP_TEST_CONNECTION_STRING
} catch { throw 'Invalid test connection string; check local settings.' }
$catalogs = @(@('Database','Initial Catalog') | Where-Object { $connection.ContainsKey($_) } | ForEach-Object { [string]$connection[$_] })
if ($catalogs.Count -eq 0 -or @($catalogs | Where-Object { $_ -ne 'FlowerShop_Test' }).Count -ne 0) { throw 'Use FlowerShop_Test only.' }
if ($connection.ContainsKey('MultipleActiveResultSets') -and [string]$connection['MultipleActiveResultSets'] -notin @('false','no','0')) { throw 'Disable MARS.' }
if (Test-Path -LiteralPath $ResultsDirectory) { throw 'Choose a fresh results directory.' }
New-Item -ItemType Directory -Path $ResultsDirectory | Out-Null
$ResultsDirectory = (Resolve-Path -LiteralPath $ResultsDirectory).Path
$project = 'FlowerShop.IntegrationTests/FlowerShop.IntegrationTests.csproj'
function Invoke-DotnetChecked {
    param([string[]]$CommandArgs)
    & dotnet @CommandArgs
    if ($LASTEXITCODE -ne 0) { throw "dotnet failed: $($CommandArgs -join ' ')" }
}
function Invoke-Suite {
    param([string]$Name, [string]$Filter = '', [int]$Expected = 0, [string]$Target = $project)
    $testArgs = @('test',$Target,'--no-build','--results-directory',$ResultsDirectory,'--logger',"trx;LogFileName=$Name.trx")
    if ($Filter) { $testArgs += @('--filter',$Filter) }
    Invoke-DotnetChecked -CommandArgs $testArgs
    $report = Join-Path $ResultsDirectory "$Name.trx"
    if (-not (Test-Path -LiteralPath $report)) { throw "Missing TRX: $Name" }
    [xml]$trx = Get-Content -LiteralPath $report -Raw
    $c = $trx.TestRun.ResultSummary.Counters
    if (-not $c -or [int]$c.total -le 0 -or [int]$c.passed -ne [int]$c.total -or [int]$c.failed -ne 0) { throw "Incomplete/failing TRX: $Name" }
    if ($Expected -gt 0 -and [int]$c.total -ne $Expected) { throw "Unexpected test count: $Name (expected $Expected, got $($c.total)); review source/test discovery." }
    Write-Host "$Name : $($c.passed)/$($c.total) passed"
}
Invoke-DotnetChecked -CommandArgs @('build','FlowerShop.slnx','-warnaserror')
$suites = [ordered]@{
    NotificationDtoValidationTests = 25
    NotificationSchemaTests = 14
    NotificationMapperTests = 15
    NotificationQueryServiceTests = 2
    NotificationCommandServiceTests = 6
    NotificationEventIntegrationTests = 6
    NotificationHttpTests = 3
    NotificationLifecycleHttpTests = 4
}
$filters = @()
foreach ($name in $suites.Keys) {
    $ns = if ($name -eq 'NotificationSchemaTests') {'Infrastructure'} else {'Application'}
    $filter = "FullyQualifiedName~FlowerShop.IntegrationTests.$ns.$name."
    $filters += $filter
    Invoke-Suite -Name $name -Filter $filter -Expected $suites[$name]
}
Invoke-Suite -Name 'notification-all' -Filter ($filters -join '|') -Expected 75
$raceFilter = 'FullyQualifiedName~NotificationCommandServiceTests.|FullyQualifiedName~NotificationEventIntegrationTests.|FullyQualifiedName~NotificationLifecycleHttpTests.'
for ($i=1; $i -le $Repeat; $i++) {
    Invoke-Suite -Name "notification-regression-$i" -Filter $raceFilter -Expected 16
}
Invoke-Suite -Name 'full-regression' -Target 'FlowerShop.slnx'
Write-Host "Runtime test gate passed. Evidence: $ResultsDirectory"
Write-Host 'SQL schema and integrity audits (pre/post) and manual sign-off still required.'
