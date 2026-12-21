const I18N = {
  en: {
    badge: "Designer-Curated",
    navDirectory: "Workflows",
    navTools: "AI Tools",
    navNewsletter: "Weekly Digest",
    navSponsor: "Sponsor",
    heroEyebrow: "Updated daily by Milo AI · Curated by a working Interior Designer",
    heroTitle: "Real AI Workflows for Interior Designers.",
    heroSub: "No hype, no gimmicks. Discover studio-tested AI workflows for SketchUp-to-render, FF&E sourcing, client proposals, and virtual staging — with copyable prompts.",
    emailPlaceholder: "Enter your studio email for RenderBrief Weekly...",
    subscribeBtn: "Join Free Weekly Digest",
    formHint: "Every Monday morning · Top 5 interior design AI workflows · Unsubscribe anytime.",
    statWorkflows: "Curated Workflows",
    statHours: "Avg. Hours Saved",
    statTools: "Vetted AI Tools",
    statCadence: "Autopilot Updates",
    miloStatus: "<strong>Milo AI Autopilot:</strong> Scans Reddit, archviz & design feeds daily, extracts repeatable workflows, builds SEO pages, and drafts Monday's newsletter.",
    searchPlaceholder: "Search workflows, tools, styles (e.g. SketchUp, Japandi, kitchen, FF&E)...",
    allCategories: "All Workflows",
    sortNewest: "Newest First",
    sortPopular: "Most Upvoted",
    sortTime: "Most Time Saved",
    toolsHeading: "Vetted AI Tool Stack for Interior Studios",
    toolsSub: "Tools actually used in residential & hospitality design pipelines — transparent pricing and best-fit use cases.",
    newsletterHeading: "Inside RenderBrief Weekly Newsletter",
    newsletterSub: "See what subscribers get every Monday morning (auto-compiled by Milo, approved in 5 minutes).",
    copyPrompt: "Copy Prompt",
    copied: "Copied!",
    tryTool: "Explore Tool ↗",
    sponsorModalTitle: "Sponsor RenderBrief & RenderBrief Weekly",
    sponsorModalBody: "Put your interior design software, rendering engine, or material platform directly in front of practicing interior designers, architects, and home stagers.",
    workflowSteps: "Step-by-Step Studio Workflow",
    promptTitle: "Copyable Production Prompt",
    designerTipTitle: "Interior Designer's Field Note"
  },
  zh: {
    badge: "室內設計師嚴選",
    navDirectory: "實戰案例庫",
    navTools: "AI 工具清單",
    navNewsletter: "每週電子報",
    navSponsor: "贊助合作",
    heroEyebrow: "由 Milo AI 每日自動更新 · 業內室內設計師把關",
    heroTitle: "室內設計師專用嘅 AI 實戰工作流庫。",
    heroSub: "拒絕浮誇炒作。收錄真正幫工作室慳時間嘅 AI 流程：白模轉寫實渲染、軟裝 FF&E 清單、業主提案報價、毛胚虛擬佈置，附可直接複製嘅 Prompt。",
    emailPlaceholder: "輸入你嘅電郵，免費訂閱《RenderBrief Weekly》...",
    subscribeBtn: "免費訂閱每週精選",
    formHint: "逢星期一朝早發送 · 每週 5 個高價值室內設計 AI 用法 · 隨時取消。",
    statWorkflows: "已收錄實戰案例",
    statHours: "平均每個案省時",
    statTools: "精選設計 AI 工具",
    statCadence: "自動更新頻率",
    miloStatus: "<strong>Milo AI 自動運作中：</strong>每日自動巡查 Reddit 與設計資訊源，整理可重現工作流、生成 SEO 頁面，並草擬每週電子報。",
    searchPlaceholder: "搜尋工作流、工具或風格（例如：SketchUp、廚房、FF&E、報價）...",
    allCategories: "全部工作流",
    sortNewest: "最新上架",
    sortPopular: "最多讚好",
    sortTime: "最慳時間",
    toolsHeading: "室內設計工作室精選 AI 工具棧",
    toolsSub: "真正落到地、幫到畫圖同提案嘅設計 AI 工具——清晰列明定位與收費。",
    newsletterHeading: "《RenderBrief Weekly》每週電子報預覽",
    newsletterSub: "每逢星期一朝早由 Milo 自動彙整當週最實用 5 個案例，花 5 分鐘審閱即可發送。",
    copyPrompt: "複製 Prompt",
    copied: "已複製！",
    tryTool: "前往工具 ↗",
    sponsorModalTitle: "贊助 RenderBrief 網站與電子報",
    sponsorModalBody: "將你嘅室內設計軟件、渲染工具或建材品牌，直接曝光喺活躍嘅全球室內設計師同建築師面前。",
    workflowSteps: "實戰操作步驟",
    promptTitle: "可直接複製嘅 Prompt 指令",
    designerTipTitle: "業內設計師實戰貼士"
  }
};

