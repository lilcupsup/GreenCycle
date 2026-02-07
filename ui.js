const UI = (() => {
  const app = document.getElementById("app");
  const toasts = document.getElementById("toasts");
  const modal = document.getElementById("modal");
  const modalBody = document.getElementById("modalBody");
  const modalFoot = document.getElementById("modalFoot");
  const navAuth = document.getElementById("nav-auth");

  function moneyEUR(n) {
    try {
      return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
    } catch {
      return `€${n}`;
    }
  }

  function toast(title, desc) {
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<div class="t">${escapeHtml(title)}</div><div class="d">${escapeHtml(desc ?? "")}</div>`;
    toasts.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(4px)";
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function setNavUser(user) {
    if (!navAuth) return;
    if (user) {
      navAuth.textContent = "Кабинет";
      navAuth.href = "#/dashboard";
      navAuth.classList.add("btn");
      navAuth.classList.add("btn-ghost");
    } else {
      navAuth.textContent = "Войти";
      navAuth.href = "#/login";
      navAuth.className = "btn btn-ghost";
    }
  }

  function openModal({ title, bodyHtml, footHtml }) {
    document.getElementById("modalTitle").textContent = title || "Детали";
    modalBody.innerHTML = bodyHtml || "";
    modalFoot.innerHTML = footHtml || "";
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    modalBody.innerHTML = "";
    modalFoot.innerHTML = "";
  }

  modal.addEventListener("click", (e) => {
    const t = e.target;
    if (t && t.hasAttribute("data-close")) closeModal();
  });

  function pageShell({ title, subtitle, hero = false, contentHtml }) {
    return `
      <section class="page">
        <div class="container">
          ${hero ? `
            <div class="hero">
              <div class="card-pad">
                <div class="badge badge-soft">Легально • Прозрачно • B2B</div>
                <h1 class="h1" style="margin-top:10px">${escapeHtml(title)}</h1>
                ${subtitle ? `<p class="lead">${escapeHtml(subtitle)}</p>` : ""}
                <div class="notes">
                  <div class="note"><strong>Важно:</strong> пользователь не владеет растениями и не получает продукцию.</div>
                  <div class="note"><strong>Без обещаний:</strong> доходность не гарантируется. Выплаты возможны только после фактической продажи (B2B).</div>
                </div>
              </div>
            </div>
          ` : `
            <div class="card card-pad" style="margin-bottom:14px">
              <h1 class="h1" style="font-size:1.7rem">${escapeHtml(title)}</h1>
              ${subtitle ? `<p class="muted" style="margin:8px 0 0">${escapeHtml(subtitle)}</p>` : ""}
            </div>
          `}
          ${contentHtml ?? ""}
        </div>
      </section>
    `;
  }

  function statusBar(status) {
    const s = CYCLE_STATUSES;
    const idx = s.indexOf(status);
    return `
      <div class="status-bar">
        ${s.map((x, i) => {
          const cls = i < idx ? "done" : i === idx ? "current" : "";
          return `<div class="status-item ${cls}">${escapeHtml(x)}</div>`;
        }).join("")}
      </div>
    `;
  }

  function cycleCard(cycle) {
    const pr = cycle.priceRange;
    return `
      <article class="card cycle">
        <div class="media ${escapeHtml(cycle.mediaClass || "m1")}" aria-hidden="true"></div>
        <div class="cycle-body">
          <div class="cycle-top">
            <h3 class="cycle-name">${escapeHtml(cycle.name)}</h3>
            <span class="pill">${escapeHtml(cycle.type)}</span>
          </div>
          <div class="meta">
            <div><span class="muted">Срок цикла:</span> <b>${escapeHtml(cycle.durationWeeks)} недель</b></div>
            <div><span class="muted">Диапазон цен:</span> <span class="price">${moneyEUR(pr.min)}–${moneyEUR(pr.max)}</span></div>
          </div>
          <div class="actions">
            <a class="btn btn-outline" href="#/cycle/${escapeHtml(cycle.id)}">Открыть</a>
            <button class="btn btn-primary" data-quick-join="${escapeHtml(cycle.id)}">Участвовать</button>
          </div>
          <div style="margin-top:10px">
            <span class="badge badge-yellow">Статус: ${escapeHtml(cycle.status)}</span>
          </div>
        </div>
      </article>
    `;
  }

  function mount(html) {
    app.innerHTML = html;
  }

  return {
    mount,
    pageShell,
    statusBar,
    cycleCard,
    toast,
    openModal,
    closeModal,
    escapeHtml,
    moneyEUR,
    setNavUser,
  };
})();
