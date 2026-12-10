const $ = id => document.getElementById(id);
const status = $("status");

async function refresh() {
  const data = await chrome.storage.local.get(["serverUrl", "accessToken"]);
  $("url").value = data.serverUrl || "";
  $("token").value = data.accessToken || "";
  status.textContent = data.serverUrl && data.accessToken ? "Настройки сохранены. Подключаемся…" : "Сначала укажи Worker и ключ доступа.";
}
chrome.runtime.onMessage.addListener(message => {
  if (message?.type === "KOTI_STATUS") status.textContent = message.status;
});
$("save").addEventListener("click", async () => {
  const serverUrl = $("url").value.trim().replace(/\/$/, "");
  const accessToken = $("token").value.trim();
  try {
    const parsed = new URL(serverUrl);
    if (!["https:", "http:"].includes(parsed.protocol)) throw new Error();
    if (!accessToken) throw new Error("Введи ключ доступа.");
    await chrome.storage.local.set({ serverUrl, accessToken });
    await chrome.runtime.sendMessage({ type: "KOTI_CONNECT" });
    status.textContent = "Настройки сохранены. Ожидаем подключение…";
  } catch (error) {
    status.textContent = error.message || "Проверь адрес Worker.";
  }
});
$("grant").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const tab = tabs[0];
    if (!tab?.url || !/^https?:\\/\\//i.test(tab.url)) { status.textContent = "Открой обычный сайт HTTP или HTTPS."; return; }
    const origin = new URL(tab.url).origin;
    chrome.permissions.request({ permissions: ["scripting"], origins: [origin + "/*"] }, granted => {
      status.textContent = granted ? "Доступ выдан для " + origin : "Разрешение не выдано.";
      if (granted) chrome.runtime.sendMessage({ type: "KOTI_LOG_PERMISSION", origin });
    });
  });
});
refresh();
