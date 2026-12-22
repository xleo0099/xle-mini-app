(() => {
  const tg = window.Telegram?.WebApp;

  try {
    tg?.ready();
    tg?.expand();
  } catch (_) {}

  const $ = id => document.getElementById(id);

  const API_BASE_URL = String(
    window.XLE_API_BASE_URL || ""
  ).replace(/\/+$/, "");

  let toastTimer;
  let currentPricing = null;

  const priceFormatter = new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: 0
  });

  function toast(message) {
    const el = $("toast");
    if (!el) return;

    el.textContent = message;
    el.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(
      () => el.classList.remove("show"),
      2800
    );
  }

  function formatMoney(value) {
    return priceFormatter.format(Number(value) || 0) + " ₽";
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

    const days = Math.ceil(
      (date.getTime() - Date.now()) / 86400000
    );

    return days < 0 ? "Истекла" : days + " дн.";
  }

  function setText(id, value) {
    const element = $(id);

    if (element) {
      element.textContent = value;
    }
  }

  function getInitData() {
    return tg?.initData || "";
  }

  function getApiUrl(path) {
    return API_BASE_URL
      ? API_BASE_URL + path
      : path;
  }

  async function apiGet(path) {
    const initData = getInitData();

    if (!initData) {
      throw new Error("telegram_auth_required");
    }

    const response = await fetch(getApiUrl(path), {
      method: "GET",
      headers: {
        "X-Telegram-Init-Data": initData
      }
    });

    let data;

    try {
      data = await response.json();
    } catch (_) {
      throw new Error("invalid_server_response");
    }

    if (!response.ok) {
      throw new Error(
        data.error || "api_request_failed"
      );
    }

    return data;
  }

  async function loadAccount() {
    const initData = getInitData();
    const telegramProfile = tg?.initDataUnsafe?.user || {};
    const telegramDisplayName = [
      telegramProfile.first_name,
      telegramProfile.last_name
    ].filter(Boolean).join(" ").trim();

    setText("userName", telegramDisplayName || " ");

    if (!initData) {
      setText(
        "activityText",
        "Откройте кабинет через Telegram, чтобы загрузить данные аккаунта."
      );
      return;
    }

    if (
      !API_BASE_URL &&
      location.hostname.endsWith("github.io")
    ) {
      setText(
        "activityText",
        "Данные аккаунта пока недоступны: адрес API ещё не настроен."
      );
      return;
    }

    try {
      const data = await apiGet("/api/me");

      if (data.support_username) {
        document.body.dataset.support = String(
          data.support_username
        ).replace(/^@/, "");
      }

      const telegramUser =
        tg?.initDataUnsafe?.user || {};

      const firstName =
        telegramUser.first_name ||
        data.user?.first_name ||
        data.user?.full_name ||
        "";

      const lastName =
        telegramUser.last_name || "";

      const fullName = [
        firstName,
        lastName
      ].filter(Boolean).join(" ").trim();

      setText(
        "userName",
        fullName || " "
      );

      const balance = Number.isFinite(
        Number(data.balance)
      )
        ? Number(data.balance)
        : Number(data.balance_minor || 0) / 100;

      const formattedBalance =
        balance.toLocaleString("ru-RU", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2
        }) + " ₽";

      setText("balanceValue", formattedBalance);
      setText("paymentBalance", formattedBalance);

      const deviceCount = Number(
        data.device_count || 0
      );

      setText("deviceCount", String(deviceCount));

      const subscription = data.subscription || null;
      const expiryValue = subscription?.expires_at || subscription?.ends_at || null;
      const expiryDate = expiryValue ? formatDate(expiryValue) : "—";
      const subscriptionStatus = String(subscription?.status || "").toLowerCase();
      const expiredByDate = expiryValue && new Date(expiryValue).getTime() <= Date.now();
      const isActive = subscriptionStatus === "active" && !expiredByDate;
      const hasExpired = Boolean(subscription) && (
        subscriptionStatus === "expired" ||
        subscriptionStatus === "inactive" ||
        expiredByDate
      );

      const rawPlan = subscription?.plan_name || subscription?.name || subscription?.plan || subscription?.plan_code || "";
      const planLabels = {
        basic: "Базовый",
        base: "Базовый",
        standard: "Базовый",
        test_30: "Тестовый тариф"
      };
      const planName = rawPlan
        ? (planLabels[String(rawPlan).toLowerCase()] || String(rawPlan).replaceAll("_", " "))
        : "Базовый";
      setText("planName", planName);

      const statusElement = $("connectionStatus");
      statusElement?.classList.toggle("active", Boolean(isActive));
      statusElement?.classList.toggle("inactive", !isActive);

      if (isActive) {
        setText("connectionStatus", "Активна");
        setText("daysLeft", daysUntil(expiryValue));
        setText("daysLabel", "до окончания подписки");
        setText(
          "planDescription",
          expiryValue ? "Действует до " + expiryDate : "Подписка активна"
        );
        setText("activityText", "Подписка XLE активна");
      } else if (hasExpired) {
        setText("connectionStatus", "Истекла");
        setText("daysLeft", "Истекла");
        setText("daysLabel", "дата окончания");
        setText(
          "planDescription",
          expiryValue ? "Подписка закончилась " + expiryDate : "Срок действия подписки завершён."
        );
        setText("activityText", "Срок подписки истёк. Продлите её, чтобы восстановить доступ.");
      } else {
        setText("connectionStatus", "Не активна");
        setText("daysLeft", "—");
        setText("daysLabel", "нет активного срока");
        setText("planDescription", "У вас пока нет активной подписки. Выберите тариф в разделе оплаты.");
        setText("activityText", "Активная подписка не найдена");
      }

      const subscriptionUrl = data.subscription_url || subscription?.subscription_url || subscription?.url || "";
      setText(
        "subscriptionLink",
        subscriptionUrl || "Персональная ссылка появится после подключения выдачи ключей."
      );
      document.body.dataset.subscriptionUrl = subscriptionUrl;

      setText("devicesPageCount", String(deviceCount));

    } catch (error) {
      console.error("XLE account error:", error);

      setText(
        "activityText",
        "Не удалось загрузить данные аккаунта. Проверьте доступность API."
      );
    }
  }

  function updatePricing() {
    const months = Number($("planSelect")?.value || 1);
    const devices = Number($("deviceQuantity")?.value || 1);
    currentPricing = null;

    document.querySelectorAll(".duration-option[data-months]").forEach(button => {
      const active = Number(button.dataset.months) === months;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    setText("deviceQuantityValue", String(devices));

    const basePrices = { 1: 95, 3: 240, 6: 430, 12: 760 };
    if (!Object.prototype.hasOwnProperty.call(basePrices, months)) {
      setText("priceValue", "—");
      setText("discountValue", "Некорректный срок подписки");
      setText("priceDetails", "");
      return;
    }
    if (!Number.isInteger(devices) || devices < 1 || devices > 10) {
      setText("priceValue", "—");
      setText("discountValue", "Выберите от 1 до 10 устройств");
      setText("priceDetails", "");
      return;
    }

    const subtotal = basePrices[months] * devices;
    const discountPercent = devices === 10 ? 20 : devices >= 5 ? 10 : 0;
    const total = Math.ceil(subtotal * (1 - discountPercent / 100));
    currentPricing = { months, devices, subtotal, discount_percent: discountPercent, total };

    setText("priceValue", formatMoney(total));
    setText(
      "discountValue",
      discountPercent > 0
        ? `Скидка за количество устройств: ${discountPercent}%`
        : "Скидка появится при заказе от 5 устройств"
    );
    setText("priceDetails", `Без скидки: ${formatMoney(subtotal)}`);
  }

  function openSupport() {
    const username =
      document.body.dataset.support ||
      "xle_support";

    const url = "https://t.me/" + username;

    if (tg?.openTelegramLink) {
      tg.openTelegramLink(url);
    } else {
      window.open(url, "_blank", "noopener");
    }
  }

  function showPage(page) {
    const pages = {
      home: "homePage",
      payment: "paymentPage",
      servers: "serversPage",
      instruction: "instructionPage",
      devices: "devicesPage"
    };

    if (!pages[page]) {
      page = "home";
    }

    Object.entries(pages).forEach(([key, id]) => {
      const element = $(id);

      if (element) {
        element.hidden = key !== page;
      }
    });

    document.querySelectorAll(
      ".bottom-nav button"
    ).forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.tab === page
      );
    });

    if (page === "payment" && !currentPricing) {
      updatePricing();
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  async function copySubscriptionLink() {
    const url = document.body.dataset.subscriptionUrl || "";
    if (!url) {
      toast("Персональная ссылка пока не выдана");
      return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const field = document.createElement("textarea");
        field.value = url;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        document.execCommand("copy");
        field.remove();
      }
      toast("Ссылка скопирована");
    } catch (_) {
      toast("Не удалось скопировать ссылку");
    }
  }

  function startConnection() {
    const url = document.body.dataset.subscriptionUrl || "";
    if (!url) {
      toast("Ссылка подключения пока недоступна");
      return;
    }
    copySubscriptionLink();
    toast("Ссылка скопирована. Откройте Happ или v2rayTun и добавьте её по URL.");
  }

  document.querySelectorAll(
    ".bottom-nav button[data-tab]"
  ).forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.tab);
    });
  });

  $("renewBtn")?.addEventListener("click", () => showPage("payment"));
  $("paymentBtn")?.addEventListener("click", () => showPage("payment"));
  $("serversBtn")?.addEventListener("click", () => showPage("servers"));
  $("instructionBtn")?.addEventListener("click", () => showPage("instruction"));
  $("devicesBtn")?.addEventListener("click", () => showPage("devices"));
  $("copySubscriptionBtn")?.addEventListener("click", copySubscriptionLink);
  $("connectSubscriptionBtn")?.addEventListener("click", startConnection);

  $("howToConnectBtn")?.addEventListener(
    "click",
    () => showPage("instruction")
  );

  $("writeSupport")?.addEventListener(
    "click",
    openSupport
  );

  document.querySelectorAll(".duration-option[data-months]").forEach(button => {
    button.addEventListener("click", () => {
      $("planSelect").value = button.dataset.months;
      updatePricing();
    });
  });

  $("deviceMinus")?.addEventListener("click", () => {
    const input = $("deviceQuantity");
    input.value = String(Math.max(1, Number(input.value || 1) - 1));
    updatePricing();
  });

  $("devicePlus")?.addEventListener("click", () => {
    const input = $("deviceQuantity");
    input.value = String(Math.min(10, Number(input.value || 1) + 1));
    updatePricing();
  });

  loadAccount();
  updatePricing();
})();