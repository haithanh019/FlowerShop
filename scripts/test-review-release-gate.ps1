# Run from repository root with API stopped. No credentials or connection strings logged.
param(
    [string]$ResultsDirectory = (Join-Path ([System.IO.Path]::GetTempPath()) ('FlowerShop-Review-Release-' + [Guid]::NewGuid().ToString('N'))),
    [ValidateRange(1,20)][int]$Repeat = 5
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path 'FlowerShop.slnx')) { throw 'Run from repository root.' }
if ([string]::IsNullOrWhiteSpace($env:FLOWERSHOP_TEST_CONNECTION_STRING)) { throw 'Set FLOWERSHOP_TEST_CONNECTION_STRING.' }
$connection = [System.Data.Common.DbConnectionStringBuilder]::new()
$connection.ConnectionString = $env:FLOWERSHOP_TEST_CONNECTION_STRING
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
    if ($Expected -gt 0 -and [int]$c.total -ne $Expected) { throw "Unexpected test count: $Name (expected $Expected)" }
    Write-Host "$Name : $($c.passed)/$($c.total) passed"
}
Invoke-DotnetChecked -CommandArgs @('build','FlowerShop.slnx','--no-restore','-warnaserror')
$suites = [ordered]@{
    ReviewStatusTransitionPolicyTests = 35
    ReviewDtoValidationTests = 48
    ReviewServiceTests = 20
    ReviewQueryServiceTests = 15
    AdminReviewServiceTests = 10
    ProductRatingAggregationTests = 4
    ReviewHttpTests = 6
}
foreach ($name in $suites.Keys) {
    # Match a full class prefix including the dot to avoid matching AdminReviewServiceTests.
    $namespace = if ($name -eq 'ReviewStatusTransitionPolicyTests') {'Domain'} else {'Application'}
    Invoke-Suite -Name $name -Filter "FullyQualifiedName~FlowerShop.IntegrationTests.$namespace.$name." -Expected $suites[$name]
}
$raceFilter = 'FullyQualifiedName~FlowerShop.IntegrationTests.Application.ReviewServiceTests.|FullyQualifiedName~FlowerShop.IntegrationTests.Application.AdminReviewServiceTests.|FullyQualifiedName~FlowerShop.IntegrationTests.Application.ReviewHttpTests.'
for ($i=1; $i -le $Repeat; $i++) {
    Invoke-Suite -Name "review-regression-$i" -Filter $raceFilter -Expected 36
}
Invoke-Suite -Name 'product-http-regression' -Filter 'FullyQualifiedName~FlowerShop.IntegrationTests.Application.ProductHttpTests.'
Invoke-Suite -Name 'full-regression' -Target 'FlowerShop.slnx'
Write-Host "Runtime test gate passed. Evidence: $ResultsDirectory"
Write-Host 'SQL schema/integrity audits, rating comparisons and release approval remain required.'
