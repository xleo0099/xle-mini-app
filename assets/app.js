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
      if ($("paymentBalance")) $("paymentBalance").textContent = $("balanceValue").textContent;
      const firstName = data.user?.first_name || "";
      const lastName = data.user?.last_name || "";
      const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
      $("userName").textContent = fullName || "Пользователь";
      const sub = data.subscription;
      if (sub && sub.status === "active") {
        $("planName").textContent = sub.plan || "Активная подписка";
        $("connectionStatus").classList.remove("inactive");
        $("connectionStatus").classList.add("active");
        $("planDescription").textContent = sub.expires_at ? "Действует до " + formatDate(sub.expires_at) : "Подписка активна";
        $("daysLeft").textContent = daysUntil(sub.expires_at);
        $("connectionStatus").textContent = "Активна";
        $("activityText").textContent = "Подписка XLE активна";
        $("planSelect").value = "";
      } else {
        $("planName").textContent = "Нет активной подписки";
        $("planDescription").textContent = "Выберите тариф для оформления подписки.";
        $("daysLeft").textContent = "—";
        $("connectionStatus").textContent = "Не активна";
        $("connectionStatus").classList.remove("active");
        $("connectionStatus").classList.add("inactive");
        $("activityText").textContent = "Активная подписка не найдена";
      }
    } catch (_) {
      $("activityText").textContent = "Данные аккаунта пока недоступны: API ещё не опубликован.";
    }
  }
  function openSupport() {
    const username = document.body.dataset.support || "xle_support";
    if (tg?.openTelegramLink) tg.openTelegramLink("https://t.me/" + username);
    else window.open("https://t.me/" + username, "_blank", "noopener");
  }
  $("plansBtn")?.addEventListener("click", () => $("balanceSection")?.scrollIntoView({ behavior:"smooth", block:"center" }));
  $("planSelect")?.addEventListener("change", event => {
    const months = event.target.value;
    if (!months) {
      $("planDescription").textContent = "Выберите тариф для оформления подписки.";
      return;
    }
    const monthLabel = months === "1" ? "месяц" : months === "3" ? "3 месяца" : months === "6" ? "6 месяцев" : "12 месяцев";
    $("planDescription").textContent = "Выбран тариф: " + monthLabel + ". Оформление подключим на следующем этапе.";
  });
  function showPage(page) {
    const pages = { home:"homePage", payment:"paymentPage", servers:"serversPage", instruction:"instructionPage" };
    Object.entries(pages).forEach(([key, id]) => {
      const element = $(id);
      if (element) element.hidden = key !== page;
    });
    document.querySelectorAll(".bottom-nav button").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.tab));
  });
  loadAccount();
})();