const statusNode = document.getElementById("status");

chrome.storage.local.get(["setupComplete"], (data) => {
  statusNode.textContent = data.setupComplete
    ? "Расширение настроено"
    : "Начальная версия — настройка ещё не завершена";
});
