// ========================================================
// CONTRÔLEUR DES ONGLETS HORIZONTAUX (tabs.html)
// Avec réorganisation fluide par appui long & persistance
// ========================================================
(function () {
  "use strict";

  const STORAGE_KEY = "meteo_active_tab_horizontal";
  const TABS_ORDER_KEY = "meteo_tabs_order_v2";
  const mobileMediaQuery = window.matchMedia ? window.matchMedia("(max-width: 700px)") : null;
  const isMobileViewport = () => Boolean(mobileMediaQuery && mobileMediaQuery.matches);

  document.addEventListener("DOMContentLoaded", () => {
    const tabsNav = document.getElementById("horizontalTabsNav") || document.querySelector(".horizontal-tabs-nav");
    const panels = {
      meteociel: document.getElementById("meteocielCitySection"),
      ecmwf: document.getElementById("ecmwfSection"),
      arome: document.getElementById("aromeSection"),
      romma: document.getElementById("rommaSection"),
      meteoblue: document.getElementById("meteoblueSection"),
      webcams: document.getElementById("webcamsSection"),
      parcours: document.getElementById("parcoursSection")
    };

    const METEOTRACE_URL = "http://127.0.0.1:8765";
    const DEFAULT_OFFLINE_STATUS = "Démarre MétéoTrace en un clic : il reste actif 30 minutes puis s'éteint tout seul.";
    let parcoursPollTimer = null;

    function stopParcoursPolling() {
      if (parcoursPollTimer) {
        clearTimeout(parcoursPollTimer);
        parcoursPollTimer = null;
      }
      const launchBtn = document.getElementById("parcoursLaunchBtn");
      if (launchBtn) launchBtn.classList.remove("launching");
    }

    async function checkAndLoadParcoursIframe(forceReload = false) {
      const iframe = document.getElementById("parcoursIframe");
      const offlineBox = document.getElementById("parcoursOfflineBox");
      if (!iframe || !offlineBox) return false;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const resp = await fetch(`${METEOTRACE_URL}/api/health`, {
          signal: controller.signal,
          cache: "no-store"
        });
        clearTimeout(timer);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        stopParcoursPolling();
        offlineBox.style.display = "none";
        iframe.style.display = "block";
        if (forceReload || !iframe.src || iframe.src === "about:blank") {
          iframe.src = METEOTRACE_URL;
        }
        return true;
      } catch (_) {
        clearTimeout(timer);
        iframe.style.display = "none";
        offlineBox.style.display = "flex";
        return false;
      }
    }

    function startParcoursLaunchPolling() {
      stopParcoursPolling();
      const statusEl = document.getElementById("parcoursOfflineStatus");
      const launchBtn = document.getElementById("parcoursLaunchBtn");
      if (statusEl) statusEl.textContent = "Démarrage de MétéoTrace en cours…";
      if (launchBtn) launchBtn.classList.add("launching");

      let attempts = 0;
      const MAX_ATTEMPTS = 30; // 15 s (30 x 500 ms)

      async function poll() {
        attempts += 1;
        const ok = await checkAndLoadParcoursIframe(false);
        if (ok) return;
        if (attempts >= MAX_ATTEMPTS) {
          stopParcoursPolling();
          if (statusEl) {
            statusEl.textContent = "Le serveur n'a pas encore répondu. Si le navigateur a affiché une demande d'autorisation, accepte-la puis clique sur Réessayer.";
          }
          return;
        }
        parcoursPollTimer = setTimeout(poll, 500);
      }

      parcoursPollTimer = setTimeout(poll, 500);
    }

    // 1. Restauration de l'ordre personnalisé des onglets
    function restoreTabsOrder() {
      if (!tabsNav) return;
      try {
        const savedOrder = JSON.parse(localStorage.getItem(TABS_ORDER_KEY));
        if (Array.isArray(savedOrder) && savedOrder.length > 0) {
          const btnMap = {};
          tabsNav.querySelectorAll(".tab-nav-btn").forEach(btn => {
            if (btn.dataset.tab) btnMap[btn.dataset.tab] = btn;
          });
          savedOrder.forEach(tabKey => {
            if (btnMap[tabKey]) {
              tabsNav.appendChild(btnMap[tabKey]);
              delete btnMap[tabKey];
            }
          });
          Object.values(btnMap).forEach(btn => tabsNav.appendChild(btn));
        }
      } catch (err) {
        console.warn("Erreur restauration ordre des onglets:", err);
      }
    }

    restoreTabsOrder();

    let tabButtons = document.querySelectorAll(".tab-nav-btn");

    function saveTabsOrder() {
      if (!tabsNav) return;
      try {
        const order = Array.from(tabsNav.querySelectorAll(".tab-nav-btn"))
          .map(btn => btn.dataset.tab)
          .filter(Boolean);
        localStorage.setItem(TABS_ORDER_KEY, JSON.stringify(order));
      } catch (err) {
        console.warn("Erreur sauvegarde ordre onglets:", err);
      }
    }

    function refreshComponents(tabKey) {
      if (typeof window.refreshMeteoComponents === "function") {
        window.refreshMeteoComponents(tabKey);
      }
    }

    function switchTab(tabKey, userInitiated = false) {
      if (!panels[tabKey] || (tabKey === "parcours" && isMobileViewport())) {
        tabKey = "meteociel";
      }

      document.documentElement.dataset.activeTab = tabKey;
      document.body.dataset.activeTab = tabKey;

      tabButtons = document.querySelectorAll(".tab-nav-btn");

      // Mise à jour de l'état actif des boutons
      tabButtons.forEach(btn => {
        const isActive = btn.dataset.tab === tabKey;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-selected", isActive ? "true" : "false");
        if (isActive && userInitiated) {
          try {
            btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
          } catch (_) {}
          try {
            window.scrollTo({ top: 0, behavior: "instant" });
          } catch (_) {}
        }
      });

      // Affichage du panneau correspondant et masquage des autres
      Object.entries(panels).forEach(([key, panel]) => {
        if (!panel) return;
        const isActive = key === tabKey;
        if (isActive) {
          panel.classList.add("active-tab-panel");
          panel.classList.remove("collapsed");
          panel.style.display = "block";
          const body = panel.querySelector(".accordion-body");
          if (body) {
            body.classList.remove("collapsed");
            body.style.display = "block";
          }
          const header = panel.querySelector(".accordion-header");
          if (header) {
            header.classList.remove("collapsed");
            header.setAttribute("aria-expanded", "true");
          }
        } else {
          panel.classList.remove("active-tab-panel");
          panel.style.display = "none";
        }
      });

      // Rafraîchissement ciblé de l'onglet actif en une passe RAF
      requestAnimationFrame(() => refreshComponents(tabKey));

      try {
        localStorage.setItem(STORAGE_KEY, tabKey);
      } catch (_) {}

      // Rafraîchissement intelligent de l'onglet actif si sélectionné par l'utilisateur
      if (tabKey === "parcours") {
        const statusEl = document.getElementById("parcoursOfflineStatus");
        if (statusEl && !parcoursPollTimer) statusEl.textContent = DEFAULT_OFFLINE_STATUS;
        checkAndLoadParcoursIframe(false);
      } else {
        stopParcoursPolling();
        if (userInitiated && typeof window.refreshActiveTab === "function") {
          window.refreshActiveTab(false);
        }
      }
    }

    // ========================================================
    // DOUBLE-CLIC SUR UN ONGLET -> SITE OFFICIEL
    // APPUI LONG SUR UN ONGLET -> POP-UP DE RÉORGANISATION
    // ========================================================
    const TAB_LINK_IDS = {
      meteociel: "meteocielExtLink",
      ecmwf: "yrLink",
      arome: "meteofranceLink",
      romma: "rommaExtLink",
      meteoblue: "meteoblueExtLink",
      webcams: "webcamsExtLink",
      parcours: "parcoursExtLink"
    };

    function getTabExternalUrl(tabKey) {
      if (tabKey === "arome") {
        const link = document.getElementById("meteofranceLink");
        if (link && link.href && link.href.includes("meteofrance.com")) {
          return link.href;
        }
        return "https://meteofrance.com/";
      }
      const link = document.getElementById(TAB_LINK_IDS[tabKey]);
      return link && link.href ? link.href : null;
    }

    async function openExternalTab(tabKey) {
      if (!tabKey) return;
      if (tabKey === "arome") {
        if (typeof window.getMeteofranceTargetUrlAsync === "function") {
          try {
            const url = await window.getMeteofranceTargetUrlAsync();
            if (url) {
              window.open(url, "_blank");
              return;
            }
          } catch (_) {}
        }
      }
      const url = getTabExternalUrl(tabKey);
      if (url) {
        window.open(url, "_blank");
      }
    }

    const LONG_PRESS_MS = 500;
    const DOUBLE_TAP_MS = 500;
    let longPressTimer = null;
    let pressStartX = 0;
    let pressStartY = 0;
    let suppressClick = false;
    let lastTapKey = null;
    let lastTapTime = 0;

    function initTabInteractions() {
      if (!tabsNav) return;

      tabsNav.querySelectorAll("img").forEach(img => {
        img.setAttribute("draggable", "false");
        img.addEventListener("dragstart", (e) => e.preventDefault());
      });

      tabsNav.querySelectorAll(".tab-nav-btn").forEach(btn => {
        btn.setAttribute("draggable", "false");
        btn.addEventListener("dragstart", (e) => e.preventDefault());
        btn.addEventListener("contextmenu", (e) => e.preventDefault());
        btn.addEventListener("pointerdown", onPointerDown);
      });

      function clearPress() {
        clearTimeout(longPressTimer);
        longPressTimer = null;
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", clearPress);
        window.removeEventListener("pointercancel", clearPress);
      }

      function onPointerDown(e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        pressStartX = e.clientX;
        pressStartY = e.clientY;
        suppressClick = false;
        clearPress();
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("pointerup", clearPress);
        window.addEventListener("pointercancel", clearPress);
        longPressTimer = setTimeout(() => {
          clearPress();
          suppressClick = true;
          if (navigator.vibrate) {
            try { navigator.vibrate(20); } catch (_) {}
          }
          openReorderPopup();
        }, LONG_PRESS_MS);
      }

      function onPointerMove(e) {
        // Défilement horizontal de la barre -> pas d'appui long
        if (Math.abs(e.clientX - pressStartX) > 10 || Math.abs(e.clientY - pressStartY) > 10) {
          clearPress();
        }
      }

      // Clic : changer d'onglet • Double-clic (ou double tap) : ouvrir le site officiel
      tabsNav.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-nav-btn");
        if (!btn) return;
        if (suppressClick) {
          suppressClick = false;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        const key = btn.dataset.tab;
        const now = Date.now();
        if (lastTapKey === key && now - lastTapTime < DOUBLE_TAP_MS) {
          lastTapKey = null;
          lastTapTime = 0;
          openExternalTab(key);
          return;
        }
        lastTapKey = key;
        lastTapTime = now;
        switchTab(key, true);
      });

      // Double-clic direct à la souris sur PC
      tabsNav.addEventListener("dblclick", (e) => {
        const btn = e.target.closest(".tab-nav-btn");
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        lastTapKey = null;
        lastTapTime = 0;
        openExternalTab(btn.dataset.tab);
      });
    }

    // Pop-up de réorganisation des onglets
    function openReorderPopup() {
      if (!tabsNav || document.querySelector(".tabs-reorder-overlay")) return;

      const overlay = document.createElement("div");
      overlay.className = "tabs-reorder-overlay";
      overlay.innerHTML = `
        <div class="tabs-reorder-dialog" role="dialog" aria-modal="true" aria-label="Réorganiser les onglets">
          <div class="tabs-reorder-header">
            <span>Réorganiser les onglets</span>
            <button type="button" class="tabs-reorder-close" aria-label="Fermer">✕</button>
          </div>
          <ul class="tabs-reorder-list"></ul>
          <button type="button" class="tabs-reorder-done">Terminé</button>
        </div>
      `;
      const list = overlay.querySelector(".tabs-reorder-list");

      function renderList(movedKey) {
        const btns = Array.from(tabsNav.querySelectorAll(".tab-nav-btn"))
          .filter(btn => !(isMobileViewport() && btn.dataset.tab === "parcours"));
        list.innerHTML = "";
        btns.forEach((btn, idx) => {
          const img = btn.querySelector("img");
          const label = btn.querySelector("span");
          const li = document.createElement("li");
          li.className = "tabs-reorder-item" + (btn.dataset.tab === movedKey ? " just-moved" : "");
          li.innerHTML = `
            <img src="${img ? img.getAttribute("src") : ""}" alt="">
            <span class="tabs-reorder-name">${label ? label.textContent : btn.dataset.tab}</span>
            <button type="button" class="tabs-reorder-move" data-dir="-1" aria-label="Monter" ${idx === 0 ? "disabled" : ""}>▲</button>
            <button type="button" class="tabs-reorder-move" data-dir="1" aria-label="Descendre" ${idx === btns.length - 1 ? "disabled" : ""}>▼</button>
          `;
          li.querySelectorAll(".tabs-reorder-move").forEach(mv => {
            mv.addEventListener("click", () => {
              const dir = parseInt(mv.dataset.dir, 10);
              const all = Array.from(tabsNav.querySelectorAll(".tab-nav-btn"))
                .filter(b => !(isMobileViewport() && b.dataset.tab === "parcours"));
              const i = all.indexOf(btn);
              const j = i + dir;
              if (j < 0 || j >= all.length) return;
              if (dir < 0) tabsNav.insertBefore(btn, all[j]);
              else tabsNav.insertBefore(btn, all[j].nextSibling);
              saveTabsOrder();
              renderList(btn.dataset.tab);
            });
          });
          list.appendChild(li);
        });
      }

      function close() {
        document.removeEventListener("keydown", onKey);
        overlay.remove();
        const active = tabsNav.querySelector(".tab-nav-btn.active");
        if (active) {
          try { active.scrollIntoView({ block: "nearest", inline: "center" }); } catch (_) {}
        }
      }

      function onKey(e) {
        if (e.key === "Escape") close();
      }

      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) close();
      });
      overlay.querySelector(".tabs-reorder-close").addEventListener("click", close);
      overlay.querySelector(".tabs-reorder-done").addEventListener("click", close);
      document.addEventListener("keydown", onKey);

      renderList(null);
      document.body.appendChild(overlay);
    }

    initTabInteractions();

    const parcoursLaunchBtn = document.getElementById("parcoursLaunchBtn");
    if (parcoursLaunchBtn) {
      parcoursLaunchBtn.addEventListener("click", () => {
        // Ne pas appeler preventDefault() : laisse le navigateur ouvrir meteotrace://start
        startParcoursLaunchPolling();
      });
    }
    const parcoursRetryBtn = document.getElementById("parcoursRetryBtn");
    if (parcoursRetryBtn) {
      parcoursRetryBtn.addEventListener("click", () => {
        stopParcoursPolling();
        checkAndLoadParcoursIframe(true);
      });
    }
    const parcoursReloadBtn = document.getElementById("parcoursReloadBtn");
    if (parcoursReloadBtn) {
      parcoursReloadBtn.addEventListener("click", () => checkAndLoadParcoursIframe(true));
    }

    // Empêcher le clic sur les en-têtes d'accords dans la vue par onglet de replier le contenu
    document.querySelectorAll(".tabs-view .module-section .accordion-header").forEach(h => {
      h.addEventListener("click", (e) => {
        if (e.target.closest("a") || e.target.closest("button")) return;
        e.stopImmediatePropagation();
      }, true);
    });

    if (mobileMediaQuery && typeof mobileMediaQuery.addEventListener === "function") {
      mobileMediaQuery.addEventListener("change", (e) => {
        if (e.matches && document.body.dataset.activeTab === "parcours") {
          switchTab("meteociel", false);
        }
      });
    }

    // Chargement de l'onglet par défaut (ou dernier mémorisé)
    let initialTab = "meteociel";
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && panels[saved] && !(saved === "parcours" && isMobileViewport())) {
        initialTab = saved;
      }
    } catch (_) {}

    switchTab(initialTab, false);
  });
})();