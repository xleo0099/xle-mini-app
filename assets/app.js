(() => {
  const tg = window.Telegram?.WebApp;
  try {
    tg?.ready();
    tg?.expand();
  } catch (_) {}

  const $ = id => document.getElementById(id);
  const API_BASE_URL = String(window.XLE_API_BASE_URL || "").replace(/\/+$/, "");
  let toastTimer;

  function toast(message) {
    const el = $("toast");
    if (!el) return;

    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
  }

  function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleDateString("ru-RU", {
          day: "numeric",
          month: "long",
          year: "numeric"
        });
  }

  function daysUntil(value) {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    const days = Math.ceil((date.getTime() - Date.now()) / 86400000);
    return days < 0 ? "Истекла" : days + " дн.";
  }

  function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
  }

  async function loadAccount() {
    const activity = $("activityText");
    const initData = tg?.initData || "";

    if (!initData) {
      setText(
        "activityText",
        "Откройте кабинет через Telegram, чтобы загрузить данные аккаунта."
      );
      return;
    }

    // GitHub Pages is a static host. The backend must have its own HTTPS address.
    if (!API_BASE_URL && location.hostname.endsWith("github.io")) {
      setText(
        "activityText",
        "Данные аккаунта пока недоступны: адрес API ещё не настроен."
      );
      return;
    }

    try {
      const controller = new AbortController();
      const requestTimer = setTimeout(() => controller.abort(), 10000);
      let response;

      try {
        const apiUrl = API_BASE_URL
          ? API_BASE_URL + "/api/me"
          : "/api/me";

        response = await fetch(apiUrl, {
          method: "GET",
          headers: {
            "X-Telegram-Init-Data": initData
          },
          signal: controller.signal
        });
      } finally {
        clearTimeout(requestTimer);
      }

      if (!response.ok) {
        throw new Error("API request failed: " + response.status);
      }

      const data = await response.json();

      if (data.support_username) {
        document.body.dataset.support = String(data.support_username).replace(/^@/, "");
      }

      const telegramUser = tg?.initDataUnsafe?.user || {};
      const firstName = data.user?.first_name || telegramUser.first_name || "";
      const lastName = data.user?.last_name || telegramUser.last_name || "";
      const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();

      setText("userName", fullName || "Пользователь");

      const balance = Number.isFinite(Number(data.balance))
        ? Number(data.balance)
        : Number(data.balance_minor || 0) / 100;

      const formattedBalance = balance.toLocaleString("ru-RU", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
      }) + " ₽";

      setText("balanceValue", formattedBalance);
      setText("paymentBalance", formattedBalance);

      const deviceCount = Number(data.device_count || 0);
      setText("deviceCount", Number.isFinite(deviceCount) ? String(deviceCount) : "0");

      const subscription = data.subscription;

      if (subscription && subscription.status === "active") {
        setText("planName", subscription.plan || "Активная подписка");
        setText("connectionStatus", "Активна");
        setText(
          "planDescription",
          subscription.expires_at
            ? "Действует до " + formatDate(subscription.expires_at)
            : "Подписка активна"
        );
        setText("daysLeft", daysUntil(subscription.expires_at));
        setText("activityText", "Подписка XLE активна");

        $("connectionStatus")?.classList.remove("inactive");
        $("connectionStatus")?.classList.add("active");

        if ($("planSelect")) $("planSelect").value = "";
      } else {
        setText("planName", "Нет активной подписки");
        setText("planDescription", "Выберите тариф для оформления подписки.");
        setText("daysLeft", "—");
        setText("connectionStatus", "Не активна");
        setText("activityText", "Активная подписка не найдена");

        $("connectionStatus")?.classList.remove("active");
        $("connectionStatus")?.classList.add("inactive");
      }

      if (data.subscription_url) {
        setText("subscriptionLink", data.subscription_url);
      } else {
        setText(
          "subscriptionLink",
          "Ссылка появится после оформления подписки"
        );
      }
    } catch (error) {
      setText(
        "activityText",
        "Не удалось загрузить данные аккаунта. Проверьте доступность API."
      );
    }
  }

  function openSupport() {
    const username = document.body.dataset.support || "xle_support";
    const url = "https://t.me/" + username;

    if (tg?.openTelegramLink) {
      tg.openTelegramLink(url);
    } else {
      window.open(url, "_blank", "noopener");
    }
  }

  const pageHistory = [];
  let currentPage = "home";

  function showPage(page, remember = true) {
    const pages = {
      home: "homePage",
      payment: "paymentPage",
      servers: "serversPage",
      instruction: "instructionPage"
    };

    if (!pages[page]) page = "home";
    if (page === currentPage) return;

    if (remember) pageHistory.push(currentPage);
    currentPage = page;

    Object.entries(pages).forEach(([key, id]) => {
      const element = $(id);
      if (element) element.hidden = key !== page;
    });

    document.querySelectorAll(".bottom-nav button").forEach(button => {
      button.classList.toggle("active", button.dataset.tab === page);
    });

    const backButton = $("backBtn");
    if (backButton) backButton.hidden = page === "home";

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goBack() {
    const previousPage = pageHistory.pop() || "home";
    showPage(previousPage, false);
  }

  $("backBtn")?.addEventListener("click", goBack);

  // Bottom navigation
  document.querySelectorAll(".bottom-nav button[data-tab]").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.tab));
  });

  // Main page actions
  $("renewBtn")?.addEventListener("click", () => showPage("payment"));
  $("howToConnectBtn")?.addEventListener("click", () => showPage("instruction"));
  $("paymentBtn")?.addEventListener("click", () => showPage("payment"));
  $("devicesBtn")?.addEventListener("click", () => {
    showPage("home");
    const deviceCard = $("deviceCount")?.closest(".stat");
    deviceCard?.scrollIntoView({ behavior: "smooth", block: "center" });
    deviceCard?.classList.add("device-highlight");
    setTimeout(() => deviceCard?.classList.remove("device-highlight"), 1200);
  });

  $("serversBtn")?.addEventListener("click", () => showPage("servers"));
  $("instructionBtn")?.addEventListener("click", () => showPage("instruction"));

  $("writeSupport")?.addEventListener("click", openSupport);

  $("paymentPageBtn")?.addEventListener("click", () => {
    toast("Приём платежей пока не подключён.");
  });

  $("planSelect")?.addEventListener("change", event => {
    const months = event.target.value;

    if (!months) {
      setText(
        "planDescription",
        "Выберите тариф для оформления подписки."
      );
      return;
    }

    const labels = {
      "1": "1 месяц",
      "3": "3 месяца",
      "6": "6 месяцев",
      "12": "12 месяцев"
    };

    setText(
      "planDescription",
      "Выбран тариф: " + (labels[months] || months + " месяцев") +
      ". Оформление подключим на следующем этапе."
    );
  });

  loadAccount();
})();
