(() => {
  "use strict";

  const REPO = "LiPeFernandez/flyers-download";
  const API_BASE = `https://api.github.com/repos/${REPO}`;
  const CACHE_KEY = "flyers_download_release_cache_v1";
  const CACHE_TTL_MS = 10 * 60 * 1000;

  const ASSETS = {
    mac: {
      name: "Flyers-macOS.dmg",
      ext: ".dmg",
      label: "Baixar para macOS",
      shortReq: "Apple Silicon (M1 ou mais novo)",
      cardId: "card-mac",
      url: `https://github.com/${REPO}/releases/latest/download/Flyers-macOS.dmg`,
    },
    winExe: {
      name: "Flyers-Windows-Setup.exe",
      ext: ".exe",
      label: "Baixar para Windows",
      shortReq: "Windows 10 ou 11 (64-bit)",
      cardId: "card-win-exe",
      url: `https://github.com/${REPO}/releases/latest/download/Flyers-Windows-Setup.exe`,
    },
    winMsi: {
      name: "Flyers-Windows.msi",
      ext: ".msi",
      label: "Baixar Windows (.msi)",
      shortReq: "Windows 10 ou 11 (64-bit)",
      cardId: "card-win-msi",
      url: `https://github.com/${REPO}/releases/latest/download/Flyers-Windows.msi`,
    },
    winZip: {
      name: "Flyers-Windows-Portable.zip",
      ext: ".zip",
      label: "Baixar Windows portátil (.zip)",
      shortReq: "Windows 10 ou 11 (64-bit)",
      cardId: "card-win-zip",
      url: `https://github.com/${REPO}/releases/latest/download/Flyers-Windows-Portable.zip`,
    },
  };

  const liveRegion = document.getElementById("copy-status");

  function announce(message) {
    if (!liveRegion) return;
    liveRegion.textContent = "";
    window.setTimeout(() => {
      liveRegion.textContent = message;
    }, 30);
  }

  function detectPlatform() {
    const ua = navigator.userAgent || "";
    const uaData = navigator.userAgentData;
    const rawPlatform = (
      (uaData && typeof uaData.platform === "string" && uaData.platform) ||
      navigator.platform ||
      ""
    ).toLowerCase();

    if (
      (uaData && uaData.mobile === true) ||
      /iphone|ipad|ipod|android|mobile|tablet/i.test(ua) ||
      (rawPlatform.includes("mac") && navigator.maxTouchPoints > 1)
    ) {
      return "mobile";
    }
    if (rawPlatform.includes("win") || /windows/i.test(ua)) {
      return "windows";
    }
    if (rawPlatform.includes("mac") || /macintosh|mac os x/i.test(ua)) {
      return "macos";
    }
    if (rawPlatform.includes("linux") || /linux|x11|cros/i.test(ua)) {
      return "linux";
    }
    return "other";
  }

  function formatBytes(bytes) {
    if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) {
      return null;
    }
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1).replace(".", ",")} MB`;
  }

  function formatDate(iso) {
    if (typeof iso !== "string" || !iso) return null;
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return null;
    try {
      return new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(parsed);
    } catch {
      return iso.slice(0, 10);
    }
  }

  function normalizeSha(raw) {
    if (typeof raw !== "string") return null;
    const cleaned = raw.trim().replace(/^sha256:/i, "").toLowerCase();
    return /^[0-9a-f]{64}$/.test(cleaned) ? cleaned : null;
  }

  function parseSha256Sums(text) {
    const map = {};
    if (typeof text !== "string") return map;
    for (const line of text.split(/\r?\n/)) {
      const match = line.trim().match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
      if (match) {
        const hash = match[1].toLowerCase();
        const fileName = match[2].trim().split(/[\\/]/).pop();
        if (fileName) map[fileName] = hash;
      }
    }
    return map;
  }

  function findAsset(assets, spec) {
    if (!Array.isArray(assets)) return null;
    return (
      assets.find((item) => item && item.name === spec.name) ||
      assets.find(
        (item) =>
          item &&
          typeof item.name === "string" &&
          item.name.toLowerCase().endsWith(spec.ext)
      ) ||
      null
    );
  }

  function applyPlatformUI(platform) {
    const heroPrimaryWrap = document.getElementById("hero-primary-wrap");
    const heroUnsupported = document.getElementById("hero-unsupported");
    const heroCta = document.getElementById("hero-cta");
    const heroCtaLabel = document.getElementById("hero-cta-label");
    const heroMeta = document.getElementById("hero-meta");
    const macCard = document.getElementById("card-mac");
    const winCard = document.getElementById("card-win-exe");
    const grid = document.getElementById("download-grid");

    if (platform === "macos" || platform === "windows") {
      const target = platform === "windows" ? ASSETS.winExe : ASSETS.mac;
      if (heroPrimaryWrap) heroPrimaryWrap.hidden = false;
      if (heroUnsupported) heroUnsupported.hidden = true;
      if (heroCta) {
        heroCta.setAttribute("href", target.url);
        heroCta.setAttribute("rel", "noopener noreferrer");
      }
      if (heroCtaLabel) heroCtaLabel.textContent = target.label;
      if (heroMeta) {
        heroMeta.dataset.baseReq = target.shortReq;
        heroMeta.textContent = `${target.shortReq} · última versão`;
      }

      const activeCard = platform === "windows" ? winCard : macCard;
      const otherCard = platform === "windows" ? macCard : winCard;
      if (activeCard) {
        activeCard.classList.add("is-recommended");
        const recTag = activeCard.querySelector("[data-rec-tag]");
        if (recTag) recTag.hidden = false;
        if (grid && platform === "windows") {
          grid.prepend(activeCard);
        }
      }
      if (otherCard) {
        otherCard.classList.remove("is-recommended");
        const recTag = otherCard.querySelector("[data-rec-tag]");
        if (recTag) recTag.hidden = true;
      }
    } else {
      if (heroPrimaryWrap) heroPrimaryWrap.hidden = true;
      if (heroUnsupported) heroUnsupported.hidden = false;
      const msgEl = document.getElementById("hero-unsupported-text");
      if (msgEl) {
        if (platform === "linux") {
          msgEl.textContent =
            "O Flyers ainda não tem instalador para Linux. Abra esta página em um Mac com Apple Silicon ou em um PC com Windows 64-bit.";
        } else {
          msgEl.textContent =
            "O Flyers é um aplicativo de computador. Abra esta página no seu Mac (Apple Silicon) ou PC (Windows 64-bit).";
        }
      }
    }
  }

  function applyLatestRelease(release, shaSums, platform) {
    if (!release || typeof release !== "object") return;
    const tag = typeof release.tag_name === "string" ? release.tag_name.trim() : "";
    const dateText = formatDate(release.published_at);

    if (tag) {
      document.querySelectorAll("[data-version-text]").forEach((el) => {
        el.textContent = tag;
      });
    }
    if (dateText) {
      document.querySelectorAll("[data-release-date]").forEach((el) => {
        el.textContent = dateText;
      });
    }

    const assets = Array.isArray(release.assets) ? release.assets : [];
    const resolvedByKey = {};

    Object.entries(ASSETS).forEach(([key, spec]) => {
      const card = document.getElementById(spec.cardId);
      if (!card) return;
      const found = findAsset(assets, spec);
      resolvedByKey[key] = found;

      const verEl = card.querySelector("[data-asset-version]");
      const sizeEl = card.querySelector("[data-asset-size]");
      const shaWrap = card.querySelector("[data-sha-wrap]");
      const shaCode = card.querySelector("[data-sha-value]");

      if (verEl && tag) {
        verEl.textContent = dateText ? `${tag} (${dateText})` : tag;
      }
      if (sizeEl && found) {
        const sizeLabel = formatBytes(found.size);
        if (sizeLabel) sizeEl.textContent = sizeLabel;
      }

      const hash =
        normalizeSha(found && found.digest) ||
        normalizeSha(shaSums && shaSums[spec.name]) ||
        (found && normalizeSha(shaSums && shaSums[found.name])) ||
        null;

      if (shaWrap && shaCode) {
        if (hash) {
          shaCode.textContent = hash;
          shaWrap.hidden = false;
        } else {
          shaCode.textContent = "";
          shaWrap.hidden = true;
        }
      }
    });

    const heroMeta = document.getElementById("hero-meta");
    if (heroMeta && (platform === "macos" || platform === "windows")) {
      const key = platform === "windows" ? "winExe" : "mac";
      const found = resolvedByKey[key];
      const parts = [ASSETS[key].shortReq];
      if (tag) parts.push(tag);
      const sizeLabel = found ? formatBytes(found.size) : null;
      if (sizeLabel) parts.push(sizeLabel);
      heroMeta.textContent = parts.join(" · ");
    }
  }

  function renderReleaseBody(container, bodyText) {
    if (!bodyText || typeof bodyText !== "string") return;
    const lines = bodyText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));

    const bullets = lines
      .filter((line) => /^[-*]\s+/.test(line))
      .map((line) =>
        line
          .replace(/^[-*]\s+/, "")
          .replace(/\*\*(.*?)\*\*/g, "$1")
          .replace(/`([^`]+)`/g, "$1")
      )
      .slice(0, 6);

    if (bullets.length > 0) {
      const ul = document.createElement("ul");
      ul.className = "release-notes";
      for (const item of bullets) {
        const li = document.createElement("li");
        li.textContent = item;
        ul.appendChild(li);
      }
      container.appendChild(ul);
      return;
    }

    const p = document.createElement("p");
    p.className = "release-text";
    p.textContent = lines.slice(0, 4).join("\n");
    container.appendChild(p);
  }

  function renderReleases(releases) {
    const list = document.getElementById("releases-list");
    if (!list || !Array.isArray(releases) || releases.length === 0) return;

    const valid = releases
      .filter((rel) => rel && !rel.draft && typeof rel.tag_name === "string")
      .slice(0, 3);
    if (valid.length === 0) return;

    const frag = document.createDocumentFragment();
    for (const rel of valid) {
      const article = document.createElement("article");
      article.className = "glass-card release-card";

      const head = document.createElement("div");
      head.className = "release-head";

      const h3 = document.createElement("h3");
      const link = document.createElement("a");
      const safeUrl =
        typeof rel.html_url === "string" &&
        rel.html_url.startsWith(`https://github.com/${REPO}/`)
          ? rel.html_url
          : `https://github.com/${REPO}/releases`;
      link.href = safeUrl;
      link.rel = "noopener noreferrer";
      link.textContent = rel.name || rel.tag_name;
      h3.appendChild(link);
      head.appendChild(h3);

      const dateStr = formatDate(rel.published_at);
      if (dateStr) {
        const time = document.createElement("time");
        time.className = "release-date";
        time.dateTime = rel.published_at;
        time.textContent = dateStr;
        head.appendChild(time);
      }

      article.appendChild(head);
      renderReleaseBody(article, rel.body);
      frag.appendChild(article);
    }

    list.replaceChildren(frag);
  }

  function renderFeatures(data) {
    if (!data || typeof data !== "object") return;
    const renderList = (items, containerId, badgeClass) => {
      const container = document.getElementById(containerId);
      if (!container || !Array.isArray(items) || items.length === 0) return;
      const frag = document.createDocumentFragment();
      for (const item of items) {
        if (!item || typeof item.title !== "string") continue;
        const card = document.createElement("article");
        card.className = "glass-card feature-card";

        const top = document.createElement("div");
        top.className = "feature-card-top";

        const h4 = document.createElement("h4");
        h4.textContent = item.title;

        const badge = document.createElement("span");
        badge.className = `tag-badge ${badgeClass}`;
        badge.textContent =
          item.status_label ||
          (badgeClass === "tag-available" ? "Disponível" : "Em desenvolvimento");

        top.append(h4, badge);

        const desc = document.createElement("p");
        desc.textContent = item.description || "";

        card.append(top, desc);
        frag.appendChild(card);
      }
      container.replaceChildren(frag);
    };

    renderList(data.available, "features-available", "tag-available");
    renderList(data.in_development, "features-in-dev", "tag-dev");
  }

  function readCache() {
    try {
      const raw = window.sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.ts !== "number") return null;
      if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function writeCache(payload) {
    try {
      window.sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ ...payload, ts: Date.now() })
      );
    } catch {
      // Ignora erro de quota ou modo privado
    }
  }

  async function fetchJson(url) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  async function fetchLocalJson(path) {
    try {
      const res = await fetch(path, { cache: "no-cache" });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  async function copyText(text, button) {
    let copied = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      try {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand("copy");
        document.body.removeChild(helper);
      } catch {
        copied = false;
      }
    }

    const original = button.dataset.label || button.textContent || "Copiar";
    button.dataset.label = original;
    if (copied) {
      button.textContent = "Copiado";
      announce("Texto copiado para a área de transferência.");
    } else {
      button.textContent = "Selecione e copie";
      announce("Não foi possível copiar automaticamente. Selecione o texto e copie.");
    }
    window.setTimeout(() => {
      button.textContent = original;
    }, 2200);
  }

  function setupCopyButtons() {
    document.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-copy-target], [data-copy-url]");
      if (!btn) return;
      if (btn.hasAttribute("data-copy-url")) {
        copyText(window.location.href, btn);
        return;
      }
      const targetId = btn.getAttribute("data-copy-target");
      const el = targetId ? document.getElementById(targetId) : null;
      const text = el ? el.textContent.trim() : "";
      if (text) copyText(text, btn);
    });
  }

  async function init() {
    const platform = detectPlatform();
    applyPlatformUI(platform);
    setupCopyButtons();

    const featuresPromise = fetchLocalJson("./features.json");
    const cached = readCache();

    let latest = cached ? cached.latest : null;
    let releases = cached ? cached.releases : null;
    let shaSums = cached ? cached.shaSums || {} : {};

    if (!latest) {
      // Primeiro lê latest.json estático (sem limite da API), depois tenta a API do GitHub
      const [localLatest, apiLatest, apiReleases] = await Promise.all([
        fetchLocalJson("./latest.json"),
        fetchJson(`${API_BASE}/releases/latest`),
        fetchJson(`${API_BASE}/releases?per_page=3`),
      ]);

      latest = apiLatest || localLatest;
      releases = Array.isArray(apiReleases) && apiReleases.length > 0
        ? apiReleases
        : latest
          ? [latest]
          : null;

      // Se a API não trouxe digest nos assets, tenta usar os digests de latest.json da mesma tag
      if (
        latest &&
        localLatest &&
        latest.tag_name === localLatest.tag_name &&
        Array.isArray(localLatest.assets)
      ) {
        for (const localAsset of localLatest.assets) {
          const hash = normalizeSha(localAsset && localAsset.digest);
          if (hash && localAsset.name) {
            shaSums[localAsset.name] = hash;
          }
        }
      }

      const hasShaSum = await (async () => {
        if (!latest || !Array.isArray(latest.assets)) return false;
        const missingSha = Object.values(ASSETS).some((spec) => {
          const found = findAsset(latest.assets, spec);
          if (!found) return false;
          return !normalizeSha(found.digest) && !normalizeSha(shaSums[spec.name]);
        });
        if (!missingSha) return false;
        const sumsAsset = latest.assets.find(
          (item) => item && item.name === "SHA256SUMS.txt" && typeof item.url === "string"
        );
        if (!sumsAsset) return false;
        try {
          const res = await fetch(sumsAsset.url, {
            headers: { Accept: "application/octet-stream" },
          });
          if (!res.ok) return false;
          Object.assign(shaSums, parseSha256Sums(await res.text()));
          return true;
        } catch {
          return false;
        }
      })();
      void hasShaSum;

      if (latest) {
        writeCache({ latest, releases, shaSums });
      }
    }

    if (latest) {
      applyLatestRelease(latest, shaSums, platform);
    }
    if (releases) {
      renderReleases(releases);
    }

    const featuresData = await featuresPromise;
    if (featuresData) {
      renderFeatures(featuresData);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
