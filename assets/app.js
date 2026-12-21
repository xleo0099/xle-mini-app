(() => {
  const tg = window.Telegram?.WebApp;
  try { tg?.ready(); tg?.expand(); } catch (_) {}
  const $ = id => document.getElementById(id);
  let toastTimer;
  function toast(message) {
    const el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  }
  function formatDate(value) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("ru-RU", { day:"numeric", month:"long", year:"numeric" });
  }
  function daysUntil(value) {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    const days = Math.ceil((d.getTime() - Date.now()) / 86400000);
    return days < 0 ? "Истекла" : days + " дн.";
  }
  function hideLoadingScreen() {
    $("loadingScreen")?.classList.add("is-hidden");
  }
  async function loadAccount() {
    try {
      const initData = tg?.initData || "";
      if (!initData) {
        $("activityText").textContent = "Откройте кабинет через Telegram, чтобы загрузить данные аккаунта.";
        return;
      }
      const controller = new AbortController();
      const requestTimer = setTimeout(() => controller.abort(), 10000);
      let response;
      try {
        response = await fetch("/api/me", {
          headers: { "X-Telegram-Init-Data": initData },
          signal: controller.signal
        });
      } finally {
        clearTimeout(requestTimer);
      }
      if (!response.ok) throw new Error("API недоступен или авторизация не прошла");
      const data = await response.json();
      if (data.support_username) document.body.dataset.support = data.support_username;
      $("userName").innerHTML = escapeHtml(data.user?.first_name || "Пользователь") + " <span>›</span>";
      const sub = data.subscription;
      if (sub && sub.status === "active") {
        $("planName").textContent = sub.plan || "Активная подписка";
        $("planShort").textContent = sub.plan || "Активна";
        $("planDescription").textContent = sub.expires_at ? "Действует до " + formatDate(sub.expires_at) : "Подписка активна";
        $("daysLeft").textContent = daysUntil(sub.expires_at);
        $("connectionStatus").textContent = "Подписка активна";
        $("activityText").textContent = "Подписка XLE активна";
      } else {
        $("planName").textContent = "Пока нет подписки";
        $("planShort").textContent = "Не активна";
        $("planDescription").textContent = "Выберите подходящий план XLE";
        $("daysLeft").textContent = "—";
        $("connectionStatus").textContent = "Нет подписки";
        $("activityText").textContent = "Активная подписка не найдена";
      }
    } catch (_) {
      $("activityText").textContent = "Данные аккаунта пока недоступны: API ещё не опубликован.";
    } finally {
      hideLoadingScreen();
    }
  }
  function openSupport() {
    const username = document.body.dataset.support || "xle_support";
    if (tg?.openTelegramLink) tg.openTelegramLink("https://t.me/" + username);
    else window.open("https://t.me/" + username, "_blank", "noopener");
  }
  $("plansBtn")?.addEventListener("click", () => $("balanceSection")?.scrollIntoView({ behavior:"smooth", block:"center" }));
  $("paymentBtn")?.addEventListener("click", () => toast("Оплата пока не подключена. Баланс будет доступен после интеграции платёжной системы."));
  $("copyLinkBtn")?.addEventListener("click", () => toast("Персональная ссылка появится после подключения VPN-системы."));
  $("serversBtn")?.addEventListener("click", () => {
    $("serverPill")?.scrollIntoView({ behavior:"smooth", block:"center" });
    toast("Список локаций появится после подключения VPN-серверов.");
  });
  $("instructionBtn")?.addEventListener("click", () => toast("Инструкции для Happ и v2rayTun добавим в следующий этап."));
  $("devicesBtn")?.addEventListener("click", () => toast("Управление устройствами будет связано с системой VPN-ключей."));
  $("supportBtn")?.addEventListener("click", openSupport);
  $("writeSupport")?.addEventListener("click", openSupport);
  $("profileBtn")?.addEventListener("click", () => $("welcome")?.scrollIntoView({ behavior:"smooth" }));
  document.querySelectorAll(".bottom-nav button").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".bottom-nav button").forEach(item => item.classList.toggle("active", item === button));
      const tab = button.dataset.tab;
      const targets = { home: document.querySelector(".welcome"), payment: $("balanceSection"), servers: $("serverPill"), profile: document.querySelector(".welcome") };
      targets[tab]?.scrollIntoView({ behavior:"smooth", block:"center" });
      if (tab === "servers") toast("Серверные локации появятся после подключения VPN-инфраструктуры.");
      if (tab === "payment") toast("Платёжный модуль ещё не подключён.");
    });
  });
  loadAccount();
})();