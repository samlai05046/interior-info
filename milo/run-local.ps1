<#
  Milo Local Runner for Windows (Zero-Install PowerShell 5.1)
  Works right out of the box on Windows WITHOUT installing Node.js or Python!
  - Syncs config & cleans catalog
  - Rebuilds static SEO pages (site/cases/*.html), sitemap.xml, rss.xml, and offline bundle.js
  - Optionally calls Google Gemini API if GEMINI_API_KEY is set in .env or environment
  - Generates weekly newsletter draft, Pinterest/Reddit cold-start pack, and Morning CEO Brief
#>

param(
  [ValidateSet("all", "build-seo", "hunt", "newsletter", "brief")]
  [string]$Mode = "all"
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = Split-Path -Parent $PSScriptRoot
$SiteDir = Join-Path $Root "site"
$DataDir = Join-Path $SiteDir "data"
$CasesDir = Join-Path $SiteDir "cases"
$OutputDir = Join-Path $Root "output"
$Today = (Get-Date).ToString("yyyy-MM-dd")

# Load optional .env file
$EnvFile = Join-Path $Root ".env"
if (Test-Path $EnvFile) {
  Get-Content $EnvFile -Encoding UTF8 | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+?)\s*$') {
      $k = $Matches[1]
      $v = $Matches[2].Trim('"').Trim("'")
      if (-not [string]::IsNullOrWhiteSpace($v)) {
        [Environment]::SetEnvironmentVariable($k, $v, "Process")
      }
    }
  }
}

$GeminiKey = [Environment]::GetEnvironmentVariable("GEMINI_API_KEY", "Process")
$Config = Get-Content (Join-Path $PSScriptRoot "config.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$Identity = Get-Content (Join-Path $PSScriptRoot "IDENTITY.md") -Raw -Encoding UTF8

function Write-Utf8NoBom([string]$Path, [string]$Text) {
  $dir = Split-Path -Parent $Path
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($Path, $Text, $utf8NoBom)
}

function Escape-Html([string]$s) {
  if ($null -eq $s) { return "" }
  return [System.Net.WebUtility]::HtmlEncode($s)
}

function Escape-Xml([string]$s) {
  if ($null -eq $s) { return "" }
  return [System.Security.SecurityElement]::Escape($s)
}

function To-Slug([string]$s) {
  $slug = ($s.ToLower() -replace '[^a-z0-9]+', '-').Trim('-')
  if ($slug.Length -gt 72) { $slug = $slug.Substring(0, 72).TrimEnd('-') }
  return $slug
}

function Invoke-Gemini([string]$Prompt, [bool]$ExpectJson = $false) {
  if ([string]::IsNullOrWhiteSpace($GeminiKey) -or $GeminiKey -eq "paste_your_free_gemini_api_key_here") {
    return $null
  }
  $model = if ($Config.agent.geminiModel) { $Config.agent.geminiModel } else { "gemini-3.5-flash-lite" }
  $uri = "https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=$([uri]::EscapeDataString($GeminiKey))"
  $genConfig = @{ temperature = $(if ($ExpectJson) { 0.4 } else { 0.7 }) }
  if ($ExpectJson) { $genConfig.responseMimeType = "application/json" }

  $payload = @{
    system_instruction = @{ parts = @(@{ text = "You are Milo, an autonomous AI business operator.`n`n$Identity" }) }
    contents = @(@{ role = "user"; parts = @(@{ text = $Prompt }) })
    generationConfig = $genConfig
  } | ConvertTo-Json -Depth 10

  $resp = Invoke-RestMethod -Uri $uri -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($payload))
  $text = $resp.candidates[0].content.parts[0].text
  if ($ExpectJson) {
    $clean = ($text -replace '^```json\s*', '' -replace '```$', '').Trim()
    return ($clean | ConvertFrom-Json)
  }
  return $text.Trim()
}

Write-Host "`n=============================================" -ForegroundColor Cyan
Write-Host "  Milo AI Autopilot (Local Windows Runner)" -ForegroundColor Cyan
Write-Host "  Date: $Today | Mode: $Mode" -ForegroundColor Cyan
Write-Host "=============================================`n" -ForegroundColor Cyan

$UseCasesPath = Join-Path $DataDir "use-cases.json"
$ToolsPath = Join-Path $DataDir "tools.json"
$NewsletterPath = Join-Path $DataDir "latest-newsletter.json"

$rawUseCases = Get-Content $UseCasesPath -Raw -Encoding UTF8 | ConvertFrom-Json
$UseCases = @()
foreach ($u in $rawUseCases) { $UseCases += $u }

$rawTools = Get-Content $ToolsPath -Raw -Encoding UTF8 | ConvertFrom-Json
$Tools = @()
foreach ($t in $rawTools) { $Tools += $t }

$Newsletter = Get-Content $NewsletterPath -Raw -Encoding UTF8 | ConvertFrom-Json

$AddedCount = 0

# Step 1: Optional Live Hunt via Gemini API
if (($Mode -eq "all" -or $Mode -eq "hunt") -and -not [string]::IsNullOrWhiteSpace($GeminiKey) -and $GeminiKey -ne "paste_your_free_gemini_api_key_here") {
  Write-Host "[1/4] Calling Gemini API to curate a new interior design AI workflow..." -ForegroundColor Yellow
  try {
    $existingTitles = ($UseCases | ForEach-Object { "- $($_.title)" }) -join "`n"
    $huntPrompt = @"
Existing workflows already on RenderBrief (DO NOT duplicate):
$existingTitles

Curate 1 NEW, highly practical, studio-grade Interior Design AI workflow that saves real billable hours.
Return ONLY a JSON array with 1 object matching this exact schema:
[
  {
    "title": "Specific English title (max 80 chars)",
    "titleZh": "Natural Traditional Chinese title",
    "category": "One of: 3D Rendering & Visualization | Concept & Moodboards | FF&E & Material Sourcing | Floor Plans & Space Planning | Client Proposals & Marketing | Virtual Staging & Renovation",
    "difficulty": "Beginner | Intermediate",
    "timeSavedHours": 3,
    "timeSavedLabel": "Saves 3 hrs / project",
    "tools": ["Tool1", "Tool2"],
    "styles": ["Tag1", "Tag2"],
    "source": "Curated by Milo AI",
    "summary": "2-3 concise sentences written like a working interior designer.",
    "summaryZh": "2-3 natural Traditional Chinese sentences.",
    "steps": ["Step 1...", "Step 2...", "Step 3...", "Step 4..."],
    "prompt": "Concrete copyable prompt interior designers can immediately paste and use.",
    "designerNote": "1 insider field tip from a practicing interior designer.",
    "designerNoteZh": "1 Traditional Chinese insider tip."
  }
]
"@
    $rawNew = Invoke-Gemini -Prompt $huntPrompt -ExpectJson $true
    $newItems = @()
    if ($rawNew -is [System.Array]) {
      foreach ($x in $rawNew) { $newItems += $x }
    } elseif ($null -ne $rawNew) {
      $newItems += $rawNew
    }
    $existingSlugs = @{}
    foreach ($u in $UseCases) { $existingSlugs[$u.slug] = $true }

    foreach ($item in $newItems) {
      $slug = To-Slug $item.title
      if ($slug -and -not $existingSlugs.ContainsKey($slug)) {
        $nextId = "uc-{0:D3}" -f ($UseCases.Count + 1)
        $entry = [ordered]@{
          id = $nextId
          slug = $slug
          title = $item.title
          titleZh = $item.titleZh
          category = $item.category
          difficulty = $item.difficulty
          timeSavedHours = $item.timeSavedHours
          timeSavedLabel = $item.timeSavedLabel
          tools = @($item.tools)
          styles = @($item.styles)
          dateAdded = $Today
          source = $item.source
          upvotes = 38
          summary = $item.summary
          summaryZh = $item.summaryZh
          steps = @($item.steps)
          prompt = $item.prompt
          designerNote = $item.designerNote
          designerNoteZh = $item.designerNoteZh
        }
        $UseCases = @($entry) + $UseCases
        $existingSlugs[$slug] = $true
        $AddedCount++
      }
    }
    if ($AddedCount -gt 0) {
      Write-Utf8NoBom $UseCasesPath (($UseCases | ConvertTo-Json -Depth 10) + "`n")
      Write-Host "      -> Added $AddedCount brand-new AI workflow(s)!" -ForegroundColor Green
    }
  } catch {
    $errDetail = $_.Exception.Message
    if ($_.Exception.Response) {
      try {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $errDetail = "$errDetail | $($reader.ReadToEnd())"
      } catch {}
    }
    Write-Host "      -> Gemini live hunt skipped ($errDetail)" -ForegroundColor DarkYellow
    Write-Utf8NoBom (Join-Path $OutputDir "last-error.txt") $errDetail
  }
} else {
  Write-Host "[1/4] Hunt running in Preview Mode (add free GEMINI_API_KEY in .env to auto-generate new cases)." -ForegroundColor Gray
}

# Step 2: Build SEO Pages, Sitemap, RSS, Site Config & Offline Bundle
Write-Host "[2/4] Building static SEO pages, sitemap.xml, rss.xml, and offline bundle.js..." -ForegroundColor Yellow

$PublicConfig = [ordered]@{
  brand = $Config.brand
  monetization = $Config.monetization
}
Write-Utf8NoBom (Join-Path $DataDir "site-config.json") (($PublicConfig | ConvertTo-Json -Depth 10) + "`n")

$BundleObj = [ordered]@{
  useCases = $UseCases
  tools = $Tools
  newsletter = $Newsletter
  config = $PublicConfig
}
Write-Utf8NoBom (Join-Path $DataDir "bundle.js") ("window.__ATELIER_BUNDLE__ = " + ($BundleObj | ConvertTo-Json -Depth 12) + ";`n")

if (-not (Test-Path $CasesDir)) { New-Item -ItemType Directory -Path $CasesDir -Force | Out-Null }
$BaseUrl = $Config.brand.siteUrl.TrimEnd("/")

foreach ($item in $UseCases) {
  $stepsHtml = ($item.steps | ForEach-Object { "<li>$(Escape-Html $_)</li>" }) -join "`n        "
  $toolsHtml = ($item.tools | ForEach-Object { "<span class=`"tool-chip`">$(Escape-Html $_)</span>" }) -join ""
  $noteHtml = if ($item.designerNote) { "<div class=`"designer-note-box`"><strong>Interior Designer's Field Note:</strong> $(Escape-Html $item.designerNote)</div>" } else { "" }
  $pageHtml = @"
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>$(Escape-Html $item.title) — RenderBrief</title>
  <meta name="description" content="$(Escape-Html $item.summary)" />
  <link rel="canonical" href="$(Escape-Html "$BaseUrl/cases/$($item.slug).html")" />
  <link rel="stylesheet" href="../assets/styles.css" />
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a href="../index.html" class="brand">
        <span class="brand-mark">R</span>
        <span class="brand-name">RenderBrief</span>
      </a>
      <a href="../index.html#directory" class="btn btn-outline btn-sm">&larr; Back to All Workflows</a>
    </div>
  </header>
  <main class="container" style="padding:40px 0 64px;max-width:820px;">
    <article class="hero-card" style="display:block;padding:36px;">
      <div class="card-meta-top">
        <span class="cat-tag">$(Escape-Html $item.category)</span>
        <span class="time-badge">$(Escape-Html $item.timeSavedLabel) &middot; $(Escape-Html $item.difficulty)</span>
      </div>
      <h1 style="font-size:38px;margin-top:14px;">$(Escape-Html $item.title)</h1>
      <p style="font-size:16px;color:var(--ink-muted);">$(Escape-Html $item.summary)</p>
      <div class="tool-chips" style="margin:18px 0;">$toolsHtml</div>
      <h2>Step-by-Step Studio Workflow</h2>
      <ol class="steps-list">
        $stepsHtml
      </ol>
      <h2>Copyable Production Prompt</h2>
      <div class="prompt-box">$(Escape-Html $item.prompt)</div>
      $noteHtml
      <div style="margin-top:28px;display:flex;gap:12px;flex-wrap:wrap;">
        <a href="../index.html#case=$([uri]::EscapeDataString($item.slug))" class="btn btn-primary">Open Interactive View</a>
        <a href="../index.html#newsletter" class="btn btn-accent">Get 5 New Workflows Every Monday</a>
      </div>
    </article>
  </main>
</body>
</html>
"@
  Write-Utf8NoBom (Join-Path $CasesDir "$($item.slug).html") $pageHtml
}

# Sitemap
$sitemapUrls = @("  <url><loc>$(Escape-Xml $BaseUrl)/</loc><lastmod>$Today</lastmod><priority>1.0</priority></url>")
foreach ($u in $UseCases) {
  $d = if ($u.dateAdded) { $u.dateAdded } else { $Today }
  $sitemapUrls += "  <url><loc>$(Escape-Xml $BaseUrl)/cases/$(Escape-Xml $u.slug).html</loc><lastmod>$(Escape-Xml $d)</lastmod><priority>0.8</priority></url>"
}
$sitemapXml = "<?xml version=`"1.0`" encoding=`"UTF-8`"?>`n<urlset xmlns=`"http://www.sitemaps.org/schemas/sitemap/0.9`">`n$($sitemapUrls -join "`n")`n</urlset>`n"
Write-Utf8NoBom (Join-Path $SiteDir "sitemap.xml") $sitemapXml

# RSS
$rssItems = @()
foreach ($u in ($UseCases | Select-Object -First 20)) {
  $rssItems += @"
    <item>
      <title>$(Escape-Xml $u.title)</title>
      <link>$(Escape-Xml $BaseUrl)/cases/$(Escape-Xml $u.slug).html</link>
      <guid>$(Escape-Xml $BaseUrl)/cases/$(Escape-Xml $u.slug).html</guid>
      <description>$(Escape-Xml $u.summary)</description>
    </item>
"@
}
$rssXml = @"
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>$(Escape-Xml $Config.brand.name) — $(Escape-Xml $Config.brand.tagline)</title>
    <link>$(Escape-Xml $BaseUrl)/</link>
    <description>Daily AI workflows and tools curated by a working interior designer.</description>
$($rssItems -join "`n")
  </channel>
</rss>
"@
Write-Utf8NoBom (Join-Path $SiteDir "rss.xml") $rssXml
Write-Host "      -> Built $($UseCases.Count) SEO pages, sitemap.xml, rss.xml, and bundle.js." -ForegroundColor Green

# Step 3: Newsletter & Cold-Start Social Pack
Write-Host "[3/4] Generating Weekly Newsletter & Cold-Start Traffic Pack..." -ForegroundColor Yellow
$Top5 = $UseCases | Select-Object -First 5
$NlLines = @()
$idx = 1
foreach ($u in $Top5) {
  $NlLines += "### $idx. $($u.title) ($($u.timeSavedLabel))`n$($u.summary)`n- **Tools:** $($u.tools -join ', ')`n- **Designer's Note:** $($u.designerNote)`n- **Link:** $BaseUrl/cases/$($u.slug).html`n"
  $idx++
}
$NlMd = @"
# RenderBrief Weekly — Weekly Issue ($Today)

Welcome to **RenderBrief Weekly** — five studio-tested AI workflows curated by a working interior designer.

---

$($NlLines -join "`n")
---

**Featured Sponsor Slot:** $($Config.monetization.sponsor.name) — $($Config.monetization.sponsor.headline)
"@
Write-Utf8NoBom (Join-Path $OutputDir "newsletters\$Today.md") $NlMd

$Top3 = $UseCases | Select-Object -First 3
$SocialLines = @("# Cold-Start Traffic Pack ($Today)`n`n> Spend 10 minutes a week posting 2–3 Pinterest Pins or 1 helpful Reddit post to drive free organic visitors from zero followers.`n")
$pIdx = 1
foreach ($u in $Top3) {
  $SocialLines += "## Pinterest Pin #$pIdx`n- **Title:** $($u.title) | Interior Design AI Workflow`n- **Description:** $($u.summary) Save this workflow & copy the exact prompt on RenderBrief. #InteriorDesignAI #InteriorDesigner #HomeDesign #ArchViz`n- **Link:** $BaseUrl/cases/$($u.slug).html`n"
  $pIdx++
}
Write-Utf8NoBom (Join-Path $OutputDir "social\$Today.md") ($SocialLines -join "`n")
Write-Host "      -> Saved output/newsletters/$Today.md and output/social/$Today.md." -ForegroundColor Green

# Step 4: Morning CEO Brief + Reverse-Prompting Questions
Write-Host "[4/4] Writing Milo Morning CEO Brief & Reverse-Prompting Questions..." -ForegroundColor Yellow
$CatCounts = @{}
foreach ($u in $UseCases) {
  if (-not $CatCounts.ContainsKey($u.category)) { $CatCounts[$u.category] = 0 }
  $CatCounts[$u.category]++
}
$CatSummary = ($CatCounts.GetEnumerator() | Sort-Object Name | ForEach-Object { "  - $($_.Key): $($_.Value)" }) -join "`n"

$BriefMd = @"
# Milo 每日匯報（Morning CEO Brief）— $Today

## 網站即時狀態
- **已上架實戰案例數：** $($UseCases.Count) 個
- **今日新增案例：** $AddedCount 個
- **已自動生成 Google SEO 獨立頁：** $($UseCases.Count) 頁（含 sitemap.xml 及 rss.xml）
- **分類分佈：**
$CatSummary

---

## Milo 今日建議（照住做最快變現）
1. **申請首 3 個高分潤室內設計 AI 聯盟連結**：Coohom（20–30%）、Spacely AI（25% 持續分潤）、ReimagineHome（20%），攞到專屬連結後貼入 ``milo/config.json``。
2. **用 Pinterest 冷啟動零成本流量**：打開 ``output/social/$Today.md``，今個星期貼 3 張設計工作流 Pin 圖，連結指返嚟你個網站對應案例頁。
3. **開通免費電子報收單**：去 Buttondown（免費 100 訂閱）或 Beehiiv（免費 2,500 訂閱）開帳號，將訂閱連結貼入 ``milo/config.json``。

## 反向提示問題（Milo 想問你嘅 3 條問題）
1. 你自己近排接嘅室內設計項目入面，邊一個工序最浪費時間又最想自動化？（話我知，下一篇直接寫成爆款工作流！）
2. 等網站有咗第一批訪客之後，你想唔想加多個免費「室內設計收費／地毯尺寸計算機」嚟搶更多 Google 搜尋流量？
3. 你有冇合作開嘅建材／家品品牌，或者想我每週自動幫你整理 5 個可以寫信去問贊助嘅室內設計 AI 軟件公司名單？
"@
Write-Utf8NoBom (Join-Path $OutputDir "briefs\$Today.md") $BriefMd
Write-Host "      -> Saved output/briefs/$Today.md." -ForegroundColor Green
Write-Host "`nDone! Everything is synced and ready.`n" -ForegroundColor Cyan
