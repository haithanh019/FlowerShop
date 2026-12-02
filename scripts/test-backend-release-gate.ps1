# 5.13.7 - Run from the solution root, with API and other test writers stopped.
# No migrations, git writes, source edits or credential output. Integration tests write fixture data.
param(
    [switch]$PreflightOnly,
    [ValidateRange(1,20)][int]$Repeat = 5,
    [string]$ResultsDirectory = (Join-Path ([System.IO.Path]::GetTempPath()) ('FlowerShop-Backend-Release-' + [Guid]::NewGuid().ToString('N')))
)
$ErrorActionPreference = 'Stop'
$solution = 'FlowerShop.slnx'
$testProject = 'FlowerShop.IntegrationTests/FlowerShop.IntegrationTests.csproj'
$apiProject = 'FlowerShop.API/FlowerShop.API.csproj'
if (-not (Test-Path -LiteralPath $solution) -or -not (Test-Path -LiteralPath $testProject)) { throw 'Run from FlowerShop solution root.' }
if ([string]::IsNullOrWhiteSpace($env:FLOWERSHOP_TEST_CONNECTION_STRING)) { throw 'Set FLOWERSHOP_TEST_CONNECTION_STRING for FlowerShop_Test.' }
# Windows PowerShell 5.1: construct the SQL-specific builder directly. Use
# PSBase to read CLR properties rather than dictionary-adapted members.
try {
    Add-Type -AssemblyName System.Data
    $sql = [System.Data.SqlClient.SqlConnectionStringBuilder]::new(
        $env:FLOWERSHOP_TEST_CONNECTION_STRING)
    $catalog = [string]$sql.PSBase.InitialCatalog
    $mars = [bool]$sql.PSBase.MultipleActiveResultSets
    $attachedFile = [string]$sql.PSBase.AttachDBFilename
    $dataSource = [string]$sql.PSBase.DataSource
} catch { throw 'Invalid or unsupported SQL Server test connection string. Check local configuration without sharing secrets.' }
if (-not [string]::Equals($catalog, 'FlowerShop_Test', [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Use FlowerShop_Test only. The effective SQL InitialCatalog must equal FlowerShop_Test.'
}
if ($mars) { throw 'Disable MARS.' }
if (-not [string]::IsNullOrWhiteSpace($attachedFile)) {
    throw 'Do not use attached database files or extended properties in the test connection.'
}
if ([string]::IsNullOrWhiteSpace($dataSource)) { throw 'SQL Server instance is required in the test connection string.' }
if ($dataSource.Contains('\\')) { throw 'SQL Server instance name contains two consecutive backslashes. Use a single backslash between server and instance in PowerShell.' }
Write-Host 'Test connection configuration PASS: FlowerShop_Test; MARS disabled.'
# Fail before restore/build if the server is inaccessible. This probe uses the
# Windows PowerShell SQL client; the EF Core tests still use Microsoft.Data.SqlClient.
# Do not rewrite the supplied connection string, log secrets or modify business data.
$probe = $null
$command = $null
try {
    $probe = [System.Data.SqlClient.SqlConnection]::new($env:FLOWERSHOP_TEST_CONNECTION_STRING)
    $probe.Open()
    $command = $probe.CreateCommand()
    $command.CommandText = 'SELECT DB_NAME();'
    $command.CommandTimeout = 5
    $connectedCatalog = [string]$command.ExecuteScalar()
} catch {
    throw 'SQL connectivity preflight failed. Verify the exact server/instance in SSMS, SQL Server service status, authentication and access to FlowerShop_Test. No connection string or credentials are printed.'
} finally {
    if ($null -ne $command) { $command.Dispose() }
    if ($null -ne $probe) { $probe.Dispose() }
}
if (-not [string]::Equals($connectedCatalog, 'FlowerShop_Test', [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Connected database is not FlowerShop_Test. Stop before running tests.'
}
Write-Host 'SQL connectivity preflight PASS: connected to FlowerShop_Test.'
if ($PreflightOnly) { return }
# An explicit false flag conflicts with enabled-rollout acceptance fixtures.
if ($null -ne $env:Checkout__VoucherRedemptionEnabled -and $env:Checkout__VoucherRedemptionEnabled -ne 'true') { throw 'Use the enabled voucher rollout for release regression; disabled rollout is tested separately by existing tests.' }

function Test-PrivateFileName([string]$Name, [bool]$ForPublish = $false) {
    if ($Name -match '^(appsettings\.(Development|Local|Production|Staging)\.json|appsettings\..*\.local\.json|secrets\.json|\.env(\..*)?|.*\.(pfx|p12|key))$') {
        return ($ForPublish -or $Name -ne '.env.example')
    }
    return $false
}
$tracked = @(& git ls-files)
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect Git index.' }
$privateTracked = @($tracked | Where-Object { Test-PrivateFileName ([System.IO.Path]::GetFileName($_)) })
if ($privateTracked.Count -gt 0) {
    $privateTracked | Write-Host
    throw 'Private configuration or key files are tracked. Resolve before release.'
}
if (Test-Path -LiteralPath $ResultsDirectory) { throw 'Use a fresh results directory.' }
New-Item -ItemType Directory -Path $ResultsDirectory | Out-Null
$ResultsDirectory = (Resolve-Path -LiteralPath $ResultsDirectory).Path
$head = & git rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'Cannot identify source commit.' }
$gitStatus = @(& git status --porcelain)
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect working tree.' }
@("HEAD=$head", 'Working tree (path/status only):') + $gitStatus | Set-Content -LiteralPath (Join-Path $ResultsDirectory 'source-state.txt') -Encoding UTF8
Write-Host "Evidence directory: $ResultsDirectory"

function Invoke-DotnetChecked {
    param([string[]]$CommandArgs)
    & dotnet @CommandArgs | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "dotnet failed: $($CommandArgs -join ' ')" }
}
function Get-ClassFilter([string[]]$Classes) {
    return (($Classes | ForEach-Object { "FullyQualifiedName~FlowerShop.IntegrationTests.$_." }) -join '|')
}
function Invoke-Suite {
    param([string]$Name, [string]$Configuration = 'Release', [string]$Filter = '', [int]$Expected = 0, [string]$Target = $testProject)
    $testArgs = @('test',$Target,'-c',$Configuration,'--no-build','--no-restore','--results-directory',$ResultsDirectory,'--logger',"trx;LogFileName=$Name.trx")
    if ($Filter) { $testArgs += @('--filter',$Filter) }
    Invoke-DotnetChecked -CommandArgs $testArgs
    $report = Join-Path $ResultsDirectory "$Name.trx"
    if (-not (Test-Path -LiteralPath $report)) { throw "Missing TRX: $Name" }
    [xml]$trx = Get-Content -LiteralPath $report -Raw
    $c = $trx.SelectSingleNode("/*[local-name()='TestRun']/*[local-name()='ResultSummary']/*[local-name()='Counters']")
    if (-not $c -or [int]$c.total -le 0 -or [int]$c.passed -ne [int]$c.total -or [int]$c.failed -ne 0 -or [int]$c.executed -ne [int]$c.total) { throw "Incomplete or failing TRX: $Name" }
    $rows = @($trx.SelectNodes("/*[local-name()='TestRun']/*[local-name()='Results']/*[local-name()='UnitTestResult']"))
    if ($rows.Count -ne [int]$c.total -or @($rows | Where-Object { $_.outcome -ne 'Passed' }).Count -ne 0) { throw "Missing, skipped or failing test results: $Name" }
    if ($Expected -gt 0 -and [int]$c.total -ne $Expected) { throw "Unexpected test count: $Name (expected $Expected, got $($c.total)). Review test discovery." }
    $names = @($rows | ForEach-Object { [string]$_.testName } | Sort-Object -CaseSensitive)
    "$Name : $($c.passed)/$($c.total) passed" | Tee-Object -FilePath (Join-Path $ResultsDirectory 'suite-summary.txt') -Append | Out-Host
    return [pscustomobject]@{ Count = [int]$c.total; Names = $names }
}

# .NET 10 supports transitive NuGet auditing on restore. Treat warnings, including
# known vulnerabilities and unavailable advisory data, as blocking rather than suppressing them.
Invoke-DotnetChecked -CommandArgs @('restore',$solution,'-p:NuGetAudit=true','-p:NuGetAuditMode=all','-warnaserror')
foreach ($configuration in @('Debug','Release')) {
    Invoke-DotnetChecked -CommandArgs @('build',$solution,'-c',$configuration,'--no-restore','-warnaserror')
}
$finalAudit = [ordered]@{
    'Architecture.BackendArchitectureTests' = 6
    'Infrastructure.BackendDatabaseSchemaTests' = 3
    'Architecture.BackendSecurityTests' = 5
    'Infrastructure.BackendPerformanceTests' = 6
    'Architecture.BackendApiContractTests' = 3
    'Architecture.BackendDeploymentTests' = 17
}
foreach ($class in $finalAudit.Keys) {
    $null = Invoke-Suite -Name ($class.Split('.')[-1]) -Filter (Get-ClassFilter @($class)) -Expected $finalAudit[$class]
}
$focused = Invoke-Suite -Name 'backend-final-audit' -Filter (Get-ClassFilter @($finalAudit.Keys)) -Expected 40
$notifications = @('Application.NotificationDtoValidationTests','Infrastructure.NotificationSchemaTests','Application.NotificationMapperTests','Application.NotificationQueryServiceTests','Application.NotificationCommandServiceTests','Application.NotificationEventIntegrationTests','Application.NotificationHttpTests','Application.NotificationLifecycleHttpTests')
$notificationSuite = Invoke-Suite -Name 'notification-all' -Filter (Get-ClassFilter $notifications) -Expected 75
$race = @('Infrastructure.BackendPerformanceTests','Infrastructure.AdditionalTransactionLockTests','Application.CheckoutConcurrencyTests','Application.CrossUserCheckoutConcurrencyHttpTests','Application.VoucherCancellationConcurrencyTests','Application.CodPaymentConcurrencyHttpTests','Application.NotificationEventIntegrationTests','Application.NotificationCommandServiceTests','Application.NotificationLifecycleHttpTests')
for ($i=1; $i -le $Repeat; $i++) {
    $null = Invoke-Suite -Name "concurrency-$i" -Filter (Get-ClassFilter $race) -Expected 37
}
$debug = Invoke-Suite -Name 'full-debug' -Configuration Debug -Target $solution
$release = Invoke-Suite -Name 'full-release' -Configuration Release -Target $solution
if ($debug.Count -ne $release.Count -or ([string]::Join("`n", $debug.Names) -cne [string]::Join("`n", $release.Names))) { throw 'Debug and Release discovered different test sets.' }
if ($release.Count -lt 115) { throw 'Full regression did not include the minimum reviewed test coverage.' }
# Check that focused test names are actually represented in both full runs.
foreach ($name in @($focused.Names) + @($notificationSuite.Names)) {
    if ($name -cnotin $release.Names) { throw "Focused test missing from full regression: $name" }
}

$publish = Join-Path $ResultsDirectory 'publish'
Invoke-DotnetChecked -CommandArgs @('publish',$apiProject,'-c','Release','--no-restore','-warnaserror','-o',$publish)
if (-not (Test-Path -LiteralPath (Join-Path $publish 'FlowerShop.API.dll')) -or -not (Test-Path -LiteralPath (Join-Path $publish 'FlowerShop.API.runtimeconfig.json'))) { throw 'Incomplete publish artifact.' }
$privatePublished = @(Get-ChildItem -LiteralPath $publish -Recurse -File -Force | Where-Object { Test-PrivateFileName $_.Name $true })
if ($privatePublished.Count -gt 0) {
    $privatePublished | ForEach-Object { Write-Host $_.Name }
    throw 'Private configuration or key files found in publish artifact.'
}
# Defense-in-depth: inspect known secret slots in the base config without displaying values.
$configPath = Join-Path $publish 'appsettings.json'
if (-not (Test-Path -LiteralPath $configPath)) { throw 'Published base appsettings.json missing.' }
$config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
if ($null -ne $config.ConnectionStrings -and @($config.ConnectionStrings.PSObject.Properties | Where-Object { -not [string]::IsNullOrWhiteSpace([string]$_.Value) }).Count -gt 0) { throw 'ConnectionStrings values found in published base configuration.' }
foreach ($value in @($config.Jwt.Key, $config.Cloudinary.ApiKey, $config.Cloudinary.ApiSecret)) {
    if (-not [string]::IsNullOrWhiteSpace([string]$value)) { throw 'Known secret field is populated in published base configuration.' }
}
Write-Host "Runtime and publish gate PASS: $($release.Count) full-suite cases in each configuration."
Write-Host "Evidence: $ResultsDirectory"
Write-Host 'Manual pre/post SQL audits, secret-history review, deployment smoke checks and final sign-off are still required.'
