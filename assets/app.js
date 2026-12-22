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
  let pricingRequestId = 0;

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
        data.user?.first_name ||
        telegramUser.first_name ||
        "";

      const lastName =
        telegramUser.last_name || "";

      const fullName = [
        firstName,
        lastName
      ].filter(Boolean).join(" ").trim();

      setText(
        "userName",
        fullName || "Пользователь"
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

      const maxDevices = Number(
        data.subscription?.max_devices || 0
      );

      setText(
        "deviceCount",
        maxDevices > 0
          ? `${deviceCount} / ${maxDevices}`
          : String(deviceCount)
      );

      const subscription = data.subscription;

      if (
        subscription &&
        subscription.status === "active"
      ) {
        setText(
          "planName",
          subscription.plan || "Активная подписка"
        );

        setText("connectionStatus", "Активна");

        setText(
          "planDescription",
          subscription.expires_at
            ? "Действует до " +
              formatDate(subscription.expires_at)
            : "Подписка активна"
        );

        setText(
          "daysLeft",
          daysUntil(subscription.expires_at)
        );

        setText(
          "activityText",
          "Подписка XLE активна"
        );

        $("connectionStatus")?.classList.remove(
          "inactive"
        );

        $("connectionStatus")?.classList.add(
          "active"
        );
      } else {
        setText(
          "planName",
          "Нет активной подписки"
        );

        setText(
          "planDescription",
          "Нажмите «Продлить», чтобы выбрать новый тариф."
        );

        setText("daysLeft", "—");
        setText("connectionStatus", "Не активна");

        setText(
          "activityText",
          "Активная подписка не найдена"
        );

        $("connectionStatus")?.classList.remove(
          "active"
        );

        $("connectionStatus")?.classList.add(
          "inactive"
        );
      }

      if (data.subscription_url) {
        setText(
          "subscriptionLink",
          data.subscription_url
        );
      } else {
        setText(
          "subscriptionLink",
          "Ссылка появится после оформления подписки"
        );
      }
    } catch (error) {
      console.error("XLE account error:", error);

      setText(
        "activityText",
        "Не удалось загрузить данные аккаунта. Проверьте доступность API."
      );
    }
  }

  function updatePricing() {
    const months = Number($("planSelect")?.value || 0);
    const devices = Number($("deviceQuantity")?.value || 0);
    currentPricing = null;

    if (!months || !devices) {
      setText("priceValue", "—");
      setText("discountValue", "Выберите срок подписки");
      setText("priceDetails", "");
      return;
    }

    const basePrices = { 1: 95, 3: 240, 6: 430, 12: 760 };

    if (!Object.prototype.hasOwnProperty.call(basePrices, months)) {
      setText("priceValue", "—");
      setText("discountValue", "Некорректный срок подписки");
      return;
    }

    if (!Number.isInteger(devices) || devices < 1 || devices > 10) {
      setText("priceValue", "—");
      setText("discountValue", "Выберите от 1 до 10 устройств");
      return;
    }

    const subtotal = basePrices[months] * devices;
    const discountPercent = devices === 10 ? 20 : devices >= 5 ? 10 : 0;
    const total = Math.ceil(subtotal * (1 - discountPercent / 100));
    currentPricing = { months, devices, subtotal, discount_percent: discountPercent, total };

    const monthLabel = { 1: "1 месяц", 3: "3 месяца", 6: "6 месяцев", 12: "12 месяцев" }[months];

    setText("priceValue", formatMoney(total));
    setText(
      "discountValue",
      discountPercent > 0
        ? `Скидка за количество устройств: ${discountPercent}%`
        : "Скидка от 5 устройств"
    );
    setText("priceDetails", `Без скидки: ${formatMoney(subtotal)}`);
    setText("paymentPlanSummary", `${monthLabel}, устройств: ${devices}`);
    setText("paymentTotal", formatMoney(total));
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
      instruction: "instructionPage"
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

  document.querySelectorAll(
    ".bottom-nav button[data-tab]"
  ).forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.tab);
    });
  });

  $("renewBtn")?.addEventListener(
    "click",
    () => showPage("payment")
  );

  $("howToConnectBtn")?.addEventListener(
    "click",
    () => showPage("instruction")
  );

  $("writeSupport")?.addEventListener(
    "click",
    openSupport
  );

  $("planSelect")?.addEventListener(
    "change",
    updatePricing
  );

  $("deviceQuantity")?.addEventListener(
    "change",
    updatePricing
  );

  loadAccount();
  updatePricing();
})();