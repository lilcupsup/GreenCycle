const GC_KEYS = {
  session: "gc_session",
  users: "gc_users",
  participations: "gc_participations",
  cycles: "gc_cycles",
};

const CYCLE_STATUSES = ["planted", "growing", "harvested", "sold", "payout"];

const SEED_CYCLES = [
  {
    id: "c1",
    name: "Green Aurora",
    type: "hybrid",
    durationWeeks: "10–12",
    priceRange: { min: 1400, max: 1900, currency: "EUR" },
    status: "growing",
    mediaClass: "m1",
    description:
      "Цикл с фокусом на стабильность процессов и отчётность. Реализация — только через B2B-каналы лицензированной компании.",
    reports: [
      { date: "2026-01-10", title: "Planted report", note: "Старт цикла подтверждён документально." },
      { date: "2026-01-28", title: "Growing report", note: "Фаза роста: контроль параметров, журналирование." },
    ],
  },
  {
    id: "c2",
    name: "Silver Field",
    type: "indica",
    durationWeeks: "9–11",
    priceRange: { min: 1250, max: 1700, currency: "EUR" },
    status: "planted",
    mediaClass: "m2",
    description:
      "Короткий цикл. Отчёты включают статусы этапов и подтверждения комплаенса. Выплаты возможны только после фактической продажи.",
    reports: [{ date: "2026-02-02", title: "Cycle opened", note: "Открыт набор участия." }],
  },
  {
    id: "c3",
    name: "Sunleaf",
    type: "sativa",
    durationWeeks: "11–13",
    priceRange: { min: 1500, max: 2100, currency: "EUR" },
    status: "harvested",
    mediaClass: "m3",
    description:
      "Цикл на стадии после сбора. Ожидается B2B-сделка. Доходность не гарантируется — зависит от фактической продажи и рынка.",
    reports: [
      { date: "2025-12-18", title: "Harvest report", note: "Сбор завершён, результаты тестирования в приложении." },
    ],
  },
];

