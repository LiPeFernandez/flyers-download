(() => {
  "use strict";

  const REPO = "LiPeFernandez/flyers-download";
  const RELEASES_PAGE = `https://github.com/${REPO}/releases`;
  const LATEST_DOWNLOAD = `https://github.com/${REPO}/releases/latest/download`;
  const API_LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;
  const API_RELEASES = `https://api.github.com/repos/${REPO}/releases?per_page=12`;
  const THEME_KEY = "flyers_download_theme";
  const CACHE_KEY = "flyers_download_release_cache_v2";
  const CACHE_TTL_MS = 10 * 60 * 1000;
  const PRODUCT_VERSION = "v1.0.0";

  const ASSETS = {
    mac: {
      name: "Flyers-macOS.dmg",
      ext: ".dmg",
      label: "Baixar para macOS",
      shortReq: "Apple Silicon (M1 ou mais novo)",
      cardId: "card-mac",
      latestUrl: `${LATEST_DOWNLOAD}/Flyers-macOS.dmg`,
    },
    winExe: {
      name: "Flyers-Windows-Setup.exe",
      ext: ".exe",
      label: "Baixar para Windows",
      shortReq: "Windows 10 ou 11 (64-bit)",
      cardId: "card-win-exe",
      latestUrl: `${LATEST_DOWNLOAD}/Flyers-Windows-Setup.exe`,
    },
    winZip: {
      name: "Flyers-Windows-Portable.zip",
      ext: ".zip",
      label: "Baixar Windows portátil (.zip)",
      shortReq: "Windows 10 ou 11 (64-bit)",
      cardId: "card-win-zip",
      latestUrl: `${LATEST_DOWNLOAD}/Flyers-Windows-Portable.zip`,
    },
    linuxDeb: {
      name: "Flyers-Linux.deb",
      ext: ".deb",
      label: "Baixar para Linux (.deb)",
      shortReq: "Linux 64-bit (x86_64)",
      cardId: "card-linux-deb",
      latestUrl: `${LATEST_DOWNLOAD}/Flyers-Linux.deb`,
    },
    linuxAppImage: {
      name: "Flyers-Linux.AppImage",
      ext: ".AppImage",
      label: "Baixar para Linux (AppImage)",
      shortReq: "Linux 64-bit (x86_64)",
      cardId: "card-linux-appimage",
      latestUrl: `${LATEST_DOWNLOAD}/Flyers-Linux.AppImage`,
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

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function applyTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "light" ? "#F0E8EC" : "#101011");
    const toggle = document.getElementById("theme-toggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", next === "light" ? "true" : "false");
      toggle.setAttribute(
        "aria-label",
        next === "light" ? "Ativar tema escuro" : "Ativar tema claro"
      );
    }
  }

  function setupHeroMascot() {
    const video = document.getElementById("hero-mascot-video");
    if (!video) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncPlayback = () => {
      if (reduceMotion.matches) {
        video.pause();
        video.removeAttribute("autoplay");
        return;
      }
      video.setAttribute("autoplay", "");
      const playAttempt = video.play();
      if (playAttempt && typeof playAttempt.catch === "function") {
        playAttempt.catch(() => {
          // Autoplay pode ser bloqueado; o poster permanece visível.
        });
      }
    };

    syncPlayback();
    if (typeof reduceMotion.addEventListener === "function") {
      reduceMotion.addEventListener("change", syncPlayback);
    } else if (typeof reduceMotion.addListener === "function") {
      reduceMotion.addListener(syncPlayback);
    }
  }

  function setupTheme() {
    let stored = null;
    try {
      stored = window.localStorage.getItem(THEME_KEY);
    } catch {
      stored = null;
    }
    const preferred =
      stored === "light" || stored === "dark"
        ? stored
        : window.matchMedia("(prefers-color-scheme: light)").matches
          ? "light"
          : "dark";
    applyTheme(preferred);

    const toggle = document.getElementById("theme-toggle");
    if (toggle) {
      toggle.addEventListener("click", () => {
        const next = currentTheme() === "light" ? "dark" : "light";
        applyTheme(next);
        try {
          window.localStorage.setItem(THEME_KEY, next);
        } catch {
          // Ignora modo privado
        }
      });
    }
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

  function findAsset(assets, spec) {
    if (!Array.isArray(assets)) return null;
    return (
      assets.find((item) => item && item.name === spec.name) ||
      assets.find(
        (item) =>
          item &&
          typeof item.name === "string" &&
          item.name.toLowerCase().endsWith(spec.ext.toLowerCase())
      ) ||
      null
    );
  }

  function githubAssetUrl(asset) {
    if (!asset || typeof asset !== "object") return null;
    if (typeof asset.browser_download_url === "string" && asset.browser_download_url) {
      return asset.browser_download_url;
    }
    return null;
  }

  function applyPlatformUI(platform) {
    const heroPrimaryWrap = document.getElementById("hero-primary-wrap");
    const heroUnsupported = document.getElementById("hero-unsupported");
    const heroCta = document.getElementById("hero-cta");
    const heroCtaLabel = document.getElementById("hero-cta-label");
    const heroMeta = document.getElementById("hero-meta");
    const macCard = document.getElementById("card-mac");
    const winCard = document.getElementById("card-win-exe");
    const linuxCard = document.getElementById("card-linux-appimage");
    const grid = document.getElementById("download-grid");

    const recommended =
      platform === "windows" ? winCard : platform === "linux" ? linuxCard : platform === "macos" ? macCard : null;

    document.querySelectorAll(".platform-card").forEach((card) => {
      card.classList.toggle("is-recommended", card === recommended);
      const recTag = card.querySelector("[data-rec-tag]");
      if (recTag) recTag.hidden = card !== recommended;
    });

    if (recommended && grid && (platform === "windows" || platform === "linux")) {
      grid.prepend(recommended);
    }

    if (platform === "macos" || platform === "windows" || platform === "linux") {
      const target =
        platform === "windows" ? ASSETS.winExe : platform === "linux" ? ASSETS.linuxAppImage : ASSETS.mac;
      if (heroPrimaryWrap) heroPrimaryWrap.hidden = false;
      if (heroUnsupported) heroUnsupported.hidden = true;
      if (heroCta) {
        heroCta.setAttribute("href", "#baixar");
        heroCta.removeAttribute("rel");
      }
      if (heroCtaLabel) heroCtaLabel.textContent = target.label;
      if (heroMeta) {
        heroMeta.dataset.baseReq = target.shortReq;
        heroMeta.textContent = `${target.shortReq} · última versão publicada`;
      }
    } else {
      if (heroPrimaryWrap) heroPrimaryWrap.hidden = true;
      if (heroUnsupported) heroUnsupported.hidden = false;
      const msgEl = document.getElementById("hero-unsupported-text");
      if (msgEl) {
        msgEl.textContent =
          "O Flyers é um aplicativo de computador. Abra esta página no seu Mac (Apple Silicon), PC (Windows 64-bit) ou Linux 64-bit.";
      }
    }
  }

  function setCardUnavailable(card, spec, reason) {
    card.classList.add("is-unavailable");
    const link = card.querySelector("[data-download-link]");
    if (link) {
      link.setAttribute("href", RELEASES_PAGE);
      link.setAttribute("rel", "noopener noreferrer");
      link.textContent = "Ver releases oficiais";
      link.classList.remove("btn-primary");
      link.classList.add("btn-secondary");
    }
    const note = card.querySelector("[data-asset-note]");
    if (note) {
      note.hidden = false;
      note.textContent = reason;
    }
    const verEl = card.querySelector("[data-asset-version]");
    if (verEl) verEl.textContent = "Ainda não publicado nesta release";
    const sizeEl = card.querySelector("[data-asset-size]");
    if (sizeEl) sizeEl.textContent = "Ver nas releases";
    const shaWrap = card.querySelector("[data-sha-wrap]");
    const shaCode = card.querySelector("[data-sha-value]");
    if (shaWrap && shaCode) {
      shaCode.textContent = "";
      shaWrap.hidden = true;
    }
    spec.resolvedUrl = RELEASES_PAGE;
  }

  function applyResolvedAsset(card, spec, found, tag, dateText, shaSums) {
    const url = githubAssetUrl(found);
    const link = card.querySelector("[data-download-link]");
    if (link && url) {
      link.setAttribute("href", url);
      link.setAttribute("rel", "noopener noreferrer");
      link.textContent = `Baixar ${spec.name}`;
      if (
        spec.cardId === "card-mac" ||
        spec.cardId === "card-win-exe" ||
        spec.cardId === "card-linux-appimage" ||
        spec.cardId === "card-linux-deb"
      ) {
        link.classList.add("btn-primary");
        link.classList.remove("btn-secondary");
      }
    }
    spec.resolvedUrl = url || spec.latestUrl;

    const verEl = card.querySelector("[data-asset-version]");
    const sizeEl = card.querySelector("[data-asset-size]");
    const shaWrap = card.querySelector("[data-sha-wrap]");
    const shaCode = card.querySelector("[data-sha-value]");
    const note = card.querySelector("[data-asset-note]");

    if (verEl && tag) {
      verEl.textContent = dateText ? `${tag} (${dateText})` : tag;
    }
    if (sizeEl) {
      const sizeLabel = formatBytes(found && found.size);
      sizeEl.textContent = sizeLabel || "Ver na release";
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

    if (note) {
      if (found && found._fromOlderRelease) {
        note.hidden = false;
        note.textContent = `Este instalador ainda não está na última release publicada. O download abaixo é o arquivo oficial de ${found._fromOlderRelease}.`;
      } else {
        note.hidden = true;
        note.textContent = "";
      }
    }

    card.classList.remove("is-unavailable");
  }

  function applyLatestRelease(release, shaSums, platform, olderAssets) {
    if (!release || typeof release !== "object") return;
    const tag = typeof release.tag_name === "string" ? release.tag_name.trim() : "";
    const dateText = formatDate(release.published_at);

    if (tag) {
      document.querySelectorAll("[data-version-text]").forEach((el) => {
        el.textContent = tag;
      });
    }

    const banner = document.getElementById("release-banner");
    if (banner) {
      const pending = tag && tag !== PRODUCT_VERSION;
      banner.hidden = !pending;
      const bannerText = document.getElementById("release-banner-text");
      if (bannerText && pending) {
        bannerText.textContent =
          `A página já apresenta o Flyers ${PRODUCT_VERSION}. A release ${PRODUCT_VERSION} ainda não foi publicada neste canal, então os instaladores abaixo vêm da última versão oficial disponível (${tag}). Assim que a ${PRODUCT_VERSION} e o latest.json forem publicados, os links passam a servir essa versão automaticamente.`;
      }
    }

    const assets = Array.isArray(release.assets) ? release.assets : [];
    const resolvedByKey = {};

    Object.entries(ASSETS).forEach(([key, spec]) => {
      const card = document.getElementById(spec.cardId);
      if (!card) return;
      let found = findAsset(assets, spec);
      if (!found && olderAssets && olderAssets[spec.name]) {
        found = olderAssets[spec.name];
      }
      resolvedByKey[key] = found;

      if (found && githubAssetUrl(found)) {
        const assetDate = found._fromOlderRelease ? formatDate(found._publishedAt) : dateText;
        applyResolvedAsset(card, spec, found, found._fromOlderRelease || tag, assetDate, shaSums);
      } else {
        setCardUnavailable(
          card,
          spec,
          "Este instalador não está na última release publicada. Abra as releases oficiais para conferir os arquivos disponíveis, sem link direto que resulte em erro 404."
        );
      }
    });

    const heroCta = document.getElementById("hero-cta");
    const heroMeta = document.getElementById("hero-meta");
    if (platform === "macos" || platform === "windows" || platform === "linux") {
      const key = platform === "windows" ? "winExe" : platform === "linux" ? "linuxAppImage" : "mac";
      const found = resolvedByKey[key];
      const url = found && githubAssetUrl(found);
      if (heroCta && url) {
        heroCta.setAttribute("href", url);
        heroCta.setAttribute("rel", "noopener noreferrer");
      }
      if (heroMeta) {
        const parts = [ASSETS[key].shortReq];
        if (found && found._fromOlderRelease) parts.push(found._fromOlderRelease);
        else if (tag) parts.push(tag);
        const sizeLabel = found ? formatBytes(found.size) : null;
        if (sizeLabel) parts.push(sizeLabel);
        heroMeta.textContent = parts.join(" · ");
      }
    }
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
        card.className = "card feature-card";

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
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  function collectShaSums(release) {
    const shaSums = {};
    if (!release || !Array.isArray(release.assets)) return shaSums;
    for (const asset of release.assets) {
      const hash = normalizeSha(asset && asset.digest);
      if (hash && asset.name) shaSums[asset.name] = hash;
    }
    return shaSums;
  }

  function findOlderAssets(releases, latestTag) {
    const found = {};
    if (!Array.isArray(releases)) return found;
    for (const release of releases) {
      if (!release || release.draft || release.prerelease) continue;
      const tag = typeof release.tag_name === "string" ? release.tag_name : "";
      if (!tag || tag === latestTag) continue;
      for (const spec of Object.values(ASSETS)) {
        if (found[spec.name]) continue;
        const asset = findAsset(release.assets, spec);
        const url = githubAssetUrl(asset);
        if (asset && url) {
          found[spec.name] = {
            ...asset,
            _fromOlderRelease: tag,
            _publishedAt: release.published_at,
          };
        }
      }
    }
    return found;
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

  async function resolveReleaseData() {
    const cached = readCache();
    if (cached && cached.latest) {
      return cached;
    }

    let latest = await fetchJson("./latest.json");
    let olderAssets = {};
    let shaSums = collectShaSums(latest);

    const apiLatest = await fetchJson(API_LATEST);
    if (apiLatest && apiLatest.tag_name) {
      latest = apiLatest;
      shaSums = { ...shaSums, ...collectShaSums(apiLatest) };
    }

    const missing = Object.values(ASSETS).some((spec) => !findAsset(latest && latest.assets, spec));
    if (missing) {
      const releases = await fetchJson(API_RELEASES);
      olderAssets = findOlderAssets(releases, latest && latest.tag_name);
      Object.values(olderAssets).forEach((asset) => {
        const hash = normalizeSha(asset && asset.digest);
        if (hash && asset.name && !shaSums[asset.name]) shaSums[asset.name] = hash;
      });
    }

    if (latest) {
      const payload = { latest, shaSums, olderAssets };
      writeCache(payload);
      return payload;
    }
    return { latest: null, shaSums: {}, olderAssets: {} };
  }

  async function init() {
    setupTheme();
    setupHeroMascot();
    const platform = detectPlatform();
    applyPlatformUI(platform);
    setupCopyButtons();

    document.querySelectorAll("[data-download-link]").forEach((link) => {
      link.dataset.defaultLabel = link.textContent.trim();
    });

    const featuresPromise = fetchJson("./features.json");
    const resolved = await resolveReleaseData();
    if (resolved.latest) {
      applyLatestRelease(resolved.latest, resolved.shaSums || {}, platform, resolved.olderAssets || {});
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
