// Koti Browser MCP extension scaffold.
// No page content is read and no browser actions are performed yet.

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["setupComplete"], (data) => {
    if (data.setupComplete !== true) {
      chrome.storage.local.set({ setupComplete: false });
    }
  });
});
