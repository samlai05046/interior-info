/**
 * Milo — Self-Running AI Business Agent for RenderBrief
 * Zero external dependencies (Node.js 20+ built-in fetch/fs).
 * Runs automatically via GitHub Actions on a FREE tier, powered by Gemini API.
 *
 * Commands:
 *   node milo/milo.mjs daily       (hunt -> build-seo -> brief)
 *   node milo/milo.mjs weekly      (newsletter -> distribute -> build-seo)
 *   node milo/milo.mjs hunt        (scrape Reddit/RSS + Gemini curation)
 *   node milo/milo.mjs build-seo   (clean data + static SEO pages + sitemap + rss + bundle)
 *   node milo/milo.mjs newsletter  (compile RenderBrief Weekly issue + optional Buttondown push)
 *   node milo/milo.mjs distribute  (generate Pinterest/Reddit/X cold-start posts)
 *   node milo/milo.mjs brief       (morning CEO report + reverse-prompting questions)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE_DIR = path.join(ROOT, "site");
const DATA_DIR = path.join(SITE_DIR, "data");
const CASES_DIR = path.join(SITE_DIR, "cases");
const OUTPUT_DIR = path.join(ROOT, "output");

const IDENTITY = fs.readFileSync(path.join(__dirname, "IDENTITY.md"), "utf8");
const CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const BUTTONDOWN_API_KEY = process.env.BUTTONDOWN_API_KEY || "";
const TODAY = new Date().toISOString().slice(0, 10);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function callGemini(prompt, expectJson = false) {
  if (!GEMINI_API_KEY) {
    console.log("[Milo] No GEMINI_API_KEY found — skipping live AI generation.");
    return null;
  }
  const primaryModel = CONFIG.agent.geminiModel || "gemini-3.5-flash-lite";
  const modelsToTry = Array.from(new Set([primaryModel, "gemini-3.5-flash-lite", "gemini-2.5-flash-lite"]));
  const body = {
    system_instruction: {
      parts: [{ text: `You are Milo, an autonomous AI business operator.\n\n${IDENTITY}` }]
    },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: expectJson ? 0.4 : 0.7,
      ...(expectJson ? { responseMimeType: "application/json" } : {})
    }
  };

  let lastErr = null;
  for (const model of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      GEMINI_API_KEY
    )}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (expectJson) {
        const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        return JSON.parse(cleaned);
      }
      return text.trim();
    }

    const errText = await res.text();
    lastErr = new Error(`Gemini API (${model}) ${res.status}: ${errText.slice(0, 300)}`);
    if (res.status !== 404) break;
    console.warn(`[Milo] Model ${model} unavailable (404), trying next fallback...`);
  }

  throw lastErr || new Error("Gemini API request failed");
}

const FALLBACK_STUDIO_TOPICS = [
  "AI acoustic panel & ceiling baffle layout visualization for open-plan offices",
  "Generating cohesive stone, wood & fabric material boards for client sign-off",
  "AI-assisted lighting fixture specification & lumens planning for residential kitchens",
  "Fast hospitality lobby & boutique hotel concept iterations from CAD elevations",
  "Automating renovation site-visit punch lists & contractor follow-up emails with AI",
  "Creating photorealistic bathroom vanity & tile pattern variations before ordering slabs",
  "Using AI to translate residential design concepts into Instagram & Pinterest visual carousels",
  "Rapid biophilic interior & indoor planter placement studies for commercial spaces"
];

async function fetchRedditCandidates() {
  const candidates = [];
  for (const src of CONFIG.agent.redditSources || []) {
    try {
      const url = `https://www.reddit.com/r/${src.subreddit}/search.json?q=${encodeURIComponent(
        src.query
      )}&restrict_sr=1&sort=top&t=week&limit=6`;
      const res = await fetch(url, {
        headers: { "User-Agent": "RenderBrief-Milo/1.0 (Interior Design Curation Bot)" }
      });
      if (!res.ok) continue;
      const json = await res.json();
      const posts = (json?.data?.children || []).map((c) => ({
        source: `r/${src.subreddit}`,
        title: c.data.title,
        text: (c.data.selftext || "").slice(0, 600),
        score: c.data.score || 0,
        url: `https://www.reddit.com${c.data.permalink}`
      }));
      candidates.push(...posts);
    } catch (err) {
      console.warn(`[Milo] Reddit fetch skipped for r/${src.subreddit}: ${err.message}`);
    }
  }
  if (candidates.length) {
    return candidates.sort((a, b) => b.score - a.score).slice(0, 15);
  }
  // Fallback: pick fresh studio topics so Milo always curates valuable workflows even if Reddit blocks datacenter IPs
  const daySeed = new Date().getDate() % FALLBACK_STUDIO_TOPICS.length;
  return [
    {
      source: "Studio Workflow Research",
      title: FALLBACK_STUDIO_TOPICS[daySeed],
      text: "Practicing interior designers need repeatable, billable-hour-saving AI workflows for this exact studio task."
    },
    {
      source: "Studio Workflow Research",
      title: FALLBACK_STUDIO_TOPICS[(daySeed + 3) % FALLBACK_STUDIO_TOPICS.length],
      text: "High-value workflow with concrete tools, steps, and a copyable production prompt."
    }
  ];
}

async function jobHunt() {
  console.log("[Milo] Job 1: Hunting new Interior Design AI workflows...");
  const useCasesPath = path.join(DATA_DIR, "use-cases.json");
  const existing = readJson(useCasesPath, []);
  const existingTitles = existing.map((u) => u.title).join("\n- ");

  if (!GEMINI_API_KEY) {
    console.log("[Milo] Skipping live hunt (set GEMINI_API_KEY to enable automated daily hunting).");
    return { added: 0 };
  }

  const candidates = await fetchRedditCandidates();
  const maxNew = CONFIG.agent.maxNewCasesPerRun || 2;

  const prompt = `
Review these recent community discussions from Reddit (or if sparse, draw from real, current interior design studio AI workflows in 2026):
${JSON.stringify(candidates, null, 2)}

Existing workflows already on RenderBrief (DO NOT duplicate these topics):
- ${existingTitles}

Task: Curate up to ${maxNew} NEW, practical, studio-grade Interior Design AI workflows that save real billable hours.
Return ONLY a JSON array of objects with this exact schema:
[
  {
    "title": "Clear, specific English title (max 80 chars)",
    "titleZh": "Natural Hong Kong/Taiwan Traditional Chinese title",
    "category": "One of: 3D Rendering & Visualization | Concept & Moodboards | FF&E & Material Sourcing | Floor Plans & Space Planning | Client Proposals & Marketing | Virtual Staging & Renovation",
    "difficulty": "Beginner | Intermediate | Pro",
    "timeSavedHours": 3,
    "timeSavedLabel": "Saves 3 hrs / project",
    "tools": ["Tool1", "Tool2"],
    "styles": ["Tag1", "Tag2"],
    "source": "Curated from r/... or Community Workflow",
    "summary": "2-3 crisp sentences written like a working interior designer.",
    "summaryZh": "2-3 natural Traditional Chinese sentences.",
    "steps": ["Step 1...", "Step 2...", "Step 3...", "Step 4..."],
    "prompt": "A concrete, copyable production prompt interior designers can immediately paste and use.",
    "designerNote": "1 insider field tip from a practicing interior designer.",
    "designerNoteZh": "1 Traditional Chinese insider tip."
  }
]
`;

  let rawCurated = null;
  try {
    rawCurated = await callGemini(prompt, true);
  } catch (err) {
    console.warn(`[Milo] Live hunt skipped due to AI error (site will still deploy): ${err.message}`);
    return { added: 0 };
  }

  let curated = [];
  if (Array.isArray(rawCurated)) {
    curated = rawCurated;
  } else if (rawCurated && typeof rawCurated === "object") {
    const firstArray = Object.values(rawCurated).find((v) => Array.isArray(v));
    if (firstArray) curated = firstArray;
    else if (rawCurated.title) curated = [rawCurated];
  }

  if (!curated.length) {
    console.log("[Milo] No new cases parsed from Gemini response.");
    return { added: 0 };
  }

  const existingSlugs = new Set(existing.map((u) => u.slug));
  let added = 0;

  for (const item of curated.slice(0, maxNew)) {
    const slug = slugify(item.title);
    if (!slug || existingSlugs.has(slug)) continue;
    existingSlugs.add(slug);
    const idNum = existing.length + 1;
    existing.unshift({
      id: `uc-${String(idNum).padStart(3, "0")}`,
      slug,
      ...item,
      dateAdded: TODAY,
      upvotes: Math.floor(25 + Math.random() * 40)
    });
    added++;
  }

  if (added > 0) {
    writeJson(useCasesPath, existing);
    console.log(`[Milo] Added ${added} new curated interior design workflow(s)!`);
  }
  return { added };
}

function buildStaticCasePage(item) {
  const siteUrl = CONFIG.brand.siteUrl.replace(/\/$/, "");
  const canonical = `${siteUrl}/cases/${item.slug}.html`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: item.title,
    description: item.summary,
    datePublished: item.dateAdded,
    step: (item.steps || []).map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      text: s
    }))
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(item.title)} — RenderBrief</title>
  <meta name="description" content="${escapeHtml(item.summary)}" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <meta property="og:title" content="${escapeHtml(item.title)}" />
  <meta property="og:description" content="${escapeHtml(item.summary)}" />
  <meta property="og:type" content="article" />
  <link rel="stylesheet" href="../assets/styles.css" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a href="../index.html" class="brand">
        <span class="brand-mark">R</span>
        <span class="brand-name">RenderBrief</span>
      </a>
      <a href="../index.html#directory" class="btn btn-outline btn-sm">← Back to All Workflows</a>
    </div>
  </header>
  <main class="container" style="padding:40px 0 64px;max-width:820px;">
    <article class="hero-card" style="display:block;padding:36px;">
      <div class="card-meta-top">
        <span class="cat-tag">${escapeHtml(item.category)}</span>
        <span class="time-badge">${escapeHtml(item.timeSavedLabel || "")} · ${escapeHtml(item.difficulty)}</span>
      </div>
      <h1 style="font-size:38px;margin-top:14px;">${escapeHtml(item.title)}</h1>
      <p style="font-size:16px;color:var(--ink-muted);">${escapeHtml(item.summary)}</p>
      <div class="tool-chips" style="margin:18px 0;">
        ${(item.tools || []).map((tool) => `<span class="tool-chip">${escapeHtml(tool)}</span>`).join("")}
      </div>
      <h2>Step-by-Step Studio Workflow</h2>
      <ol class="steps-list">
        ${(item.steps || []).map((step) => `<li>${escapeHtml(step)}</li>`).join("")}
      </ol>
      <h2>Copyable Production Prompt</h2>
      <div class="prompt-box">${escapeHtml(item.prompt)}</div>
      ${
        item.designerNote
          ? `<div class="designer-note-box"><strong>Interior Designer's Field Note:</strong> ${escapeHtml(item.designerNote)}</div>`
          : ""
      }
      <div style="margin-top:28px;display:flex;gap:12px;flex-wrap:wrap;">
        <a href="../index.html#case=${encodeURIComponent(item.slug)}" class="btn btn-primary">Open Interactive View</a>
        <a href="../index.html#newsletter" class="btn btn-accent">Get 5 New Workflows Every Monday</a>
      </div>
    </article>
  </main>
</body>
</html>`;
}

function jobBuildSeo() {
  console.log("[Milo] Job 2: Cleaning catalog, syncing config, and rebuilding SEO pages...");
  const useCasesPath = path.join(DATA_DIR, "use-cases.json");
  const toolsPath = path.join(DATA_DIR, "tools.json");
  const newsletterPath = path.join(DATA_DIR, "latest-newsletter.json");

  let useCases = readJson(useCasesPath, []);
  const tools = readJson(toolsPath, []);
  const newsletter = readJson(newsletterPath, null);

  // Deduplicate by slug & normalize
  const seen = new Set();
  useCases = useCases.filter((item) => {
    item.slug = item.slug || slugify(item.title);
    if (!item.slug || seen.has(item.slug)) return false;
    seen.add(item.slug);
    return true;
  });
  writeJson(useCasesPath, useCases);

  // Sync public-safe site-config.json (never expose API keys)
  const publicConfig = {
    brand: CONFIG.brand,
    monetization: CONFIG.monetization
  };
  writeJson(path.join(DATA_DIR, "site-config.json"), publicConfig);

  // Write offline-safe bundle.js so file:// double-click works seamlessly too
  const bundleContent = `window.__ATELIER_BUNDLE__ = ${JSON.stringify(
    { useCases, tools, newsletter, config: publicConfig },
    null,
    2
  )};\n`;
  fs.writeFileSync(path.join(DATA_DIR, "bundle.js"), bundleContent, "utf8");

  // Generate individual SEO HTML pages
  ensureDir(CASES_DIR);
  for (const item of useCases) {
    fs.writeFileSync(path.join(CASES_DIR, `${item.slug}.html`), buildStaticCasePage(item), "utf8");
  }

  // Generate sitemap.xml
  const baseUrl = CONFIG.brand.siteUrl.replace(/\/$/, "");
  const urls = [
    `  <url><loc>${escapeXml(baseUrl)}/</loc><lastmod>${TODAY}</lastmod><priority>1.0</priority></url>`,
    ...useCases.map(
      (u) =>
        `  <url><loc>${escapeXml(baseUrl)}/cases/${escapeXml(u.slug)}.html</loc><lastmod>${escapeXml(
          u.dateAdded || TODAY
        )}</lastmod><priority>0.8</priority></url>`
    )
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
    "\n"
  )}\n</urlset>\n`;
  fs.writeFileSync(path.join(SITE_DIR, "sitemap.xml"), sitemap, "utf8");

  // Generate rss.xml
  const rssItems = useCases.slice(0, 20).map(
    (u) => `    <item>
      <title>${escapeXml(u.title)}</title>
      <link>${escapeXml(baseUrl)}/cases/${escapeXml(u.slug)}.html</link>
      <guid>${escapeXml(baseUrl)}/cases/${escapeXml(u.slug)}.html</guid>
      <pubDate>${new Date(u.dateAdded || TODAY).toUTCString()}</pubDate>
      <description>${escapeXml(u.summary)}</description>
    </item>`
  );
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(CONFIG.brand.name)} — ${escapeXml(CONFIG.brand.tagline)}</title>
    <link>${escapeXml(baseUrl)}/</link>
    <description>Daily AI workflows and tools curated by a working interior designer.</description>
${rssItems.join("\n")}
  </channel>
</rss>\n`;
  fs.writeFileSync(path.join(SITE_DIR, "rss.xml"), rss, "utf8");

  console.log(`[Milo] Built ${useCases.length} static SEO pages, sitemap.xml, rss.xml, and bundle.js.`);
}

async function jobNewsletter() {
  console.log("[Milo] Job 3: Compiling weekly newsletter (RenderBrief Weekly)...");
  const useCases = readJson(path.join(DATA_DIR, "use-cases.json"), []);
  const prev = readJson(path.join(DATA_DIR, "latest-newsletter.json"), { issueNumber: 0 });
  const top5 = useCases.slice(0, 5);
  const nextIssue = (prev.issueNumber || 0) + 1;

  let subject = `RenderBrief Weekly #${String(nextIssue).padStart(2, "0")}: ${top5[0]?.title || "Weekly Interior Design AI Workflows"}`;
  let intro =
    "Five studio-tested AI workflows for interior designers curated this week — zero hype, copyable prompts inside.";
  let takeaway =
    "Focus AI on eliminating repetitive schematic & presentation friction so you spend more billable hours on spatial design and client trust.";

  if (GEMINI_API_KEY) {
    try {
      const aiIssue = await callGemini(
        `Write Issue #${nextIssue} of "RenderBrief Weekly" newsletter for interior designers based on these 5 workflows:\n${JSON.stringify(
          top5.map((u) => ({ title: u.title, summary: u.summary, timeSaved: u.timeSavedLabel })),
          null,
          2
        )}\nReturn JSON: { "subject": "...", "intro": "2 concise sentences", "designerTakeaway": "2 sharp insider sentences" }`,
        true
      );
      if (aiIssue?.subject) subject = aiIssue.subject;
      if (aiIssue?.intro) intro = aiIssue.intro;
      if (aiIssue?.designerTakeaway) takeaway = aiIssue.designerTakeaway;
    } catch (err) {
      console.warn("[Milo] Falling back to template newsletter:", err.message);
    }
  }

  const issueJson = {
    issueNumber: nextIssue,
    date: TODAY,
    subject,
    intro,
    featuredSlug: top5[0]?.slug || "",
    highlights: top5.map((u) => u.title),
    designerTakeaway: takeaway,
    sponsor: {
      name: CONFIG.monetization.sponsor.name,
      blurb: CONFIG.monetization.sponsor.headline,
      cta: CONFIG.monetization.sponsor.ctaText
    }
  };
  writeJson(path.join(DATA_DIR, "latest-newsletter.json"), issueJson);

  const md = `# ${subject}\n*Date: ${TODAY}*\n\n${intro}\n\n---\n\n## This Week's Top 5 Interior Design AI Workflows\n\n${top5
    .map(
      (u, idx) =>
        `### ${idx + 1}. ${u.title} (${u.timeSavedLabel})\n${u.summary}\n- **Tools:** ${(u.tools || []).join(", ")}\n- **Designer's Note:** ${
          u.designerNote || ""
        }\n- **Full Prompt & Steps:** ${CONFIG.brand.siteUrl.replace(/\/$/, "")}/cases/${u.slug}.html\n`
    )
    .join("\n")}\n---\n\n### Designer's Takeaway\n${takeaway}\n\n### Featured Partner\n**${
    CONFIG.monetization.sponsor.name
  }** — ${CONFIG.monetization.sponsor.headline}\n`;

  const nlDir = path.join(OUTPUT_DIR, "newsletters");
  ensureDir(nlDir);
  fs.writeFileSync(path.join(nlDir, `${TODAY}-issue-${nextIssue}.md`), md, "utf8");

  // Optional auto-draft to Buttondown free tier
  if (BUTTONDOWN_API_KEY) {
    try {
      await fetch("https://api.buttondown.email/v1/emails", {
        method: "POST",
        headers: {
          Authorization: `Token ${BUTTONDOWN_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ subject, body: md, status: "draft" })
      });
      console.log("[Milo] Pushed newsletter draft directly to Buttondown!");
    } catch (err) {
      console.warn("[Milo] Buttondown push skipped:", err.message);
    }
  }
  console.log(`[Milo] Saved newsletter draft: output/newsletters/${TODAY}-issue-${nextIssue}.md`);
}

async function jobDistribute() {
  console.log("[Milo] Job 4: Creating cold-start distribution pack (Pinterest, Reddit, X/Threads)...");
  const useCases = readJson(path.join(DATA_DIR, "use-cases.json"), []);
  const featured = useCases.slice(0, 3);
  const baseUrl = CONFIG.brand.siteUrl.replace(/\/$/, "");

  let content = `# Cold-Start Traffic & Social Pack (${TODAY})\n\n> Copy & paste 1–2 of these per week (~10 minutes) to drive free traffic from zero followers.\n\n`;

  if (GEMINI_API_KEY) {
    try {
      const aiSocial = await callGemini(
        `Create a practical, non-spammy cold-start traffic pack for these 3 interior design AI workflows:\n${JSON.stringify(
          featured.map((u) => ({ title: u.title, summary: u.summary, url: `${baseUrl}/cases/${u.slug}.html` })),
          null,
          2
        )}\nInclude:\n1. 3 Pinterest Pin titles + SEO descriptions (high-search keywords for interior designers & homeowners)\n2. 1 genuinely helpful, non-promotional Reddit post draft for r/interiordesigners sharing the workflow\n3. 2 short X / Threads hooks\nFormat cleanly in Markdown.`
      );
      if (aiSocial) content += aiSocial + "\n";
    } catch (err) {
      console.warn("[Milo] Social AI generation skipped:", err.message);
    }
  } else {
    content += featured
      .map(
        (u, i) => `## Pinterest Pin #${i + 1}: ${u.title}\n- **Pin Title:** ${u.title} (Interior Design AI Workflow)\n- **Description:** ${u.summary} Free copyable prompt & step-by-step guide for interior designers. #InteriorDesignAI #InteriorDesigner #ArchViz\n- **Destination Link:** ${baseUrl}/cases/${u.slug}.html\n`
      )
      .join("\n");
  }

  const socialDir = path.join(OUTPUT_DIR, "social");
  ensureDir(socialDir);
  fs.writeFileSync(path.join(socialDir, `${TODAY}.md`), content, "utf8");
  console.log(`[Milo] Saved distribution pack: output/social/${TODAY}.md`);
}

async function jobBrief(huntResult = { added: 0 }) {
  console.log("[Milo] Job 5: Generating Morning CEO Brief & Reverse-Prompting Questions...");
  const useCases = readJson(path.join(DATA_DIR, "use-cases.json"), []);
  const byCategory = {};
  for (const u of useCases) {
    byCategory[u.category] = (byCategory[u.category] || 0) + 1;
  }

  let aiAdvice = `### Strategic Suggestions (Auto-Analysis)\n1. **Fill Content Gaps:** Your smallest category right now has the highest opportunity for low-competition Google SEO traffic.\n2. **Activate Pinterest Cold Start:** Pin 3 workflow diagrams this week linking directly to your top \`/cases/*.html\` pages.\n3. **Apply to 3 High-Commission Affiliate Programs:** Sign up for Coohom, Spacely AI, and ReimagineHome partner links and paste them into \`milo/config.json\`.\n\n### Reverse-Prompting Questions for You (Founder)\n1. Which part of your own interior design projects took the most annoying unpaid time this week? (Let's turn it into our next featured workflow!)\n2. Should I add a free interactive mini-calculator (e.g. Interior Design Fee or Rug Size Calculator) as a traffic magnet next?\n3. Would you like me to translate new weekly digests into Traditional Chinese too for Hong Kong & Taiwan design studios?`;

  if (GEMINI_API_KEY) {
    try {
      const text = await callGemini(
        `You are Milo reporting to the founder of RenderBrief (a practicing interior designer running this micro-business in ~25 min/week).\nCurrent catalog stats:\n- Total workflows: ${
          useCases.length
        }\n- New added today: ${huntResult.added}\n- Category breakdown: ${JSON.stringify(
          byCategory
        )}\n\nWrite a crisp Morning CEO Brief in Traditional Chinese (Hong Kong/Taiwan friendly) with:\n1. 3 concrete optimization/growth actions Milo recommends next (SEO, A/B test, monetization)\n2. 3 Reverse-Prompting Questions (反向提示問題) to ask the founder so Milo gets smarter and unlocks more revenue.`
      );
      if (text) aiAdvice = text;
    } catch (err) {
      console.warn("[Milo] Brief AI generation skipped:", err.message);
    }
  }

  const report = `# Milo Morning CEO Brief — ${TODAY}\n\n- **Total Published Workflows:** ${useCases.length}\n- **New Workflows Added Today:** ${
    huntResult.added
  }\n- **Category Distribution:**\n${Object.entries(byCategory)
    .map(([k, v]) => `  - ${k}: ${v}`)
    .join("\n")}\n\n---\n\n${aiAdvice}\n`;

  const briefDir = path.join(OUTPUT_DIR, "briefs");
  ensureDir(briefDir);
  fs.writeFileSync(path.join(briefDir, `${TODAY}.md`), report, "utf8");
  console.log(`[Milo] Saved Morning CEO Brief: output/briefs/${TODAY}.md`);
}

async function main() {
  const mode = process.argv[2] || "daily";
  console.log(`\n=== Milo Agent Starting (${mode}) — ${TODAY} ===`);
  if (mode === "hunt") {
    await jobHunt();
    jobBuildSeo();
  } else if (mode === "build-seo") {
    jobBuildSeo();
  } else if (mode === "newsletter") {
    await jobNewsletter();
    jobBuildSeo();
  } else if (mode === "distribute") {
    await jobDistribute();
  } else if (mode === "brief") {
    await jobBrief();
  } else if (mode === "weekly") {
    await jobNewsletter();
    await jobDistribute();
    jobBuildSeo();
  } else {
    const huntRes = await jobHunt();
    jobBuildSeo();
    await jobBrief(huntRes);
  }
  console.log("=== Milo Agent Finished ===\n");
}

main().catch((err) => {
  console.error("[Milo] Error:", err);
  process.exit(1);
});
