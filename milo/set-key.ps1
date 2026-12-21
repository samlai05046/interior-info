<#
  Friendly 1-Step Gemini API Key Setup for Windows (Zero-Code)
#>
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Root = Split-Path -Parent $PSScriptRoot
$EnvPath = Join-Path $Root ".env"

Write-Host "`n====================================================" -ForegroundColor Cyan
Write-Host "  AtelierAI — 設定免費 Google Gemini API 鎖匙" -ForegroundColor Cyan
Write-Host "====================================================`n" -ForegroundColor Cyan
Write-Host "1. 請去 https://aistudio.google.com/apikey 登入 Google 並複製你嘅 API Key（AIza... 開頭）" -ForegroundColor White
Write-Host "2. 喺下面按【滑鼠右鍵】貼上，然後按【Enter】掣即可：`n" -ForegroundColor Yellow

$Key = Read-Host "請貼上你嘅 Gemini API Key"
$Key = $Key.Trim()

if ([string]::IsNullOrWhiteSpace($Key)) {
  Write-Host "`n未輸入任何內容，已取消設定。" -ForegroundColor Red
  exit 1
}

$Content = "GEMINI_API_KEY=$Key`nBUTTONDOWN_API_KEY=`n"
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($EnvPath, $Content, $Utf8NoBom)

Write-Host "`n✅ 成功儲存！鎖匙已經安全放好喺 .env（唔會被上傳去公開網站）。" -ForegroundColor Green
Write-Host "`n而家即刻幫你測試一次 Milo AI，睇下佢識唔識自動生成新案例...`n" -ForegroundColor Cyan

& (Join-Path $PSScriptRoot "run-local.ps1") -Mode all
