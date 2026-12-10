const pending = new Map();
let socket = null;
let reconnectTimer = null;
let keepAliveTimer = null;

function safeDisplayUrl(value) {
  try { const url = new URL(value); return url.origin + url.pathname; } catch { return ""; }
}

async function logActivity(action, detail = "") {
  const data = await chrome.storage.local.get(["activityLog"]);
  const entries = Array.isArray(data.activityLog) ? data.activityLog : [];
  entries.unshift({ time: new Date().toISOString(), action, detail: String(detail).slice(0, 180) });
  await chrome.storage.local.set({ activityLog: entries.slice(0, 60) });
}

function sendResult(id, result, error) {
  if (id === undefined || !socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify(error ? { id, error } : { id, result }));
}

async function handleCommand(packet) {
  const { id, method, params = {} } = packet || {};
  try {
    let result;
    if (method === "tabs.list") {
      const tabs = await chrome.tabs.query({});
      result = tabs.map(tab => ({ id: tab.id, title: tab.title || "", url: safeDisplayUrl(tab.url || ""), active: Boolean(tab.active) }));
      await logActivity("Список вкладок", `Открыто вкладок: ${result.length}`);
    } else if (method === "tabs.open") {
      const parsed = new URL(params.url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Разрешены только HTTP и HTTPS.");
      const tab = await chrome.tabs.create({ url: parsed.href, active: true });
      result = { id: tab.id, url: tab.url || parsed.href };
      await logActivity("Открыта вкладка", parsed.hostname);
    } else if (method === "page.read") {
      const tabId = Number(params.tabId);
      if (!Number.isInteger(tabId)) throw new Error("Некорректный ID вкладки.");
      const tab = await chrome.tabs.get(tabId);
      if (!tab.url || !/^https?:\\/\\//i.test(tab.url)) throw new Error("Эту страницу нельзя читать.");
      const origin = new URL(tab.url).origin;
      const granted = await chrome.permissions.contains({ permissions: ["scripting"], origins: [origin + "/*"] });
      if (!granted) throw new Error("Нет разрешения на чтение этого сайта. Открой панель расширения и выдай доступ к текущему сайту.");
      const injected = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          const blocked = document.querySelector('input[type="password"], input[type="email"], input[autocomplete*="cc-"], input[autocomplete="email"], input[autocomplete="username"], input[autocomplete="one-time-code"], input[autocomplete="current-password"], input[autocomplete="new-password"]');
          if (blocked) return { blocked: true, text: "Чтение остановлено: на странице есть поля пароля, оплаты или кода подтверждения." };
          return { blocked: false, title: document.title, url: location.origin + location.pathname, text: (document.body?.innerText || "").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi, "[скрытый email]").slice(0, 20000) };
        }
      });
      const data = injected?.[0]?.result;
      if (!data || data.blocked) throw new Error(data?.text || "Не удалось прочитать страницу.");
      result = data;
      await logActivity("Прочитан текст страницы", new URL(tab.url).hostname);
    } else if (method === "page.click" || method === "page.type") {
      const tabId = Number(params.tabId);
      if (!Number.isInteger(tabId)) throw new Error("Некорректный ID вкладки.");
      const tab = await chrome.tabs.get(tabId);
      if (!tab.url || !/^https?:\\/\\//i.test(tab.url)) throw new Error("Эту страницу нельзя изменять.");
      const origin = new URL(tab.url).origin;
      const granted = await chrome.permissions.contains({ permissions: ["scripting"], origins: [origin + "/*"] });
      if (!granted) throw new Error("Сначала выдай расширению разрешение для этого сайта через его панель.");
      if (typeof params.selector !== "string" || !params.selector.trim() || params.selector.length > 300) throw new Error("Нужен CSS-селектор длиной до 300 символов.");
      if (method === "page.click") {
        const injected = await chrome.scripting.executeScript({
          target: { tabId },
          args: [params.selector],
          func: (selector) => {
            let el;
            try { el = document.querySelector(selector); } catch { return { ok: false, reason: "Некорректный CSS-селектор." }; }
            if (!el) return { ok: false, reason: "Элемент не найден." };
            const style = getComputedStyle(el);
            if (!(el instanceof HTMLElement) || el.offsetWidth === 0 || el.offsetHeight === 0 || style.visibility === "hidden" || style.display === "none") return { ok: false, reason: "Элемент не виден." };
            const tag = el.tagName.toLowerCase();
            const role = el.getAttribute("role");
            if (!(tag === "button" || role === "button" || (tag === "input" && ["button","reset"].includes(el.type)))) return { ok: false, reason: "Разрешены только обычные кнопки; ссылки и отправка форм не поддерживаются." };
            if (tag === "input" && el.type === "submit") return { ok: false, reason: "Кнопки отправки форм заблокированы." };
            const label = [el.innerText, el.getAttribute("aria-label"), el.getAttribute("title"), el.value].filter(Boolean).join(" ").toLowerCase();
            if (/(send|submit|buy|purchase|pay|checkout|delete|remove|transfer|withdraw|logout|log out|отправ|купить|оплат|заказ|удал|перевод|выход|подтверд|сохранить измен|изменить аккаунт)/i.test(label)) return { ok: false, reason: "Кнопка похожа на действие с отправкой, оплатой, удалением или аккаунтом и заблокирована." };
            el.click();
            return { ok: true, label: (label || tag).slice(0, 100) };
          }
        });
        result = injected?.[0]?.result;
        if (!result?.ok) throw new Error(result?.reason || "Не удалось выполнить клик.");
        await logActivity("Нажата кнопка", new URL(tab.url).hostname);
      } else {
        if (typeof params.text !== "string" || params.text.length > 2000) throw new Error("Текст должен быть не длиннее 2000 символов.");
        const injected = await chrome.scripting.executeScript({
          target: { tabId },
          args: [params.selector, params.text],
          func: (selector, value) => {
            let el;
            try { el = document.querySelector(selector); } catch { return { ok: false, reason: "Некорректный CSS-селектор." }; }
            if (!el) return { ok: false, reason: "Поле не найдено." };
            const style = getComputedStyle(el);
            if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || el.disabled || el.readOnly || el.offsetWidth === 0 || el.offsetHeight === 0 || style.visibility === "hidden" || style.display === "none") return { ok: false, reason: "Разрешены только видимые и доступные текстовые поля." };
            if (el instanceof HTMLInputElement && !["text","search","url"].includes(el.type)) return { ok: false, reason: "Этот тип поля заблокирован." };
            const labels = [el.name, el.id, el.getAttribute("aria-label"), el.getAttribute("placeholder"), el.getAttribute("autocomplete"), el.labels ? Array.from(el.labels).map(x=>x.innerText).join(" ") : ""].filter(Boolean).join(" ").toLowerCase();
            if (/(password|email|e-mail|phone|tel|card|payment|cvv|cvc|otp|code|verification|парол|почт|телефон|карт|оплат|код подтверж)/i.test(labels)) return { ok: false, reason: "Поля с паролями, контактами, оплатой и кодами подтверждения заблокированы." };
            const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")?.set;
            if (setter) setter.call(el, value); else el.value = value;
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
            el.focus();
            return { ok: true, characters: value.length };
          }
        });
        result = injected?.[0]?.result;
        if (!result?.ok) throw new Error(result?.reason || "Не удалось ввести текст.");
        await logActivity("Введён текст в поле", new URL(tab.url).hostname);
      }
    } else {
      throw new Error("Неизвестная команда браузера.");
    }
    sendResult(id, result);
  } catch (error) {
    await logActivity("Ошибка команды", error instanceof Error ? error.message : "Ошибка расширения.");
    sendResult(id, null, error instanceof Error ? error.message : "Ошибка расширения.");
  }
}