const state = {
  lang: localStorage.getItem("atelier_lang") || "en",
  category: "ALL",
  search: "",
  sort: "newest",
  useCases: [],
  tools: [],
  newsletter: null,
  config: null,
  upvoted: new Set(JSON.parse(localStorage.getItem("atelier_upvotes") || "[]"))
};

async function loadJsonWithFallback(url, fallbackKey) {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    if (window.__ATELIER_BUNDLE__ && window.__ATELIER_BUNDLE__[fallbackKey]) {
      return window.__ATELIER_BUNDLE__[fallbackKey];
    }
    console.error("Failed loading", url, err);
    return null;
  }
}

function t(key) {
  return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
}

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (el.hasAttribute("data-i18n-html")) {
      el.innerHTML = t(key);
    } else {
      el.textContent = t(key);
    }
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.getAttribute("data-i18n-placeholder"));
  });
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === state.lang);
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getAffiliateUrl(toolName) {
  const map = (state.config && state.config.monetization && state.config.monetization.affiliateLinks) || {};
  return map[toolName] || `https://www.google.com/search?q=${encodeURIComponent(toolName + " interior design AI")}`;
}

function renderStats() {
  const count = state.useCases.length;
  const avgHours = count
    ? (state.useCases.reduce((sum, item) => sum + (Number(item.timeSavedHours) || 3), 0) / count).toFixed(1)
    : "0";
  document.getElementById("stat-workflows").textContent = count;
  document.getElementById("stat-hours").textContent = `${avgHours}h`;
  document.getElementById("stat-tools").textContent = state.tools.length;
  document.getElementById("stat-cadence").textContent = state.lang === "zh" ? "每日" : "Daily";
}

function renderSponsor() {
  const sponsor = state.config && state.config.monetization && state.config.monetization.sponsor;
  const strip = document.getElementById("sponsor-strip");
  if (!sponsor || !sponsor.enabled) {
    strip.style.display = "none";
    return;
  }
  document.getElementById("sponsor-badge").textContent = sponsor.badge;
  document.getElementById("sponsor-name").textContent = sponsor.name;
  document.getElementById("sponsor-headline").textContent = sponsor.headline;
  const cta = document.getElementById("sponsor-cta");
  cta.textContent = sponsor.ctaText;
  cta.onclick = (e) => {
    if (sponsor.ctaUrl === "#sponsor-modal") {
      e.preventDefault();
      openSponsorModal();
    }
  };
}

function renderCategories() {
  const categories = ["ALL", ...Array.from(new Set(state.useCases.map((u) => u.category)))];
  const wrap = document.getElementById("category-pills");
  wrap.innerHTML = categories
    .map(
      (cat) => `
      <button type="button" class="pill ${state.category === cat ? "active" : ""}" data-cat="${escapeHtml(cat)}">
        ${cat === "ALL" ? escapeHtml(t("allCategories")) : escapeHtml(cat)}
      </button>
    `
    )
    .join("");
  wrap.querySelectorAll(".pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.category = btn.dataset.cat;
      renderCategories();
      renderCases();
    });
  });
}

