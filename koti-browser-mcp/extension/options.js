const $ = id => document.getElementById(id);
const send = message => chrome.runtime.sendMessage(message);
document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.page)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.go)));
function showPage(name) {
  document.querySelectorAll(".section").forEach(el => el.classList.toggle("active", el.id === name));
  document.querySelectorAll("[data-page]").forEach(el => el.classList.toggle("active", el.dataset.page === name));
  if (name === "tabs") loadTabs();
  if (name === "permissions") loadPermissions();
  if (name === "activity") loadLog();
  if (name === "settings") loadSettings();
}
async function loadStatus() {
  const result = await send({ type: "KOTI_GET_STATUS" });
  $("connectionText").textContent = result?.connected ? "Мост подключён и готов принимать команды." : "Расширение пока не подключено.";
  $("connectionBadge").textContent = result?.connected ? "Подключено" : "Нет соединения";
  $("connectionBadge").className = "status " + (result?.connected ? "green" : "red");
  const tabs = await send({ type: "KOTI_GET_TABS" });
  $("tabCount").textContent = "Сейчас открыто: " + (tabs?.tabs?.length ?? "—");
}
async function loadTabs() {
  const result = await send({ type: "KOTI_GET_TABS" });
  const tabs = result?.tabs || [];
  $("tabsList").innerHTML = "";
  if (!tabs.length) { $("tabsList").textContent = "Вкладок не найдено."; return; }
  for (const tab of tabs) {
    const item = document.createElement("div"); item.className = "item";
    const title = document.createElement("strong"); title.textContent = (tab.active ? "● " : "") + (tab.title || "Без названия");
    const url = document.createElement("div"); url.className = "tiny"; url.textContent = tab.url;
    const id = document.createElement("div"); id.className = "tiny"; id.textContent = "ID: " + tab.id;
    item.append(title,url,id); $("tabsList").append(item);
  }
}
async function loadPermissions() {
  const data = await send({ type: "KOTI_GET_PERMISSIONS" });
  $("permissionsList").innerHTML = "";
  const perms = [...(data?.permissions || []), ...(data?.origins || [])];
  if (!perms.length) { $("permissionsList").textContent = "Дополнительные разрешения не выданы."; return; }
  for (const value of perms) {
    const item = document.createElement("div"); item.className = "item"; item.textContent = value; $("permissionsList").append(item);
  }
}
async function loadLog() {
  const data = await send({ type: "KOTI_GET_LOG" });
  $("logList").innerHTML = "";
  const entries = data?.entries || [];
  if (!entries.length) { $("logList").textContent = "Пока нет событий."; return; }
  for (const entry of entries) {
    const item = document.createElement("div"); item.className = "item";
    const title = document.createElement("strong"); title.textContent = entry.action || "Событие";
    const detail = document.createElement("div"); detail.className = "tiny"; detail.textContent = [new Date(entry.time).toLocaleString(), entry.detail].filter(Boolean).join(" · ");
    item.append(title,detail); $("logList").append(item);
  }
}
async function loadSettings() {
  const data = await chrome.storage.local.get(["serverUrl","accessToken"]);
  $("workerUrl").value = data.serverUrl || "";
  $("token").value = data.accessToken || "";
}
function grant() {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const tab = tabs[0];
    if (!tab?.url || !/^https?:\\/\\//i.test(tab.url)) { alert("Открой обычный сайт HTTP или HTTPS."); return; }
    const origin = new URL(tab.url).origin;
    chrome.permissions.request({ permissions: ["scripting"], origins: [origin + "/*"] }, granted => {
      alert(granted ? "Доступ выдан: " + origin : "Разрешение не выдано.");
      if (granted) chrome.runtime.sendMessage({ type: "KOTI_LOG_PERMISSION", origin });
      loadPermissions();
    });
  });
}
$("grantDash").addEventListener("click", grant);
$("grantPerm").addEventListener("click", grant);
$("refreshTabs").addEventListener("click", loadTabs);
$("refreshPerms").addEventListener("click", loadPermissions);
$("refreshLog").addEventListener("click", loadLog);
$("saveSettings").addEventListener("click", async () => {
  const serverUrl = $("workerUrl").value.trim().replace(/\/$/,"");
  const accessToken = $("token").value.trim();
  try {
    const parsed = new URL(serverUrl);
    if (!["https:","http:"].includes(parsed.protocol) || !accessToken) throw new Error("Проверь URL и ключ.");
    await send({ type:"KOTI_SAVE_SETTINGS", serverUrl, accessToken });
    $("saveResult").textContent = "Сохранено. Подключаемся…";
    setTimeout(loadStatus, 800);
  } catch (error) { $("saveResult").textContent = error.message || "Не удалось сохранить настройки."; }
});
loadStatus();
setInterval(loadStatus, 10000);
