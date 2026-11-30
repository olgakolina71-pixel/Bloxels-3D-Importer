(() => {
  if (window.__BLOXELS_MOD_LOADED__) return;
  window.__BLOXELS_MOD_LOADED__ = true;

  const defaults = {
    theme:"default", scale:"100",
    colors:{background:"#171b2a",surface:"#252d42",accent:"#7c9cff",text:"#f1f5ff",border:"#53617e"}
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  const getSettings = () => new Promise(resolve => {
    try { chrome.storage.local.get(defaults, value => resolve({...defaults,...value,colors:{...defaults.colors,...(value.colors||{})}})); }
    catch { resolve(clone(defaults)); }
  });
  const save = values => { try { chrome.storage.local.set(values); } catch {} };

  function apply(settings) {
    const root = document.documentElement;
    root.dataset.bloxelsModTheme = settings.theme;
    root.dataset.bloxelsModScale = settings.scale;
    const c = settings.colors || defaults.colors;
    root.style.setProperty("--bm-background", c.background);
    root.style.setProperty("--bm-surface", c.surface);
    root.style.setProperty("--bm-accent", c.accent);
    root.style.setProperty("--bm-text", c.text);
    root.style.setProperty("--bm-border", c.border);
  }

  function buildPanel(settings) {
    const host = document.createElement("div");
    host.id = "bloxels-mod-host";
    host.style.cssText = "position:fixed;right:16px;top:16px;z-index:2147483647;";
    const shadow = host.attachShadow({mode:"open"});
    shadow.innerHTML = `
      <style>
        :host{all:initial;font-family:Arial,sans-serif}
        .panel{width:280px;max-height:calc(100vh - 32px);overflow:auto;color:#eef2ff;background:#171b2a;border:1px solid #46506b;border-radius:14px;box-shadow:0 12px 40px #0008}
        header{display:flex;align-items:center;justify-content:space-between;padding:11px 12px;background:#232a40;font-size:13px;font-weight:700;position:sticky;top:0}
        button,select{font:inherit;color:inherit;background:#303a55;border:1px solid #596789;border-radius:8px;padding:7px 9px;cursor:pointer}
        button:hover,select:hover{background:#3b496b}
        .body{padding:12px;display:grid;gap:11px}
        label{display:grid;gap:6px;font-size:12px;color:#cbd5e1}
        select{width:100%;box-sizing:border-box}
        .row{display:flex;gap:8px}.row button{flex:1}
        .colors{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .color{display:grid;gap:5px;font-size:11px;color:#cbd5e1}
        input[type=color]{width:100%;height:34px;padding:2px;border:1px solid #596789;border-radius:8px;background:#303a55;cursor:pointer}
        .hint{font-size:10px;line-height:1.4;color:#9aa8c2}
        .hidden{display:none}
      </style>
      <section class="panel">
        <header><span>BLOXELS MOD · ЦВЕТА</span><button id="fold">−</button></header>
        <div class="body">
          <label>Готовая тема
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
          <div style="font-size:12px;font-weight:700;color:#eef2ff">Своя цветовая схема</div>
          <div class="colors">
            <label class="color">Фон<input type="color" data-color="background"></label>
            <label class="color">Панели<input type="color" data-color="surface"></label>
            <label class="color">Акцент / активное<input type="color" data-color="accent"></label>
            <label class="color">Текст<input type="color" data-color="text"></label>
            <label class="color">Обводки<input type="color" data-color="border"></label>
          </div>
          <div class="row"><button id="preset">Применить палитру</button><button id="reset">Сбросить</button></div>
          <button id="hide">Скрыть панель</button>
          <div class="hint">Цвета применяются к доступным HTML/Svelte-элементам сайта. Изображение мира и интерфейс, нарисованный внутри Unity Canvas, этими CSS-настройками не перекрашиваются.</div>
        </div>
      </section>`;
    const $ = id => shadow.getElementById(id);
    $("theme").value = settings.theme;
    $("scale").value = settings.scale;
    shadow.querySelectorAll("[data-color]").forEach(input => {
      input.value = settings.colors[input.dataset.color];
      input.addEventListener("input", () => {
        settings.colors[input.dataset.color] = input.value;
        apply(settings); save({colors:settings.colors});
      });
    });
    $("theme").addEventListener("change", e => {
      settings.theme = e.target.value; apply(settings); save({theme:settings.theme});
    });
    $("scale").addEventListener("change", e => {
      settings.scale = e.target.value; apply(settings); save({scale:settings.scale});
    });
    $("preset").addEventListener("click", () => save({colors:settings.colors}));
    $("reset").addEventListener("click", () => {
      settings = clone(defaults);
      $("theme").value = settings.theme; $("scale").value = settings.scale;
      shadow.querySelectorAll("[data-color]").forEach(input => input.value = settings.colors[input.dataset.color]);
      apply(settings); save(clone(settings));
    });
    const body = shadow.querySelector(".body");
    $("fold").addEventListener("click", () => body.classList.toggle("hidden"));
    $("hide").addEventListener("click", () => host.remove());
    document.documentElement.appendChild(host);
  }

  getSettings().then(settings => { apply(settings); buildPanel(settings); });
})();