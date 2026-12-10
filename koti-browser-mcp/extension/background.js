const pending = new Map();
let socket = null;
let reconnectTimer = null;

function sendResult(id, result, error) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify(error ? { id, error } : { id, result }));
}

async function handleCommand(packet) {
  const { id, method, params = {} } = packet || {};
  try {
    let result;
    if (method === "tabs.list") {
      const tabs = await chrome.tabs.query({});
      result = tabs.map(tab => ({
        id: tab.id,
        title: tab.title || "",
        url: tab.url || "",
        active: Boolean(tab.active)
      }));
    } else if (method === "tabs.open") {
      const parsed = new URL(params.url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Разрешены только HTTP и HTTPS.");
      const tab = await chrome.tabs.create({ url: parsed.href, active: true });
      result = { id: tab.id, url: tab.url || parsed.href };
    } else if (method === "page.read") {
      const tabId = Number(params.tabId);
      if (!Number.isInteger(tabId)) throw new Error("Некорректный ID вкладки.");
      const tab = await chrome.tabs.get(tabId);
      if (!tab.url || !/^https?:\/\//i.test(tab.url)) throw new Error("Эту страницу нельзя читать.");
      const origin = new URL(tab.url).origin;
      const granted = await chrome.permissions.contains({
        permissions: ["scripting"],
        origins: [origin + "/*"]
      });
      if (!granted) throw new Error("Нет разрешения на чтение этого сайта. Открой панель расширения и выдай доступ к текущему сайту.");
      const injected = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          const blocked = document.querySelector(
            'input[type="password"], input[autocomplete*="cc-"], input[autocomplete="one-time-code"], input[autocomplete="current-password"], input[autocomplete="new-password"]'
          );
          if (blocked) return { blocked: true, text: "Чтение остановлено: на странице есть поля пароля, оплаты или кода подтверждения." };
          return {
            blocked: false,
            title: document.title,
            url: location.href,
            text: (document.body?.innerText || "").slice(0, 20000)
          };
        }
      });
      const data = injected?.[0]?.result;
      if (!data || data.blocked) throw new Error(data?.text || "Не удалось прочитать страницу.");
      result = data;
    } else {
      throw new Error("Неизвестная команда браузера.");
    }
    sendResult(id, result);
  } catch (error) {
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
    socket.onopen = () => chrome.runtime.sendMessage({ type: "KOTI_STATUS", status: "Подключено" }).catch(() => {});
    socket.onmessage = event => {
      let packet;
      try { packet = JSON.parse(event.data); } catch { return; }
      handleCommand(packet);
    };
    socket.onerror = () => chrome.runtime.sendMessage({ type: "KOTI_STATUS", status: "Ошибка соединения" }).catch(() => {});
    socket.onclose = () => {
      socket = null;
      chrome.runtime.sendMessage({ type: "KOTI_STATUS", status: "Отключено — повторное подключение..." }).catch(() => {});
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
  if (message?.type === "KOTI_GRANT_CURRENT_SITE") {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.url || !/^https?:\/\//i.test(tab.url)) {
        sendResponse({ ok: false, error: "Открой обычный сайт HTTP или HTTPS." });
        return;
      }
      const origin = new URL(tab.url).origin;
      const ok = await chrome.permissions.request({
        permissions: ["scripting"],
        origins: [origin + "/*"]
      });
      sendResponse({ ok, origin });
    })().catch(error => sendResponse({ ok: false, error: String(error) }));
    return true;
  }
});
