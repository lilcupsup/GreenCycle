// Mobile menu
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
    if (nav.classList.contains("open")) {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }
  }));
}

async function ensureNav() {
  const me = await API.me();
  UI.setNavUser(me);
  return me;
}

function parseHash() {
  const h = location.hash || "#/cycles";
  const path = h.replace(/^#/, "");
  return path.split("/").filter(Boolean);
}

function guardAuth(me) {
  if (!me) {
    UI.toast("Требуется вход", "Пожалуйста, войдите, чтобы продолжить.");
    location.hash = "#/login";
    return false;
  }
  return true;
}

function guardAdmin(me) {
  if (!guardAuth(me)) return false;
  if (me.role !== "admin") {
    UI.toast("Нет доступа", "Эта страница доступна только администратору.");
    location.hash = "#/cycles";
    return false;
  }
  return true;
}

// ---------------- PAGES ----------------

async function pageCycles() {
  const me = await ensureNav();
  const cycles = await API.cycles();

  const content = `
    <div class="grid">
      <div>
        <div class="card card-pad" style="margin-bottom:14px">
          <div class="toolbar">
            <div>
              <div class="badge badge-soft">Каталог циклов</div>
              <div class="muted" style="margin-top:6px">
                Выберите цикл, изучите отчёты и статусы. Выплаты возможны только после подтверждённой продажи (B2B).
              </div>
              ${me?.role === "admin" ? `
                <div style="margin-top:10px">
                  <a class="btn btn-outline" href="#/admin">Админка</a>
                </div>
              ` : ""}
            </div>
            <a class="btn btn-outline" href="#/dashboard">${me ? "В кабинет" : "Войти"}</a>
          </div>

          <div class="hr"></div>

          <div class="row">
            <div class="field">
              <label class="muted small">Поиск</label>
              <input id="q" class="input" placeholder="Например: Aurora" />
            </div>
            <div class="field">
              <label class="muted small">Тип</label>
              <select id="type">
                <option value="">Все</option>
                <option value="indica">indica</option>
                <option value="sativa">sativa</option>
                <option value="hybrid">hybrid</option>
              </select>
            </div>
          </div>

          <div class="row" style="margin-top:10px">
            <div class="field">
              <label class="muted small">Статус</label>
              <select id="status">
                <option value="">Все</option>
                ${CYCLE_STATUSES.map(s => `<option value="${s}">${s}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label class="muted small">Сортировка</label>
              <select id="sort">
                <option value="status">по статусу</option>
                <option value="priceAsc">по цене (min ↑)</option>
                <option value="priceDesc">по цене (min ↓)</option>
              </select>
            </div>
          </div>
        </div>

        <div id="list" class="cards">
          ${cycles.map(UI.cycleCard).join("")}
        </div>
      </div>

      <aside class="card card-pad">
        <h3 class="card-title">Правовые рамки</h3>
        <div class="muted small">
          • Пользователь не владеет растением и не получает продукцию.<br/>
          • Проект не гарантирует доход.<br/>
          • Выплаты возможны только после фактической продажи (B2B).<br/>
          • Это не маркетплейс cannabis и не медицинский продукт.
        </div>

        <div class="hr"></div>

        <h3 class="card-title">Быстрые действия</h3>
        <button class="btn btn-primary" id="openHow" style="width:100%">Как это работает</button>
        <button class="btn btn-outline" id="openRisks" style="width:100%;margin-top:10px">Риски</button>
      </aside>
    </div>
  `;

  UI.mount(UI.pageShell({
    title: "Циклы GreenCycle",
    subtitle: "Каталог с фильтрами, деталями цикла, участием и кабинетом.",
    hero: true,
    contentHtml: content
  }));

  const q = document.getElementById("q");
  const type = document.getElementById("type");
  const status = document.getElementById("status");
  const sort = document.getElementById("sort");
  const list = document.getElementById("list");

  function apply() {
    const qq = (q.value || "").trim().toLowerCase();
    const t = type.value;
    const st = status.value;
    const so = sort.value;

    let items = [...cycles];

    if (qq) items = items.filter(c => c.name.toLowerCase().includes(qq));
    if (t) items = items.filter(c => c.type === t);
    if (st) items = items.filter(c => c.status === st);

    const statusOrder = Object.fromEntries(CYCLE_STATUSES.map((s,i)=>[s,i]));
    if (so === "status") items.sort((a,b) => statusOrder[a.status] - statusOrder[b.status]);
    if (so === "priceAsc") items.sort((a,b) => a.priceRange.min - b.priceRange.min);
    if (so === "priceDesc") items.sort((a,b) => b.priceRange.min - a.priceRange.min);

    list.innerHTML = items.map(UI.cycleCard).join("");
    wireQuickJoin();
  }

  [q, type, status, sort].forEach(el => el.addEventListener("input", apply));
  [type, status, sort].forEach(el => el.addEventListener("change", apply));

  function wireQuickJoin() {
    document.querySelectorAll("[data-quick-join]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const meNow = await API.me();
        if (!guardAuth(meNow)) return;
        const id = btn.getAttribute("data-quick-join");
        openJoinModal(id);
      });
    });
  }

  function openJoinModal(cycleId) {
    const cycle = cycles.find(c => c.id === cycleId);
    UI.openModal({
      title: "Участие в цикле",
      bodyHtml: `
        <div class="card card-pad" style="box-shadow:none;border:1px solid var(--border)">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div>
              <div class="badge badge-soft">Цикл</div>
              <div style="font-weight:900;font-size:1.1rem;margin-top:6px">${UI.escapeHtml(cycle.name)}</div>
              <div class="muted small">Статус: ${UI.escapeHtml(cycle.status)} • Тип: ${UI.escapeHtml(cycle.type)}</div>
            </div>
            <div class="badge badge-yellow">${UI.moneyEUR(cycle.priceRange.min)}–${UI.moneyEUR(cycle.priceRange.max)}</div>
          </div>

          <div class="hr"></div>

          <div class="field">
            <label class="muted small">Сумма участия (EUR)</label>
            <input id="joinAmount" class="input" type="number" min="1" step="1" value="${cycle.priceRange.min}" />
            <div class="muted small" style="margin-top:6px">
              Доходность не гарантируется. Выплата возможна только после фактической продажи продукции (B2B).
            </div>
          </div>
        </div>
      `,
      footHtml: `
        <button class="btn btn-outline" data-close>Отмена</button>
        <button class="btn btn-primary" id="confirmJoin">Подтвердить участие</button>
      `
    });

    document.getElementById("confirmJoin").addEventListener("click", async () => {
      try {
        const amount = Number(document.getElementById("joinAmount").value);
        await API.joinCycle({ cycleId, amountEUR: amount });
        UI.closeModal();
        UI.toast("Участие создано", "Смотрите статус и отчёты в кабинете.");
        location.hash = "#/dashboard";
      } catch (e) {
        UI.toast("Ошибка", e.message || "Не удалось выполнить действие.");
      }
    });
  }

  wireQuickJoin();

  document.getElementById("openHow").addEventListener("click", () => location.hash = "#/how");
  document.getElementById("openRisks").addEventListener("click", () => location.hash = "#/risks");
}

async function pageCycle(id) {
  const me = await ensureNav();
  const c = await API.cycleById(id);

  if (!c) {
    UI.mount(UI.pageShell({ title: "Цикл не найден", subtitle: "Проверьте ссылку.", contentHtml: `<a class="btn btn-outline" href="#/cycles">К каталогу</a>` }));
    return;
  }

  const canRequestPayout = (c.status === "sold" || c.status === "payout");

  const content = `
    <div class="grid">
      <div>
        <div class="card" style="overflow:hidden">
          <div class="media ${UI.escapeHtml(c.mediaClass)}" aria-hidden="true"></div>
          <div class="card-pad">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap">
              <div>
                <div class="badge badge-soft">Цикл</div>
                <h2 style="margin:10px 0 0;letter-spacing:-.02em">${UI.escapeHtml(c.name)}</h2>
                <div class="muted">Тип: <b>${UI.escapeHtml(c.type)}</b> • Срок: <b>${UI.escapeHtml(c.durationWeeks)} недель</b></div>
              </div>
              <div>
                <div class="badge badge-yellow">Статус: ${UI.escapeHtml(c.status)}</div>
                <div class="muted small" style="margin-top:8px">Диапазон: <b>${UI.moneyEUR(c.priceRange.min)}–${UI.moneyEUR(c.priceRange.max)}</b></div>
              </div>
            </div>

            ${UI.statusBar(c.status)}

            <div class="hr"></div>

            <h3 class="card-title">Описание</h3>
            <div class="muted">${UI.escapeHtml(c.description)}</div>

            <div class="hr"></div>

            <div class="actions">
              <button class="btn btn-primary" id="joinBtn">${me ? "Участвовать" : "Войти и участвовать"}</button>
              <a class="btn btn-outline" href="#/cycles">Назад к циклам</a>
              ${me?.role === "admin" ? `<a class="btn btn-outline" href="#/admin">Админка</a>` : ""}
            </div>

            <div class="note" style="margin-top:14px">
              <strong>Дисклеймер:</strong> пользователь не владеет растениями и не получает продукцию. Доходность не гарантируется.
              Выплаты возможны только после фактической продажи (B2B).
            </div>
          </div>
        </div>

        <div class="card card-pad" style="margin-top:14px">
          <h3 class="card-title">Отчёты по циклу</h3>
          ${c.reports?.length ? `
            <table class="table">
              <thead><tr><th>Дата</th><th>Документ</th><th>Комментарий</th></tr></thead>
              <tbody>
                ${c.reports.map(r => `
                  <tr>
                    <td>${UI.escapeHtml(r.date)}</td>
                    <td><b>${UI.escapeHtml(r.title)}</b></td>
                    <td class="muted">${UI.escapeHtml(r.note)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          ` : `<div class="muted">Пока нет отчётов.</div>`}
        </div>
      </div>

      <aside class="card card-pad">
        <h3 class="card-title">Потенциальная выплата</h3>
        <div class="muted small">
          Выплата становится доступной только после подтверждения <b>sold</b> (фактическая B2B-продажа).
          Сейчас: <b>${UI.escapeHtml(c.status)}</b>.
        </div>
        <div class="hr"></div>
        <div class="badge ${canRequestPayout ? "badge-yellow" : "badge-soft"}">
          ${canRequestPayout ? "Возможна подача на выплату" : "Пока недоступно"}
        </div>
        <div class="hr"></div>
        <a class="btn btn-outline" href="#/dashboard" style="width:100%">Открыть кабинет</a>
      </aside>
    </div>
  `;

  UI.mount(UI.pageShell({
    title: `Цикл: ${c.name}`,
    subtitle: "Детали, статусы, отчёты, участие. Без обещаний доходности.",
    contentHtml: content
  }));

  document.getElementById("joinBtn").addEventListener("click", async () => {
    const meNow = await API.me();
    if (!meNow) {
      location.hash = "#/login";
      return;
    }

    UI.openModal({
      title: "Участие в цикле",
      bodyHtml: `
        <div class="field">
          <label class="muted small">Сумма участия (EUR)</label>
          <input id="joinAmount" class="input" type="number" min="1" step="1" value="${c.priceRange.min}" />
          <div class="muted small" style="margin-top:6px">
            Доходность не гарантируется. Выплата возможна только после фактической продажи (B2B).
          </div>
        </div>
      `,
      footHtml: `
        <button class="btn btn-outline" data-close>Отмена</button>
        <button class="btn btn-primary" id="confirmJoin">Подтвердить</button>
      `
    });

    document.getElementById("confirmJoin").addEventListener("click", async () => {
      try {
        const amount = Number(document.getElementById("joinAmount").value);
        await API.joinCycle({ cycleId: id, amountEUR: amount });
        UI.closeModal();
        UI.toast("Участие создано", "Смотрите детали в кабинете.");
        location.hash = "#/dashboard";
      } catch (e) {
        UI.toast("Ошибка", e.message || "Не удалось выполнить действие.");
      }
    });
  });
}

async function pageLogin() {
  await ensureNav();

  const content = `
    <div class="grid">
      <div class="card card-pad">
        <h2 style="margin:0 0 6px;letter-spacing:-.02em">Вход</h2>
        <div class="muted small">Демо-авторизация (LocalStorage).</div>

        <div class="note" style="margin-top:12px">
          <strong>Админ-доступ:</strong> admin@greencycle.local / admin123
        </div>

        <div class="hr"></div>

        <div class="field">
          <label class="muted small">Email</label>
          <input id="email" class="input" type="email" placeholder="you@company.com" />
        </div>

        <div class="field" style="margin-top:10px">
          <label class="muted small">Пароль</label>
          <input id="pass" class="input" type="password" placeholder="••••••••" />
        </div>

        <div class="actions" style="margin-top:14px">
          <button class="btn btn-primary" id="signIn">Войти</button>
          <a class="btn btn-outline" href="#/signup">Создать аккаунт</a>
          <a class="btn btn-outline" href="#/cycles">К циклам</a>
        </div>
      </div>

      <aside class="card card-pad">
        <h3 class="card-title">Юридические дисклеймеры</h3>
        <div class="muted small">
          Пользователь не владеет растениями и не получает продукцию. Проект не гарантирует доход.
          Выплаты возможны только после фактической B2B-продажи. Это не маркетплейс cannabis и не медицинский продукт.
        </div>
      </aside>
    </div>
  `;

  UI.mount(UI.pageShell({
    title: "Войти в GreenCycle",
    subtitle: "Авторизация для участия, кабинета и админ-панели.",
    contentHtml: content
  }));

  document.getElementById("signIn").addEventListener("click", async () => {
    try {
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("pass").value;
      await API.signIn({ email, password });
      UI.toast("Успешный вход", "Открываю кабинет.");
      location.hash = "#/dashboard";
    } catch (e) {
      UI.toast("Ошибка входа", e.message || "Проверьте данные.");
    }
  });
}

async function pageSignUp() {
  await ensureNav();

  const content = `
    <div class="grid">
      <div class="card card-pad">
        <h2 style="margin:0 0 6px;letter-spacing:-.02em">Создать аккаунт</h2>
        <div class="muted small">Демо-регистрация (LocalStorage).</div>

        <div class="hr"></div>

        <div class="field">
          <label class="muted small">Имя и фамилия</label>
          <input id="name" class="input" placeholder="Alex Green" />
        </div>

        <div class="field" style="margin-top:10px">
          <label class="muted small">Email</label>
          <input id="email" class="input" type="email" placeholder="you@company.com" />
        </div>

        <div class="field" style="margin-top:10px">
          <label class="muted small">Пароль</label>
          <input id="pass" class="input" type="password" placeholder="••••••••" />
        </div>

        <div class="note" style="margin-top:14px">
          <strong>Важно:</strong> это не обещание доходности. Выплаты возможны только после подтверждённой продажи (B2B).
        </div>

        <div class="actions" style="margin-top:14px">
          <button class="btn btn-primary" id="signUp">Создать</button>
          <a class="btn btn-outline" href="#/login">Уже есть аккаунт</a>
        </div>
      </div>

      <aside class="card card-pad">
        <h3 class="card-title">Мини-KYC (мок)</h3>
        <div class="muted small">
          В кабинете можно нажать “Начать KYC” — статус станет “pending”.
          Это только демонстрация UX.
        </div>
      </aside>
    </div>
  `;

  UI.mount(UI.pageShell({
    title: "Регистрация",
    subtitle: "Создайте демо-аккаунт, чтобы участвовать в циклах и видеть кабинет.",
    contentHtml: content
  }));

  document.getElementById("signUp").addEventListener("click", async () => {
    try {
      const fullName = document.getElementById("name").value.trim();
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("pass").value;
      if (!fullName) throw new Error("Введите имя и фамилию.");
      if (!email) throw new Error("Введите email.");
      if (!password || password.length < 6) throw new Error("Пароль должен быть не короче 6 символов.");
      await API.signUp({ email, password, fullName });
      UI.toast("Аккаунт создан", "Открываю кабинет.");
      location.hash = "#/dashboard";
    } catch (e) {
      UI.toast("Ошибка", e.message || "Не удалось создать аккаунт.");
    }
  });
}

async function pageDashboard() {
  const me = await ensureNav();
  if (!guardAuth(me)) return;

  const cycles = await API.cycles();
  const parts = await API.myParticipations();

  const withCycle = parts.map(p => {
    const c = cycles.find(x => x.id === p.cycleId);
    const payoutEligible = (c?.status === "sold" || c?.status === "payout");
    return { p, c, payoutEligible };
  });

  const total = withCycle.reduce((sum, x) => sum + (x.p.amountEUR || 0), 0);
  const eligibleCount = withCycle.filter(x => x.payoutEligible).length;

  const kycLabel = me.kycStatus === "verified" ? "verified"
    : me.kycStatus === "pending" ? "pending"
    : "not_started";

  const content = `
    <div class="kpi" style="margin-bottom:14px">
      <div class="card"><div class="card-pad">
        <div class="muted small">Профиль</div>
        <div class="big">${UI.escapeHtml(me.fullName)}</div>
        <div class="muted small">${UI.escapeHtml(me.email)}</div>
      </div></div>
      <div class="card"><div class="card-pad">
        <div class="muted small">Сумма участия (EUR)</div>
        <div class="big">${UI.moneyEUR(total)}</div>
        <div class="muted small">Это не обещание результата</div>
      </div></div>
      <div class="card"><div class="card-pad">
        <div class="muted small">KYC статус</div>
        <div class="big">${UI.escapeHtml(kycLabel)}</div>
        <div class="muted small">Демо-статусы для UX</div>
      </div></div>
    </div>

    <div class="grid">
      <div class="card card-pad">
        <div class="toolbar">
          <h2 style="margin:0;letter-spacing:-.02em">Мои участия</h2>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <a class="btn btn-outline" href="#/cycles">Каталог циклов</a>
            ${me.role === "admin" ? `<a class="btn btn-outline" href="#/admin">Админка</a>` : ""}
            <button class="btn btn-danger" id="logout">Выйти</button>
          </div>
        </div>

        <div class="hr"></div>

        ${withCycle.length ? `
          <table class="table">
            <thead>
              <tr>
                <th>Цикл</th>
                <th>Статус</th>
                <th>Сумма</th>
                <th>Выплата</th>
              </tr>
            </thead>
            <tbody>
              ${withCycle.map(({p,c,payoutEligible}) => `
                <tr>
                  <td>
                    <b>${UI.escapeHtml(c?.name ?? "—")}</b><br/>
                    <a class="muted small" href="#/cycle/${UI.escapeHtml(c?.id ?? "")}">Открыть цикл</a>
                  </td>
                  <td>
                    <span class="badge ${payoutEligible ? "badge-yellow" : "badge-soft"}">${UI.escapeHtml(c?.status ?? "—")}</span>
                  </td>
                  <td><b>${UI.moneyEUR(p.amountEUR)}</b></td>
                  <td>
                    ${payoutEligible ? `
                      <button class="btn btn-primary" data-payout="${UI.escapeHtml(p.id)}">Запросить</button>
                    ` : `<span class="muted small">Недоступно до sold</span>`}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
          <div class="muted small" style="margin-top:10px">
            Доступность выплаты определяется статусом цикла и фактом продажи. Доходность не гарантируется.
          </div>
        ` : `
          <div class="muted">Пока нет участий. Перейдите в каталог и выберите цикл.</div>
        `}
      </div>

      <aside class="card card-pad">
        <h3 class="card-title">KYC (мок-функция)</h3>
        <div class="muted small">
          Для демонстрации UX вы можете изменить статус KYC.
        </div>
        <div class="actions" style="margin-top:12px">
          <button class="btn btn-outline" id="kycStart" style="width:100%">Начать KYC (pending)</button>
          <button class="btn btn-outline" id="kycVerify" style="width:100%">Отметить как verified</button>
        </div>

        <div class="hr"></div>

        <h3 class="card-title">Напоминание</h3>
        <div class="note">
          <strong>Важно:</strong> пользователь не владеет растениями и не получает продукцию.
          Выплаты возможны только после фактической продажи (B2B).
        </div>

        <div class="hr"></div>
        <div class="badge badge-soft">Выплат доступно: ${eligibleCount}</div>
      </aside>
    </div>
  `;

  UI.mount(UI.pageShell({
    title: "Кабинет",
    subtitle: "Участия, статусы, отчёты и запрос выплаты (доступно только после sold).",
    contentHtml: content
  }));

  document.getElementById("logout").addEventListener("click", async () => {
    await API.signOut();
    UI.toast("Вы вышли", "До встречи.");
    location.hash = "#/cycles";
  });

  document.querySelectorAll("[data-payout]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-payout");
      try {
        btn.setAttribute("disabled", "true");
        await API.requestPayout(id);
        UI.toast("Запрос отправлен", "Статус обновлён (демо).");
        location.hash = "#/dashboard";
      } catch (e) {
        UI.toast("Нельзя запросить", e.message || "Недоступно.");
      } finally {
        btn.removeAttribute("disabled");
      }
    });
  });

  document.getElementById("kycStart").addEventListener("click", async () => {
    try {
      await API.updateKyc("pending");
      UI.toast("KYC обновлён", "Статус: pending");
      location.hash = "#/dashboard";
    } catch (e) {
      UI.toast("Ошибка", e.message || "Не удалось.");
    }
  });
  document.getElementById("kycVerify").addEventListener("click", async () => {
    try {
      await API.updateKyc("verified");
      UI.toast("KYC обновлён", "Статус: verified");
      location.hash = "#/dashboard";
    } catch (e) {
      UI.toast("Ошибка", e.message || "Не удалось.");
    }
  });
}

// ----------- ADMIN PAGE -----------
async function pageAdmin() {
  const me = await ensureNav();
  if (!guardAdmin(me)) return;

  const cycles = await API.cycles();
  const parts = await API.participationsAll();

  const content = `
    <div class="grid">
      <div class="card card-pad">
        <div class="toolbar">
          <div>
            <div class="badge badge-soft">Admin</div>
            <h2 style="margin:8px 0 0;letter-spacing:-.02em">Управление циклами</h2>
            <div class="muted small">Редактирование циклов, статусов, отчётов и выплат (демо).</div>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <a class="btn btn-outline" href="#/cycles">Каталог</a>
            <a class="btn btn-outline" href="#/dashboard">Кабинет</a>
          </div>
        </div>

        <div class="hr"></div>

        <div class="row">
          <div class="field">
            <label class="muted small">Новый цикл — название</label>
            <input id="newName" class="input" placeholder="например: Emerald Prime" />
          </div>
          <div class="field">
            <label class="muted small">Тип</label>
            <select id="newType">
              <option value="hybrid">hybrid</option>
              <option value="indica">indica</option>
              <option value="sativa">sativa</option>
            </select>
          </div>
        </div>

        <div class="row" style="margin-top:10px">
          <div class="field">
            <label class="muted small">Цена min (EUR)</label>
            <input id="newMin" class="input" type="number" value="1200" min="1" step="1" />
          </div>
          <div class="field">
            <label class="muted small">Цена max (EUR)</label>
            <input id="newMax" class="input" type="number" value="1700" min="1" step="1" />
          </div>
        </div>

        <div class="row" style="margin-top:10px">
          <div class="field">
            <label class="muted small">Длительность (недели)</label>
            <input id="newDur" class="input" value="10–12" />
          </div>
          <div class="field">
            <label class="muted small">Статус</label>
            <select id="newStatus">
              ${CYCLE_STATUSES.map(s => `<option value="${s}">${s}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="field" style="margin-top:10px">
          <label class="muted small">Описание</label>
          <textarea id="newDesc" class="input" rows="3" placeholder="Коротко и комплаенс-аккуратно..."></textarea>
        </div>

        <div class="actions" style="margin-top:12px">
          <button class="btn btn-primary" id="createCycle">Создать цикл</button>
        </div>

        <div class="hr"></div>

        <h3 class="card-title">Список циклов</h3>
        <div class="muted small" style="margin-bottom:10px">Нажмите “Редактировать” для изменения полей и добавления отчёта.</div>

        <table class="table">
          <thead>
            <tr>
              <th>Цикл</th>
              <th>Статус</th>
              <th>Цены</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            ${cycles.map(c => `
              <tr>
                <td>
                  <b>${UI.escapeHtml(c.name)}</b><br/>
                  <span class="muted small">${UI.escapeHtml(c.type)} • ${UI.escapeHtml(c.durationWeeks)} недель</span>
                </td>
                <td><span class="badge badge-yellow">${UI.escapeHtml(c.status)}</span></td>
                <td><b>${UI.moneyEUR(c.priceRange.min)}–${UI.moneyEUR(c.priceRange.max)}</b></td>
                <td>
                  <button class="btn btn-outline" data-edit="${UI.escapeHtml(c.id)}">Редактировать</button>
                  <button class="btn btn-outline" data-open="${UI.escapeHtml(c.id)}">Открыть</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <aside class="card card-pad">
        <h3 class="card-title">Участия и выплаты</h3>
        <div class="muted small">
          Выплаты можно делать доступными только когда цикл в статусе <b>sold</b> или <b>payout</b>.
          Затем можно отметить участие как <b>paid</b> (симуляция).
        </div>

        <div class="hr"></div>

        <div class="field">
          <label class="muted small">Выберите цикл</label>
          <select id="payCycle">
            ${cycles.map(c => `<option value="${c.id}">${UI.escapeHtml(c.name)} (${c.status})</option>`).join("")}
          </select>
        </div>

        <div class="actions" style="margin-top:10px">
          <button class="btn btn-primary" id="enablePayouts" style="width:100%">Сделать выплаты доступными</button>
        </div>

        <div class="hr"></div>

        <div id="partsBox" class="muted small">Выберите цикл, чтобы увидеть участия.</div>
      </aside>
    </div>
  `;

  UI.mount(UI.pageShell({
    title: "Админ-панель",
    subtitle: "Управление циклами, статусами, отчётами и выплатами (frontend-only MVP).",
    contentHtml: content
  }));

  // Create cycle
  document.getElementById("createCycle").addEventListener("click", async () => {
    try {
      const payload = {
        name: document.getElementById("newName").value,
        type: document.getElementById("newType").value,
        min: document.getElementById("newMin").value,
        max: document.getElementById("newMax").value,
        durationWeeks: document.getElementById("newDur").value,
        status: document.getElementById("newStatus").value,
        description: document.getElementById("newDesc").value,
        mediaClass: "m1",
      };
      await API.adminCreateCycle(payload);
      UI.toast("Цикл создан", "Обновляю список.");
      location.hash = "#/admin";
    } catch (e) {
      UI.toast("Ошибка", e.message || "Не удалось создать цикл.");
    }
  });

  // Edit / Open
  document.querySelectorAll("[data-open]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-open");
      location.hash = `#/cycle/${id}`;
    });
  });

  document.querySelectorAll("[data-edit]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-edit");
      const c = await API.cycleById(id);
      if (!c) return;

      UI.openModal({
        title: "Редактировать цикл",
        bodyHtml: `
          <div class="row">
            <div class="field">
              <label class="muted small">Название</label>
              <input id="eName" class="input" value="${UI.escapeHtml(c.name)}" />
            </div>
            <div class="field">
              <label class="muted small">Тип</label>
              <select id="eType">
                ${["indica","sativa","hybrid"].map(t => `<option value="${t}" ${t===c.type?"selected":""}>${t}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="row" style="margin-top:10px">
            <div class="field">
              <label class="muted small">Длительность</label>
              <input id="eDur" class="input" value="${UI.escapeHtml(c.durationWeeks)}" />
            </div>
            <div class="field">
              <label class="muted small">Статус</label>
              <select id="eStatus">
                ${CYCLE_STATUSES.map(s => `<option value="${s}" ${s===c.status?"selected":""}>${s}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="row" style="margin-top:10px">
            <div class="field">
              <label class="muted small">Цена min</label>
              <input id="eMin" class="input" type="number" value="${c.priceRange.min}" />
            </div>
            <div class="field">
              <label class="muted small">Цена max</label>
              <input id="eMax" class="input" type="number" value="${c.priceRange.max}" />
            </div>
          </div>

          <div class="field" style="margin-top:10px">
            <label class="muted small">Описание</label>
            <textarea id="eDesc" class="input" rows="3">${UI.escapeHtml(c.description)}</textarea>
          </div>

          <div class="hr"></div>

          <h3 class="card-title">Добавить отчёт</h3>
          <div class="row">
            <div class="field">
              <label class="muted small">Дата</label>
              <input id="rDate" class="input" type="date" />
            </div>
            <div class="field">
              <label class="muted small">Заголовок</label>
              <input id="rTitle" class="input" placeholder="например: Lab results published" />
            </div>
          </div>
          <div class="field" style="margin-top:10px">
            <label class="muted small">Комментарий</label>
            <textarea id="rNote" class="input" rows="2" placeholder="Коротко и нейтрально..."></textarea>
          </div>
        `,
        footHtml: `
          <button class="btn btn-outline" data-close>Закрыть</button>
          <button class="btn btn-outline" id="addReport">Добавить отчёт</button>
          <button class="btn btn-primary" id="saveCycle">Сохранить</button>
        `
      });

      document.getElementById("saveCycle").addEventListener("click", async () => {
        try {
          await API.adminUpdateCycle(id, {
            name: document.getElementById("eName").value,
            type: document.getElementById("eType").value,
            durationWeeks: document.getElementById("eDur").value,
            status: document.getElementById("eStatus").value,
            min: document.getElementById("eMin").value,
            max: document.getElementById("eMax").value,
            description: document.getElementById("eDesc").value,
          });
          UI.closeModal();
          UI.toast("Сохранено", "Цикл обновлён.");
          location.hash = "#/admin";
        } catch (e) {
          UI.toast("Ошибка", e.message || "Не удалось сохранить.");
        }
      });

      document.getElementById("addReport").addEventListener("click", async () => {
        try {
          const date = document.getElementById("rDate").value;
          const title = document.getElementById("rTitle").value.trim();
          const note = document.getElementById("rNote").value.trim();
          if (!date) throw new Error("Укажите дату.");
          if (!title) throw new Error("Укажите заголовок.");
          await API.adminAddReport(id, { date, title, note });
          UI.toast("Отчёт добавлен", "Он появится в карточке цикла.");
          // не закрываем модалку, чтобы можно было добавить ещё
        } catch (e) {
          UI.toast("Ошибка", e.message || "Не удалось добавить отчёт.");
        }
      });
    });
  });

  // Payout tools
  const payCycle = document.getElementById("payCycle");
  const partsBox = document.getElementById("partsBox");

  function renderParts() {
    const id = payCycle.value;
    const cycleParts = parts.filter(p => p.cycleId === id);

    if (!cycleParts.length) {
      partsBox.innerHTML = `<div class="muted small">Участий нет.</div>`;
      return;
    }

    partsBox.innerHTML = `
      <table class="table" style="margin-top:10px">
        <thead>
          <tr><th>Участие</th><th>Сумма</th><th>Статус</th><th></th></tr>
        </thead>
        <tbody>
          ${cycleParts.map(p => `
            <tr>
              <td class="muted small">${UI.escapeHtml(p.id)}</td>
              <td><b>${UI.moneyEUR(p.amountEUR)}</b></td>
              <td><span class="badge ${p.payoutStatus==="paid" ? "badge-soft" : "badge-yellow"}">${UI.escapeHtml(p.payoutStatus)}</span></td>
              <td>
                ${p.payoutStatus === "paid" ? `<span class="muted small">—</span>` : `
                  <button class="btn btn-outline" data-paid="${UI.escapeHtml(p.id)}">Отметить paid</button>
                `}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;

    partsBox.querySelectorAll("[data-paid]").forEach(btn => {
      btn.addEventListener("click", async () => {
        try {
          const pid = btn.getAttribute("data-paid");
          await API.adminMarkPaid(pid);
          UI.toast("Готово", "Отмечено как paid (демо).");
          location.hash = "#/admin";
        } catch (e) {
          UI.toast("Ошибка", e.message || "Не удалось.");
        }
      });
    });
  }

  payCycle.addEventListener("change", renderParts);
  renderParts();

  document.getElementById("enablePayouts").addEventListener("click", async () => {
    try {
      await API.adminEnablePayoutsForCycle(payCycle.value);
      UI.toast("Ок", "Выплаты сделаны доступными для участий этого цикла.");
      location.hash = "#/admin";
    } catch (e) {
      UI.toast("Ошибка", e.message || "Не удалось.");
    }
  });
}