function scheduleReconnect() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(connect, 4000);
}

async function connect() {
  const { serverUrl, accessToken } = await chrome.storage.local.get(["serverUrl", "accessToken"]);
  if (!serverUrl || !accessToken) return;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
  let endpoint;
  try {
    const base = new URL(serverUrl);
    if (!["https:", "http:"].includes(base.protocol)) throw new Error("bad protocol");
    endpoint = new URL("/extension/connect", base);
    endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
  } catch {
    chrome.runtime.sendMessage({ type: "KOTI_STATUS", status: "Неверный адрес Worker" }).catch(() => {});
    return;
  }
  try {
    socket = new WebSocket(endpoint.href, ["koti-browser-mcp", accessToken]);
    socket.onopen = () => {
      chrome.runtime.sendMessage({ type: "KOTI_STATUS", status: "Подключено" }).catch(() => {});
      if (keepAliveTimer) clearInterval(keepAliveTimer);
      keepAliveTimer = setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "ping" }));
      }, 20000);
      logActivity("Соединение установлено", endpoint.host);
    };
    socket.onmessage = event => {
      let packet;
      try { packet = JSON.parse(event.data); } catch { return; }
      if (packet?.type === "pong") return;
      handleCommand(packet);
    };
    socket.onerror = () => chrome.runtime.sendMessage({ type: "KOTI_STATUS", status: "Ошибка соединения" }).catch(() => {});
    socket.onclose = () => {
      socket = null;
      if (keepAliveTimer) clearInterval(keepAliveTimer);
      keepAliveTimer = null;
      chrome.runtime.sendMessage({ type: "KOTI_STATUS", status: "Отключено — повторное подключение..." }).catch(() => {});
      logActivity("Соединение закрыто");
      scheduleReconnect();
    };
  } catch {
    scheduleReconnect();
  }
}

