<#
  Zero-Install Local Preview Server for AtelierAI (Windows PowerShell 5.1)
  Serves ./site on http://localhost:8787 and opens your default browser.
#>
param([int]$Port = 8787, [switch]$NoBrowser)

$Root = Split-Path -Parent $PSScriptRoot
$SiteDir = Join-Path $Root "site"
$Prefix = "http://localhost:$Port/"

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
try {
  $Listener.Start()
} catch {
  Write-Host "Local server could not bind port $Port ($($_.Exception.Message)). Opening offline preview directly..." -ForegroundColor Yellow
  Start-Process (Join-Path $SiteDir "index.html")
  exit 0
}

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".xml"  = "application/xml; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".ico"  = "image/x-icon"
}

Write-Host "`n====================================================" -ForegroundColor Green
Write-Host "  AtelierAI Local Preview Running!" -ForegroundColor Green
Write-Host "  URL: $Prefix" -ForegroundColor White
Write-Host "  Press Ctrl+C or close this window to stop." -ForegroundColor Gray
Write-Host "====================================================`n" -ForegroundColor Green

if (-not $NoBrowser) { Start-Process $Prefix }

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $ReqPath = $Context.Request.Url.LocalPath
    if ($ReqPath -eq "/") { $ReqPath = "/index.html" }
    $RelPath = $ReqPath.TrimStart("/").Replace("/", "\")
    $FullPath = [System.IO.Path]::GetFullPath((Join-Path $SiteDir $RelPath))

    if ($FullPath.StartsWith($SiteDir) -and (Test-Path $FullPath -PathType Leaf)) {
      $Ext = [System.IO.Path]::GetExtension($FullPath).ToLower()
      $Context.Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
      $Context.Response.ContentLength64 = $Bytes.Length
      $Context.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    } else {
      $Context.Response.StatusCode = 404
      $Msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
      $Context.Response.OutputStream.Write($Msg, 0, $Msg.Length)
    }
    $Context.Response.OutputStream.Close()
  }
} finally {
  $Listener.Stop()
}
