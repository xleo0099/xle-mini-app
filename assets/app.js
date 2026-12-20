(() => {
  const tg = window.Telegram?.WebApp;
  try { tg?.ready(); tg?.expand(); } catch (_) {}
  const $ = (id) => document.getElementById(id);
  let toastTimer;
  function toast(message) {
    const el = $("toast"); el.textContent = message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
  function daysUntil(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    const days = Math.ceil((date.getTime() - Date.now()) / 86400000);
    return days < 0 ? "Истекла" : `${days} дн.`;
  }
  async function loadAccount() {
    const initData = tg?.initData || "";
    if (!initData) {
      $("activityText").textContent = "Откройте кабинет через Telegram, чтобы увидеть данные аккаунта.";
      return;
    }
    try {
      const response = await fetch(`/api/me?initData=${encodeURIComponent(initData)}`);
      if (!response.ok) throw new Error("auth");
      const data = await response.json();
      if (data.support_username) document.body.dataset.support = data.support_username;
      const firstName = data.user?.first_name || "Пользователь";
      $("userName").innerHTML = `${escapeHtml(firstName)} <span>›</span>`;
      const sub = data.subscription;
      if (sub && sub.status === "active") {
        $("planName").textContent = sub.plan || "Активная подписка";
        $("planShort").textContent = sub.plan || "Активна";
        $("planDescription").textContent = sub.expires_at ? `Действует до ${formatDate(sub.expires_at)}` : "Подписка активна";
        $("daysLeft").textContent = daysUntil(sub.expires_at);
        $("connectionStatus").textContent = "Подписка активна";
        $("activityText").textContent = "Ваша подписка XLE активна";
      } else {
        $("planName").textContent = "Пока нет подписки";
        $("planShort").textContent = "Не активна";
        $("planDescription").textContent = "Выберите подходящий план XLE";
        $("daysLeft").textContent = "—";
        $("connectionStatus").textContent = "Нет подписки";
        $("activityText").textContent = "Активная подписка не найдена";
      }
    } catch (_) {
      $("activityText").textContent = "Не удалось загрузить аккаунт. Попробуйте открыть приложение ещё раз.";
      toast("Не удалось загрузить данные аккаунта");
    }
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function formatDate(value) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("ru-RU", {day:"numeric",month:"long",year:"numeric"});
  }
  $("connectBtn").addEventListener("click", () => toast("Подключение к VPN-серверу ещё не интегрировано в MVP."));
  $("plansBtn").addEventListener("click", () => toast("Выбор тарифа и приём оплаты будут подключены отдельно."));
  $("serversBtn").addEventListener("click", () => toast("Каталог серверов появится после подключения VPN-инфраструктуры."));
  $("instructionBtn").addEventListener("click", () => toast("Инструкция по подключению будет добавлена после интеграции сервера."));
  $("paymentBtn").addEventListener("click", () => toast("Платёжный модуль пока не подключён."));
  $("supportBtn").addEventListener("click", openSupport);
  $("writeSupport").addEventListener("click", openSupport);
  $("profileBtn").addEventListener("click", () => toast("Данные профиля загружаются из Telegram."));
  function openSupport() {
    const username = document.body.dataset.support || "xle_support";
    if (tg?.openTelegramLink) tg.openTelegramLink(`https://t.me/${username}`);
    else window.open(`https://t.me/${username}`, "_blank");
  }
  document.querySelectorAll(".bottom-nav button").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".bottom-nav button").forEach(b => b.classList.remove("active"));
      button.classList.add("active");
      const tab = button.dataset.tab;
      if (tab !== "home") toast(({payment:"Раздел оплаты пока в разработке.",servers:"Список серверов появится после интеграции.",profile:"Профиль Telegram используется для входа."})[tab]);
    });
  });
  loadAccount();
})();