function getFilteredCases() {
  const q = state.search.trim().toLowerCase();
  let items = state.useCases.filter((item) => {
    if (state.category !== "ALL" && item.category !== state.category) return false;
    if (!q) return true;
    const haystack = [
      item.title,
      item.titleZh,
      item.summary,
      item.summaryZh,
      item.category,
      ...(item.tools || []),
      ...(item.styles || [])
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  if (state.sort === "popular") {
    items.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
  } else if (state.sort === "time") {
    items.sort((a, b) => (b.timeSavedHours || 0) - (a.timeSavedHours || 0));
  } else {
    items.sort((a, b) => String(b.dateAdded || "").localeCompare(String(a.dateAdded || "")));
  }
  return items;
}

function renderCases() {
  const items = getFilteredCases();
  const grid = document.getElementById("cases-grid");
  document.getElementById("results-count").textContent =
    state.lang === "zh"
      ? `顯示 ${items.length} / ${state.useCases.length} 個室內設計 AI 工作流`
      : `Showing ${items.length} of ${state.useCases.length} curated interior design workflows`;

  if (!items.length) {
    grid.innerHTML = `<div class="empty-state">${
      state.lang === "zh" ? "搵唔到符合條件嘅工作流，試下換個關鍵字。" : "No workflows match your filter. Try a different keyword."
    }</div>`;
    return;
  }

  grid.innerHTML = items
    .map((item) => {
      const title = state.lang === "zh" && item.titleZh ? item.titleZh : item.title;
      const summary = state.lang === "zh" && item.summaryZh ? item.summaryZh : item.summary;
      const voted = state.upvoted.has(item.id);
      const count = (item.upvotes || 0) + (voted ? 1 : 0);
      return `
        <article class="case-card" data-slug="${escapeHtml(item.slug)}">
          <div class="card-meta-top">
            <span class="cat-tag">${escapeHtml(item.category)}</span>
            <span class="time-badge">${escapeHtml(item.timeSavedLabel || `Saves ${item.timeSavedHours}h`)}</span>
          </div>
          <h3 class="case-title">${escapeHtml(title)}</h3>
          <p class="case-summary">${escapeHtml(summary)}</p>
          <div class="tool-chips">
            ${(item.tools || []).map((tool) => `<span class="tool-chip">${escapeHtml(tool)}</span>`).join("")}
          </div>
          <div class="card-footer">
            <span>${escapeHtml(item.difficulty)} · ${escapeHtml(item.dateAdded)}</span>
            <button type="button" class="upvote-btn ${voted ? "voted" : ""}" data-upvote="${escapeHtml(item.id)}" aria-label="Upvote">
              ▲ ${count}
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll(".case-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest(".upvote-btn")) return;
      openCaseModal(card.dataset.slug);
    });
  });

  grid.querySelectorAll(".upvote-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.upvote;
      if (state.upvoted.has(id)) state.upvoted.delete(id);
      else state.upvoted.add(id);
      localStorage.setItem("atelier_upvotes", JSON.stringify(Array.from(state.upvoted)));
      renderCases();
    });
  });
}

function renderTools() {
  const grid = document.getElementById("tools-grid");
  grid.innerHTML = state.tools
    .map(
      (tool) => `
      <div class="tool-card">
        <div class="tool-card-head">
          <h3>${escapeHtml(tool.name)}</h3>
          <span class="tool-price">${escapeHtml(tool.pricing)}</span>
        </div>
        <span class="cat-tag" style="align-self:flex-start">${escapeHtml(tool.category)}</span>
        <p class="tool-best">${escapeHtml(tool.bestFor)}</p>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
          <span style="font-size:12px;color:var(--ink-subtle);">★ ${escapeHtml(tool.rating)} / 5.0</span>
          <a href="${escapeHtml(tool.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">${escapeHtml(t("tryTool"))}</a>
        </div>
      </div>
    `
    )
    .join("");
}

function renderNewsletter() {
  const issue = state.newsletter;
  if (!issue) return;
  document.getElementById("issue-badge").textContent = `Issue #${String(issue.issueNumber).padStart(2, "0")} · ${issue.date}`;
  document.getElementById("issue-subject").textContent = issue.subject;
  document.getElementById("issue-intro").textContent = issue.intro;
  document.getElementById("issue-highlights").innerHTML = (issue.highlights || [])
    .map((h) => `<li>${escapeHtml(h)}</li>`)
    .join("");
  document.getElementById("issue-takeaway").textContent = issue.designerTakeaway;
}

function openCaseModal(slug) {
  const item = state.useCases.find((u) => u.slug === slug);
  if (!item) return;
  const title = state.lang === "zh" && item.titleZh ? item.titleZh : item.title;
  const summary = state.lang === "zh" && item.summaryZh ? item.summaryZh : item.summary;
  const note = state.lang === "zh" && item.designerNoteZh ? item.designerNoteZh : item.designerNote;

  const body = document.getElementById("modal-body");
  body.innerHTML = `
    <div class="card-meta-top">
      <span class="cat-tag">${escapeHtml(item.category)}</span>
      <span class="time-badge">${escapeHtml(item.timeSavedLabel)} · ${escapeHtml(item.difficulty)}</span>
    </div>
    <h2 class="modal-title">${escapeHtml(title)}</h2>
    <p style="color:var(--ink-muted);margin:0 0 16px;">${escapeHtml(summary)}</p>
    <div class="tool-chips" style="margin-bottom:18px;">
      ${(item.tools || [])
        .map(
          (tool) =>
            `<a class="btn btn-outline btn-sm" href="${escapeHtml(getAffiliateUrl(tool))}" target="_blank" rel="noopener noreferrer">${escapeHtml(tool)} ↗</a>`
        )
        .join("")}
    </div>
    <h3 style="margin:18px 0 8px;font-size:16px;">${escapeHtml(t("workflowSteps"))}</h3>
    <ol class="steps-list">
      ${(item.steps || []).map((step) => `<li>${escapeHtml(step)}</li>`).join("")}
    </ol>
    <div class="prompt-header">
      <h3 style="margin:0;font-size:16px;">${escapeHtml(t("promptTitle"))}</h3>
      <button type="button" class="btn btn-primary btn-sm" id="copy-prompt-btn">${escapeHtml(t("copyPrompt"))}</button>
    </div>
    <div class="prompt-box" id="modal-prompt-text">${escapeHtml(item.prompt)}</div>
    ${
      note
        ? `<div class="designer-note-box"><strong>${escapeHtml(t("designerTipTitle"))}:</strong> ${escapeHtml(note)}</div>`
        : ""
    }
    <p style="font-size:12px;color:var(--ink-subtle);margin-top:16px;">Source: ${escapeHtml(item.source || "RenderBrief Studio Curation")} · Added ${escapeHtml(item.dateAdded)}</p>
  `;

  document.getElementById("copy-prompt-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(item.prompt);
      const btn = document.getElementById("copy-prompt-btn");
      btn.textContent = t("copied");
      setTimeout(() => (btn.textContent = t("copyPrompt")), 1800);
    } catch {
      alert("Select and copy the prompt text directly.");
    }
  });

  document.getElementById("detail-modal").classList.add("open");
  history.replaceState(null, "", `#case=${encodeURIComponent(slug)}`);
}

function openSponsorModal() {
  const sponsor = (state.config && state.config.monetization && state.config.monetization.sponsor) || {};
  const body = document.getElementById("modal-body");
  body.innerHTML = `
    <span class="issue-badge">SPONSORSHIP · WEEKLY SLOT</span>
    <h2 class="modal-title">${escapeHtml(t("sponsorModalTitle"))}</h2>
    <p style="color:var(--ink-muted);">${escapeHtml(t("sponsorModalBody"))}</p>
    <div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:18px;margin:18px 0;">
      <strong>Weekly Featured Package — $${sponsor.weeklyPriceUsd || 250} / week</strong>
      <ul style="margin:10px 0 0;padding-left:20px;font-size:14px;color:var(--ink-muted);">
        <li>Top pinned banner across the entire RenderBrief workflow directory (7 days)</li>
        <li>Dedicated featured sponsor slot in Monday's <em>RenderBrief Weekly</em> newsletter</li>
        <li>Direct tracked link to your product, free trial, or landing page</li>
      </ul>
    </div>
    <a class="btn btn-accent" href="${escapeHtml(sponsor.bookingUrl || "mailto:hello@example.com")}">Inquire / Reserve Next Week's Slot →</a>
  `;
  document.getElementById("detail-modal").classList.add("open");
}

function closeModal() {
  document.getElementById("detail-modal").classList.remove("open");
  if (location.hash.startsWith("#case=")) {
    history.replaceState(null, "", location.pathname + location.search);
  }
}

function setupNewsletterForm() {
  const form = document.getElementById("newsletter-form");
  const feedback = document.getElementById("form-feedback");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById("newsletter-email");
    const email = emailInput.value.trim();
    if (!email || !email.includes("@")) return;

    const nlConfig = state.config && state.config.monetization && state.config.monetization.newsletter;
    if (nlConfig && nlConfig.formActionUrl) {
      try {
        await fetch(nlConfig.formActionUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ email })
        });
        feedback.textContent =
          state.lang === "zh" ? "訂閱成功！星期一見。" : "You're in! Watch your inbox next Monday.";
        emailInput.value = "";
        return;
      } catch {
        // fallback below
      }
    }

    const saved = JSON.parse(localStorage.getItem("atelier_demo_subscribers") || "[]");
    if (!saved.includes(email)) saved.push(email);
    localStorage.setItem("atelier_demo_subscribers", JSON.stringify(saved));
    feedback.textContent =
      state.lang === "zh"
        ? `已記錄 ${email}（預覽模式：上線時填入免費 Buttondown/Beehiiv 連結即可自動寄信！）`
        : `Saved ${email} (Preview mode — connect your free Buttondown/Beehiiv form URL in milo/config.json to send live emails).`;
    emailInput.value = "";
  });
}