async function pageStatic(title, blocks) {
  await ensureNav();
  const content = `
    <div class="card card-pad">
      ${blocks}
      <div class="hr"></div>
      <a class="btn btn-outline" href="#/cycles">К циклам</a>
    </div>
  `;
  UI.mount(UI.pageShell({ title, subtitle: "", contentHtml: content }));
}

async function router() {
  const parts = parseHash();
  const [r1, r2] = parts;

  if (!r1 || r1 === "cycles") return pageCycles();
  if (r1 === "cycle") return pageCycle(r2);
  if (r1 === "login") return pageLogin();
  if (r1 === "signup") return pageSignUp();
  if (r1 === "dashboard") return pageDashboard();
  if (r1 === "admin") return pageAdmin();

  if (r1 === "how") {
    return pageStatic("Как это работает", `
      <h3 style="margin-top:0">Процесс</h3>
      <ol>
        <li><b>Выбор цикла</b> и параметров (виртуально).</li>
        <li><b>Финансирование</b> операционного цикла лицензированной компании.</li>
        <li><b>Выращивание и сбор</b> с контролем и документированием.</li>
        <li><b>B2B-продажа</b> продукции в рамках лицензий.</li>
        <li><b>Выплата</b> возможна только после фактической продажи (sold).</li>
      </ol>
      <div class="note"><strong>Важно:</strong> пользователь не владеет растениями и не получает продукцию.</div>
    `);
  }

  if (r1 === "transparency") {
    return pageStatic("Прозрачность", `
      <h3 style="margin-top:0">Что отображается в продукте</h3>
      <ul>
        <li>Лицензированное производство (в реальном продукте — документы/выписки).</li>
        <li>Отчёты по этапам: planted → growing → harvested → sold → payout.</li>
        <li>Подтверждение фактической продажи (B2B) как условие доступности выплаты.</li>
      </ul>
    `);
  }

  if (r1 === "risks") {
    return pageStatic("Риски", `
      <ul>
        <li>Нет гарантированной доходности.</li>
        <li>Доход зависит от урожая и рынка.</li>
        <li>Возможны задержки или отсутствие выплат.</li>
        <li>Это коммерческий риск.</li>
      </ul>
    `);
  }

  UI.mount(UI.pageShell({
    title: "Страница не найдена",
    subtitle: "Проверьте ссылку.",
    contentHtml: `<a class="btn btn-outline" href="#/cycles">К каталогу</a>`
  }));
}

window.addEventListener("hashchange", router);
router();
