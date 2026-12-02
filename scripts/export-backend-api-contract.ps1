# Export discovery documents from a running local Development API. No login or mutation.
param(
    [string]$BaseUrl = 'https://localhost:7221',
    [string]$OutputDirectory = (Join-Path ([System.IO.Path]::GetTempPath()) ('FlowerShop-API-Contract-' + [Guid]::NewGuid().ToString('N')))
)
$ErrorActionPreference = 'Stop'
$uri = [Uri]$BaseUrl
if (-not $uri.IsAbsoluteUri -or $uri.Scheme -ne 'https' -or -not $uri.IsLoopback -or $uri.AbsolutePath -ne '/' -or $uri.Query -or $uri.Fragment -or $uri.UserInfo) {
    throw 'Use the local HTTPS API origin, e.g. https://localhost:7221.'
}
if (Test-Path -LiteralPath $OutputDirectory) { throw 'Choose a fresh output directory.' }
$origin = $uri.GetLeftPart([UriPartial]::Authority)
$openApi = Invoke-WebRequest -Uri ($origin + '/openapi/v1.json') -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 60
$document = $openApi.Content | ConvertFrom-Json
if (-not $document.openapi -or -not $document.paths) { throw 'Invalid OpenAPI document.' }
$metadata = Invoke-WebRequest -Uri ($origin + '/odata/v1/$metadata') -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 60
# Parse XML without resolving external DTDs/entities.
$settings = New-Object System.Xml.XmlReaderSettings
$settings.DtdProcessing = [System.Xml.DtdProcessing]::Prohibit
$settings.XmlResolver = $null
$reader = [System.Xml.XmlReader]::Create([System.IO.StringReader]::new([string]$metadata.Content), $settings)
try { $xml = New-Object System.Xml.XmlDocument; $xml.XmlResolver = $null; $xml.Load($reader) } finally { $reader.Dispose() }
$sets = @($xml.SelectNodes("//*[local-name()='EntitySet']") | ForEach-Object { $_.GetAttribute('Name') } | Sort-Object)
if (($sets -join ',') -ne 'AdminProducts,Categories,Products') { throw 'OData entity sets differ from reviewed baseline.' }
New-Item -ItemType Directory -Path $OutputDirectory | Out-Null
$encoding = [System.Text.UTF8Encoding]::new($false)
[System.IO.File]::WriteAllText((Join-Path $OutputDirectory 'openapi.v1.json'), [string]$openApi.Content, $encoding)
[System.IO.File]::WriteAllText((Join-Path $OutputDirectory 'odata-metadata.xml'), [string]$metadata.Content, $encoding)
Write-Host "Discovery documents exported to: $OutputDirectory"
Write-Host 'Review with docs/backend-api-contract.json. OpenAPI may omit OData or legacy IActionResult response schemas; export is not a full API acceptance test.'