// Helpers
function gcLoad(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function gcSave(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function seedIfNeeded() {
  const users = gcLoad(GC_KEYS.users, []);
  const parts = gcLoad(GC_KEYS.participations, []);
  const cycles = gcLoad(GC_KEYS.cycles, null);

  if (!Array.isArray(users)) gcSave(GC_KEYS.users, []);
  if (!Array.isArray(parts)) gcSave(GC_KEYS.participations, []);

  // Seed cycles to local storage once
  if (!Array.isArray(cycles)) gcSave(GC_KEYS.cycles, SEED_CYCLES);

  // Seed admin user once
  const u = gcLoad(GC_KEYS.users, []);
  const hasAdmin = u.some(x => x.role === "admin");
  if (!hasAdmin) {
    u.push({
      id: "u_admin",
      email: "admin@greencycle.local",
      password: "admin123", // demo only
      fullName: "GreenCycle Admin",
      role: "admin",
      createdAt: new Date().toISOString(),
      kycStatus: "verified",
    });
    gcSave(GC_KEYS.users, u);
  }
}
seedIfNeeded();

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

const API = {
  // Cycles now come from localStorage
  cycles: async () => clone(gcLoad(GC_KEYS.cycles, SEED_CYCLES)),

  cycleById: async (id) => {
    const cycles = gcLoad(GC_KEYS.cycles, SEED_CYCLES);
    return clone(cycles.find(c => c.id === id) ?? null);
  },

  session: () => gcLoad(GC_KEYS.session, null),

  signUp: async ({ email, password, fullName }) => {
    const users = gcLoad(GC_KEYS.users, []);
    const exists = users.some((u) => u.email.toLowerCase() === email.toLowerCase());
    if (exists) throw new Error("Пользователь с таким email уже существует.");

    const user = {
      id: "u_" + Math.random().toString(16).slice(2),
      email,
      password, // demo only
      fullName,
      createdAt: new Date().toISOString(),
      kycStatus: "not_started",
      role: "user",
    };
    users.push(user);
    gcSave(GC_KEYS.users, users);

    const session = { userId: user.id };
    gcSave(GC_KEYS.session, session);
    return { user };
  },

  signIn: async ({ email, password }) => {
    const users = gcLoad(GC_KEYS.users, []);
    const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user || user.password !== password) throw new Error("Неверный email или пароль.");

    const session = { userId: user.id };
    gcSave(GC_KEYS.session, session);
    return { user };
  },

  signOut: async () => {
    localStorage.removeItem(GC_KEYS.session);
    return true;
  },

  me: async () => {
    const s = API.session();
    if (!s?.userId) return null;
    const users = gcLoad(GC_KEYS.users, []);
    return users.find((u) => u.id === s.userId) ?? null;
  },

  updateKyc: async (status) => {
    const me = await API.me();
    if (!me) throw new Error("Нужна авторизация.");
    const users = gcLoad(GC_KEYS.users, []);
    const idx = users.findIndex((u) => u.id === me.id);
    users[idx].kycStatus = status;
    gcSave(GC_KEYS.users, users);
    return users[idx];
  },

  myParticipations: async () => {
    const me = await API.me();
    if (!me) return [];
    const parts = gcLoad(GC_KEYS.participations, []);
    return parts.filter((p) => p.userId === me.id);
  },

  // For admin cycle overview
  participationsAll: async () => clone(gcLoad(GC_KEYS.participations, [])),

  joinCycle: async ({ cycleId, amountEUR }) => {
    const me = await API.me();
    if (!me) throw new Error("Нужна авторизация.");
    if (!Number.isFinite(amountEUR) || amountEUR <= 0) throw new Error("Некорректная сумма участия.");

    const cycles = gcLoad(GC_KEYS.cycles, SEED_CYCLES);
    const cycle = cycles.find((c) => c.id === cycleId);
    if (!cycle) throw new Error("Цикл не найден.");

    const parts = gcLoad(GC_KEYS.participations, []);
    const p = {
      id: "p_" + Math.random().toString(16).slice(2),
      userId: me.id,
      cycleId,
      amountEUR: Math.round(amountEUR),
      createdAt: new Date().toISOString(),
      payoutStatus: "not_available", // not_available | available | requested | paid
      payoutRequestedAt: null,
      paidAt: null,
    };
    parts.push(p);
    gcSave(GC_KEYS.participations, parts);
    return p;
  },

  requestPayout: async (participationId) => {
    const me = await API.me();
    if (!me) throw new Error("Нужна авторизация.");

    const parts = gcLoad(GC_KEYS.participations, []);
    const idx = parts.findIndex((p) => p.id === participationId && p.userId === me.id);
    if (idx < 0) throw new Error("Участие не найдено.");

    const cycles = gcLoad(GC_KEYS.cycles, SEED_CYCLES);
    const cycle = cycles.find((c) => c.id === parts[idx].cycleId);
    if (!cycle) throw new Error("Цикл не найден.");

    if (cycle.status !== "sold" && cycle.status !== "payout") {
      throw new Error("Выплата недоступна: продажа ещё не подтверждена.");
    }

    // Make payout available first (admin can do it in bulk too)
    if (parts[idx].payoutStatus === "not_available") parts[idx].payoutStatus = "available";
    parts[idx].payoutStatus = "requested";
    parts[idx].payoutRequestedAt = new Date().toISOString();
    gcSave(GC_KEYS.participations, parts);
    return parts[idx];
  },

  // --- ADMIN ---
  requireAdmin: async () => {
    const me = await API.me();
    if (!me) throw new Error("Нужна авторизация.");
    if (me.role !== "admin") throw new Error("Недостаточно прав.");
    return me;
  },

  adminCreateCycle: async (payload) => {
    await API.requireAdmin();
    const cycles = gcLoad(GC_KEYS.cycles, SEED_CYCLES);

    const id = "c_" + Math.random().toString(16).slice(2);
    const cycle = {
      id,
      name: payload.name?.trim() || "New Cycle",
      type: payload.type || "hybrid",
      durationWeeks: payload.durationWeeks || "10–12",
      priceRange: {
        min: Number(payload.min) || 1000,
        max: Number(payload.max) || 1500,
        currency: "EUR"
      },
      status: payload.status || "planted",
      mediaClass: payload.mediaClass || "m1",
      description: payload.description?.trim() || "",
      reports: [],
    };

    cycles.push(cycle);
    gcSave(GC_KEYS.cycles, cycles);
    return clone(cycle);
  },

  adminUpdateCycle: async (cycleId, patch) => {
    await API.requireAdmin();
    const cycles = gcLoad(GC_KEYS.cycles, SEED_CYCLES);
    const idx = cycles.findIndex(c => c.id === cycleId);
    if (idx < 0) throw new Error("Цикл не найден.");

    const c = cycles[idx];
    if (patch.name != null) c.name = String(patch.name).trim();
    if (patch.type != null) c.type = patch.type;
    if (patch.durationWeeks != null) c.durationWeeks = String(patch.durationWeeks).trim();
    if (patch.min != null) c.priceRange.min = Number(patch.min);
    if (patch.max != null) c.priceRange.max = Number(patch.max);
    if (patch.status != null) c.status = patch.status;
    if (patch.mediaClass != null) c.mediaClass = patch.mediaClass;
    if (patch.description != null) c.description = String(patch.description);

    gcSave(GC_KEYS.cycles, cycles);
    return clone(cycles[idx]);
  },

  adminAddReport: async (cycleId, report) => {
    await API.requireAdmin();
    const cycles = gcLoad(GC_KEYS.cycles, SEED_CYCLES);
    const idx = cycles.findIndex(c => c.id === cycleId);
    if (idx < 0) throw new Error("Цикл не найден.");

    cycles[idx].reports = cycles[idx].reports || [];
    cycles[idx].reports.unshift({
      date: report.date,
      title: report.title,
      note: report.note,
    });

    gcSave(GC_KEYS.cycles, cycles);
    return clone(cycles[idx]);
  },

  // When cycle becomes sold/payout you may bulk-enable payouts
  adminEnablePayoutsForCycle: async (cycleId) => {
    await API.requireAdmin();
    const cycles = gcLoad(GC_KEYS.cycles, SEED_CYCLES);
    const c = cycles.find(x => x.id === cycleId);
    if (!c) throw new Error("Цикл не найден.");
    if (c.status !== "sold" && c.status !== "payout") throw new Error("Нельзя: статус должен быть sold или payout.");

    const parts = gcLoad(GC_KEYS.participations, []);
    for (const p of parts) {
      if (p.cycleId === cycleId && p.payoutStatus === "not_available") {
        p.payoutStatus = "available";
      }
    }
    gcSave(GC_KEYS.participations, parts);
    return true;
  },

  adminMarkPaid: async (participationId) => {
    await API.requireAdmin();
    const parts = gcLoad(GC_KEYS.participations, []);
    const idx = parts.findIndex(p => p.id === participationId);
    if (idx < 0) throw new Error("Участие не найдено.");

    // You can mark as paid only if requested or available (demo rule)
    if (!["requested", "available"].includes(parts[idx].payoutStatus)) {
      throw new Error("Нельзя отметить paid: сначала доступность/запрос.");
    }

    parts[idx].payoutStatus = "paid";
    parts[idx].paidAt = new Date().toISOString();
    gcSave(GC_KEYS.participations, parts);
    return clone(parts[idx]);
  },
};
