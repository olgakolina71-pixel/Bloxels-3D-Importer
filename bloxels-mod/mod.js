(() => {
  if (window.__BLOXELS_MOD_LOADED__) return;
  window.__BLOXELS_MOD_LOADED__ = true;

  const defaults = { theme: "default", scale: "100", panelOpen: true };
  const getSettings = () => new Promise(resolve => {
    try { chrome.storage.local.get(defaults, value => resolve({...defaults, ...value})); }
    catch { resolve({...defaults}); }
  });
  const save = values => {
    try { chrome.storage.local.set(values); } catch {}
  };

  function apply(settings) {
    document.documentElement.dataset.bloxelsModTheme = settings.theme;
    document.documentElement.dataset.bloxelsModScale = settings.scale;
  }

  function buildPanel(settings) {
    const host = document.createElement("div");
    host.id = "bloxels-mod-host";
    host.style.cssText = "position:fixed;right:16px;top:16px;z-index:2147483647;";
    const shadow = host.attachShadow({mode:"open"});
    shadow.innerHTML = `
      <style>
        :host{all:initial;font-family:Arial,sans-serif}
        .panel{width:248px;color:#eef2ff;background:#171b2a;border:1px solid #46506b;border-radius:14px;box-shadow:0 12px 40px #0008;overflow:hidden}
        header{display:flex;align-items:center;justify-content:space-between;padding:11px 12px;background:#232a40;font-size:13px;font-weight:700}
        button,select{font:inherit;color:inherit;background:#303a55;border:1px solid #596789;border-radius:8px;padding:7px 9px;cursor:pointer}
        button:hover,select:hover{background:#3b496b}
        .body{padding:12px;display:grid;gap:11px}
        label{display:grid;gap:6px;font-size:12px;color:#cbd5e1}
        select{width:100%;box-sizing:border-box}
        .row{display:flex;gap:8px}.row button{flex:1}
        .hint{font-size:10px;line-height:1.4;color:#9aa8c2}
        .hidden{display:none}
      </style>
      <section class="panel">
        <header><span>BLOXELS MOD</span><button id="fold" aria-label="Свернуть">−</button></header>
        <div class="body">
          <label>Тема интерфейса
            <select id="theme">
              <option value="default">Оригинальная</option>
              <option value="midnight">Midnight</option>
              <option value="contrast">Контрастная</option>
              <option value="soft">Мягкая</option>
            </select>
          </label>
          <label>Масштаб интерфейса
            <select id="scale">
              <option value="75">75%</option><option value="90">90%</option>
              <option value="100">100%</option><option value="110">110%</option>
              <option value="125">125%</option>
            </select>
          </label>
          <div class="row"><button id="reset">Сбросить</button><button id="hide">Скрыть панель</button></div>
          <div class="hint">Изменения видны только в этом браузере. Настройки сохраняются локально. Это первая версия: точечное изменение внутренних панелей добавим после изучения DOM Bloxels.</div>
        </div>
      </section>`;
    shadow.getElementById("theme").value = settings.theme;
    shadow.getElementById("scale").value = settings.scale;
    shadow.getElementById("theme").addEventListener("change", e => {
      settings.theme = e.target.value; apply(settings); save({theme:settings.theme});
    });
    shadow.getElementById("scale").addEventListener("change", e => {
      settings.scale = e.target.value; apply(settings); save({scale:settings.scale});
    });
    shadow.getElementById("reset").addEventListener("click", () => {
      settings.theme = "default"; settings.scale = "100";
      shadow.getElementById("theme").value = settings.theme;
      shadow.getElementById("scale").value = settings.scale;
      apply(settings); save({theme:settings.theme,scale:settings.scale});
    });
    const body = shadow.querySelector(".body");
    shadow.getElementById("fold").addEventListener("click", () => body.classList.toggle("hidden"));
    shadow.getElementById("hide").addEventListener("click", () => host.remove());
    document.documentElement.appendChild(host);
  }

  getSettings().then(settings => {
    apply(settings);
    buildPanel(settings);
  });
})();