chrome.runtime.onInstalled.addListener(() => connect());
chrome.runtime.onStartup.addListener(() => connect());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.serverUrl || changes.accessToken)) {
    if (socket) socket.close();
    socket = null;
    connect();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "KOTI_CONNECT") {
    connect().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message?.type === "KOTI_GET_STATUS") {
    sendResponse({ connected: socket?.readyState === WebSocket.OPEN });
    return;
  }
  if (message?.type === "KOTI_GET_TABS") {
    chrome.tabs.query({}).then(tabs => sendResponse({ tabs: tabs.map(t => ({ id: t.id, title: t.title || "", url: safeDisplayUrl(t.url || ""), active: Boolean(t.active) })) }));
    return true;
  }
  if (message?.type === "KOTI_GET_PERMISSIONS") {
    chrome.permissions.getAll().then(permissions => sendResponse(permissions));
    return true;
  }
  if (message?.type === "KOTI_GET_LOG") {
    chrome.storage.local.get(["activityLog"]).then(data => sendResponse({ entries: data.activityLog || [] }));
    return true;
  }
  if (message?.type === "KOTI_SAVE_SETTINGS") {
    chrome.storage.local.set({ serverUrl: message.serverUrl, accessToken: message.accessToken }).then(() => {
      connect();
      sendResponse({ ok: true });
    });
    return true;
  }
  if (message?.type === "KOTI_LOG_PERMISSION") {
    logActivity("Разрешение выдано", message.origin || "сайт").then(() => sendResponse({ok:true}));
    return true;
  }
  if (message?.type === "KOTI_GRANT_CURRENT_SITE") {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.url || !/^https?:\\/\\//i.test(tab.url)) {
        sendResponse({ ok: false, error: "Открой обычный сайт HTTP или HTTPS." });
        return;
      }
      const origin = new URL(tab.url).origin;
      const ok = await chrome.permissions.request({ permissions: ["scripting"], origins: [origin + "/*"] });
      sendResponse({ ok, origin });
    })().catch(error => sendResponse({ ok: false, error: String(error) }));
    return true;
  }
});
