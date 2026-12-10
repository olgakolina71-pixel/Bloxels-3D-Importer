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
$("grant").addEventListener("click", async () => {
  const result = await chrome.runtime.sendMessage({ type: "KOTI_GRANT_CURRENT_SITE" });
  status.textContent = result?.ok ? "Доступ выдан для " + result.origin : (result?.error || "Разрешение не выдано.");
});
refresh();