async function init() {
  const [useCases, tools, newsletter, config] = await Promise.all([
    loadJsonWithFallback("data/use-cases.json", "useCases"),
    loadJsonWithFallback("data/tools.json", "tools"),
    loadJsonWithFallback("data/latest-newsletter.json", "newsletter"),
    loadJsonWithFallback("data/site-config.json", "config")
  ]);

  state.useCases = useCases || [];
  state.tools = tools || [];
  state.newsletter = newsletter || null;
  state.config = config || null;

  applyTranslations();
  renderStats();
  renderSponsor();
  renderCategories();
  renderCases();
  renderTools();
  renderNewsletter();
  setupNewsletterForm();

  document.getElementById("search-input").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderCases();
  });

  document.getElementById("sort-select").addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderCases();
  });

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.lang;
      localStorage.setItem("atelier_lang", state.lang);
      applyTranslations();
      renderStats();
      renderCategories();
      renderCases();
    });
  });

  document.getElementById("open-sponsor-nav").addEventListener("click", (e) => {
    e.preventDefault();
    openSponsorModal();
  });

  document.getElementById("modal-close-btn").addEventListener("click", closeModal);
  document.getElementById("detail-modal").addEventListener("click", (e) => {
    if (e.target.id === "detail-modal") closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  if (location.hash.startsWith("#case=")) {
    const slug = decodeURIComponent(location.hash.replace("#case=", ""));
    openCaseModal(slug);
  }
}

document.addEventListener("DOMContentLoaded", init);
