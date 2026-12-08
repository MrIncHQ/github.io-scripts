(function () {
  "use strict";

  var cfg = window.SITE_CONFIG || {};
  var USER = cfg.githubUser || "MrIncHQ";
  var TOPICS = cfg.topics || { fivem: "fivem-script", gta6: "gta6-script" };
  var FRAMEWORKS = cfg.frameworks || ["esx", "qbcore", "qbox", "standalone"];
  var FRAMEWORK_LABELS = { esx: "ESX", qbcore: "QBCore", qbox: "Qbox", standalone: "Standalone" };
  var PREVIEW_FILE = cfg.previewImage || "preview.png";
  var CACHE_MS = (cfg.cacheMinutes || 30) * 60 * 1000;
  // The key includes the topic settings, so editing them in config.js skips any old cached results.
  var CACHE_KEY = "scripts-cache-v3:" + USER.toLowerCase() + ":" + JSON.stringify(TOPICS);
  var PROFILE_URL = "https://github.com/" + encodeURIComponent(USER);
  var API = "https://api.github.com";

  var state = { scripts: [], tab: "fivem", query: "", framework: "all", sort: "stars", loaded: false };

  var el = {
    grid: document.getElementById("grid"),
    status: document.getElementById("status"),
    search: document.getElementById("search"),
    sort: document.getElementById("sort"),
    filters: document.getElementById("filters"),
    tabs: document.querySelectorAll(".tab")
  };

  // ---------- Static bits from config ----------

  function setupChrome() {
    document.getElementById("logo-name").textContent = cfg.siteName || USER;
    document.getElementById("logo-suffix").textContent = cfg.siteSuffix == null ? ".DEV" : cfg.siteSuffix;

    document.getElementById("nav-github").href = PROFILE_URL;
    setLink("nav-docs", cfg.docsUrl);
    setLink("nav-discord", cfg.discordUrl);
    setLink("footer-discord", cfg.discordUrl);

    document.querySelector('[data-scroll="scripts"]').addEventListener("click", function (e) {
      e.preventDefault();
      document.getElementById("scripts").scrollIntoView({ behavior: "smooth" });
    });
  }

  function setLink(id, url) {
    var a = document.getElementById(id);
    if (url) { a.href = url; } else { a.hidden = true; }
  }

  // ---------- Data ----------

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function writeCache(scripts) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), scripts: scripts }));
    } catch (e) { /* storage full or disabled: ignore */ }
  }

  function getJSON(url) {
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } }).then(function (res) {
      if (!res.ok) {
        var err = new Error("HTTP " + res.status);
        err.status = res.status;
        throw err;
      }
      return res.json();
    });
  }

  // A tab's topics can be one string or a list; a repo matches if it has any of them.
  function hasTabTopic(topics, tab) {
    var wanted = [].concat(TOPICS[tab] || []);
    return wanted.some(function (w) { return topics.indexOf(String(w).toLowerCase()) !== -1; });
  }

  // Every framework topic the repo has, in the order listed in config.js.
  function pickFrameworks(topics) {
    return FRAMEWORKS.filter(function (f) { return topics.indexOf(f) !== -1; });
  }

  // One request per repo gets every release: the latest one for the Download button,
  // and all of them for the total download count. Returns { ok, release, downloads }.
  function fetchReleases(repo) {
    var url = API + "/repos/" + repo.full_name + "/releases?per_page=100";
    return getJSON(url).then(function (list) {
      var downloads = 0;
      var latest = null;
      list.forEach(function (r) {
        if (r.draft) return;
        (r.assets || []).forEach(function (a) { downloads += a.download_count || 0; });
        if (!latest && !r.prerelease) latest = r;
      });

      var release = null;
      if (latest) {
        var assets = latest.assets || [];
        var zip = assets.filter(function (a) { return /\.zip$/i.test(a.name); })[0] || assets[0];
        release = {
          tag: latest.tag_name,
          url: zip ? zip.browser_download_url : latest.html_url,
          file: zip ? zip.name : null
        };
      }
      return { ok: true, release: release, downloads: downloads };
    }, function () {
      return { ok: false, release: null, downloads: 0 };
    });
  }

  function loadFromApi() {
    var url = API + "/users/" + encodeURIComponent(USER) + "/repos?per_page=100&sort=pushed";
    return getJSON(url).then(function (repos) {
      var wanted = repos.filter(function (r) {
        if (r.fork) return false;
        var t = r.topics || [];
        return hasTabTopic(t, "fivem") || hasTabTopic(t, "gta6");
      });

      return Promise.all(wanted.map(fetchReleases)).then(function (results) {
        var allOk = true;
        var scripts = wanted.map(function (r, i) {
          if (!results[i].ok) allOk = false;
          var t = r.topics || [];
          return {
            name: r.name,
            fullName: r.full_name,
            branch: r.default_branch || "main",
            description: r.description || "",
            url: r.html_url,
            stars: r.stargazers_count || 0,
            updated: r.pushed_at || r.updated_at,
            fivem: hasTabTopic(t, "fivem"),
            gta6: hasTabTopic(t, "gta6"),
            frameworks: pickFrameworks(t),
            release: results[i].release,
            downloads: results[i].downloads
          };
        });
        // Only cache complete results, so a rate-limited release lookup is retried next visit.
        if (allOk) writeCache(scripts);
        return scripts;
      });
    });
  }

  function loadScripts() {
    var cached = readCache();
    if (cached && Date.now() - cached.time < CACHE_MS) {
      return Promise.resolve(cached.scripts);
    }
    return loadFromApi().catch(function (err) {
      // API down or rate limited: fall back to an older cache if we have one.
      if (cached && cached.scripts) return cached.scripts;
      throw err;
    });
  }

  // ---------- Helpers ----------

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function timeAgo(iso) {
    var secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    var units = [
      ["year", 31536000], ["month", 2592000], ["week", 604800],
      ["day", 86400], ["hour", 3600], ["minute", 60]
    ];
    for (var i = 0; i < units.length; i++) {
      var n = Math.floor(secs / units[i][1]);
      if (n >= 1) return n + " " + units[i][0] + (n === 1 ? "" : "s") + " ago";
    }
    return "just now";
  }

  function formatNumber(n) {
    return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k" : String(n);
  }

  function versionLabel(tag) {
    var v = String(tag || "").trim();
    return /^v/i.test(v) ? "v" + v.slice(1) : (/^\d/.test(v) ? "v" + v : v);
  }

  function previewUrl(s) {
    return "https://raw.githubusercontent.com/" + s.fullName + "/" + encodeURIComponent(s.branch) + "/" + PREVIEW_FILE;
  }

  // ---------- Rendering ----------

  // Tiles with a zero are hidden, so a new site doesn't advertise "0 stars".
  function setStat(id, n) {
    var value = document.getElementById(id);
    value.textContent = formatNumber(n);
    value.parentNode.hidden = n === 0;
  }

  function renderStats() {
    var s = state.scripts;
    var sum = function (key) { return s.reduce(function (t, x) { return t + (x[key] || 0); }, 0); };
    var fw = {};
    s.forEach(function (x) { x.frameworks.forEach(function (f) { fw[f] = true; }); });
    setStat("stat-scripts", s.length);
    setStat("stat-stars", sum("stars"));
    setStat("stat-downloads", sum("downloads"));
    setStat("stat-frameworks", Object.keys(fw).length);
    var stats = document.getElementById("stats");
    stats.hidden = !stats.querySelector(".stat:not([hidden])");
  }

  // Framework buttons: only the frameworks used by scripts in the current tab.
  function renderFilters() {
    var present = {};
    state.scripts.forEach(function (s) {
      if (s[state.tab]) s.frameworks.forEach(function (f) { present[f] = true; });
    });
    var list = FRAMEWORKS.filter(function (f) { return present[f]; });

    if (state.framework !== "all" && !present[state.framework]) state.framework = "all";

    if (list.length < 2) {
      el.filters.hidden = true;
      el.filters.innerHTML = "";
      return;
    }
    var buttons = ["all"].concat(list).map(function (f) {
      var label = f === "all" ? "All" : (FRAMEWORK_LABELS[f] || f);
      var on = state.framework === f;
      return '<button type="button" class="chip' + (on ? " active" : "") + '" data-framework="' + escapeHTML(f) +
        '" aria-pressed="' + on + '">' + escapeHTML(label) + "</button>";
    });
    el.filters.innerHTML = buttons.join("");
    el.filters.hidden = false;
  }

  function cardHTML(s) {
    var pills = s.frameworks.map(function (f) {
      return '<span class="pill">' + escapeHTML(FRAMEWORK_LABELS[f] || f) + "</span>";
    }).join("");
    // One tag sits beside the name; several go on their own row under it.
    var many = s.frameworks.length > 1;
    var head = '<div class="card-head' + (many ? " stacked" : "") + '"><h3 class="card-title">' +
      escapeHTML(s.name) + "</h3>" + (pills ? '<div class="pills">' + pills + "</div>" : "") + "</div>";
    var desc = s.description
      ? '<p class="card-desc">' + escapeHTML(s.description) + "</p>"
      : '<p class="card-desc empty">No description yet.</p>';

    var meta = ["&#9733; " + formatNumber(s.stars)];
    if (s.downloads > 0) meta.push(formatNumber(s.downloads) + " download" + (s.downloads === 1 ? "" : "s"));
    meta.push("updated " + escapeHTML(timeAgo(s.updated)));

    var download = "";
    if (s.release) {
      download = '<a class="btn btn-primary" href="' + escapeHTML(s.release.url) + '"' +
        (s.release.file ? ' title="' + escapeHTML(s.release.file) + '"' : ' target="_blank" rel="noopener"') +
        ">Download " + escapeHTML(versionLabel(s.release.tag)) + "</a>";
    }

    return '<article class="card">' +
      '<a class="card-media" href="' + escapeHTML(s.url) + '" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">' +
        '<img src="' + escapeHTML(previewUrl(s)) + '" alt="" loading="lazy" decoding="async">' +
        '<span class="card-media-fallback">' + escapeHTML(s.name) + "</span>" +
      "</a>" +
      '<div class="card-body">' +
        head +
        desc +
        '<p class="card-meta">' + meta.join(" &middot; ") + "</p>" +
        '<div class="card-actions">' +
          '<a class="btn" href="' + escapeHTML(s.url) + '" target="_blank" rel="noopener">View on GitHub</a>' +
          download +
        "</div>" +
      "</div>" +
    "</article>";
  }

  var SORTERS = {
    stars: function (a, b) { return b.stars - a.stars || byUpdated(a, b); },
    updated: byUpdated,
    downloads: function (a, b) { return b.downloads - a.downloads || b.stars - a.stars; },
    name: function (a, b) { return a.name.localeCompare(b.name, undefined, { sensitivity: "base" }); }
  };
  function byUpdated(a, b) { return new Date(b.updated) - new Date(a.updated); }

  function showStatus(html) {
    el.status.innerHTML = html;
    el.status.hidden = false;
  }

  function renderGrid() {
    var q = state.query.trim().toLowerCase();
    var inTab = state.scripts.filter(function (s) { return s[state.tab]; });
    var list = inTab.filter(function (s) {
      if (state.framework !== "all" && s.frameworks.indexOf(state.framework) === -1) return false;
      return !q || s.name.toLowerCase().indexOf(q) !== -1 || s.description.toLowerCase().indexOf(q) !== -1;
    }).sort(SORTERS[state.sort] || SORTERS.stars);

    el.grid.innerHTML = list.map(cardHTML).join("");

    // Repos without a preview image get the dark fallback tile instead.
    el.grid.querySelectorAll(".card-media img").forEach(function (img) {
      img.addEventListener("error", function () { img.parentNode.classList.add("no-image"); });
      img.addEventListener("load", function () { img.parentNode.classList.add("loaded"); });
    });

    if (list.length) {
      el.status.hidden = true;
    } else if (inTab.length) {
      showStatus("No scripts match your search or filter.");
    } else {
      showStatus(state.tab === "gta6"
        ? "GTA 6 scripts are on the way. Check back soon."
        : "No FiveM scripts published yet.");
    }
  }

  function renderAll() {
    renderFilters();
    renderGrid();
  }

  function renderSkeletons() {
    var one = '<div class="card skeleton" aria-hidden="true"><div class="card-media"></div><div class="card-body">' +
      '<span class="sk sk-title"></span><span class="sk"></span><span class="sk sk-short"></span>' +
      '<span class="sk sk-btn"></span></div></div>';
    el.grid.innerHTML = new Array(7).join(one);
    el.grid.setAttribute("aria-busy", "true");
    el.status.hidden = true;
  }

  // ---------- Tabs ----------

  function tabFromHash() {
    var h = location.hash.replace("#", "").toLowerCase();
    return h === "gta6" || h === "fivem" ? h : null;
  }

  function setTab(tab) {
    state.tab = tab;
    el.tabs.forEach(function (b) {
      var on = b.getAttribute("data-tab") === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (state.loaded) renderAll();
  }

  function setupControls() {
    el.tabs.forEach(function (b) {
      b.addEventListener("click", function () {
        var tab = b.getAttribute("data-tab");
        if (history.replaceState) history.replaceState(null, "", "#" + tab);
        else location.hash = tab;
        setTab(tab);
      });
    });
    window.addEventListener("hashchange", function () {
      var t = tabFromHash();
      if (t) setTab(t);
    });
    setTab(tabFromHash() || "fivem");

    el.search.addEventListener("input", function () {
      state.query = el.search.value;
      if (state.loaded) renderGrid();
    });

    el.sort.addEventListener("change", function () {
      state.sort = el.sort.value;
      if (state.loaded) renderGrid();
    });

    el.filters.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-framework]");
      if (!btn) return;
      state.framework = btn.getAttribute("data-framework");
      renderAll();
    });
  }

  // ---------- Boot ----------

  setupChrome();
  setupControls();
  renderSkeletons();

  loadScripts().then(function (scripts) {
    state.scripts = scripts;
    state.loaded = true;
    el.grid.removeAttribute("aria-busy");
    renderStats();
    renderAll();
  }).catch(function () {
    el.grid.innerHTML = "";
    el.grid.removeAttribute("aria-busy");
    showStatus("Couldn't load scripts from GitHub right now. You can browse everything on " +
      '<a href="' + PROFILE_URL + '" target="_blank" rel="noopener">my GitHub profile</a> instead.');
  });
})();
