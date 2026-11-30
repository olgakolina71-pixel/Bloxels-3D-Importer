(() => {
  if (window.__BLOXELS_MOD_LOADED__) return;
  window.__BLOXELS_MOD_LOADED__ = true;
  const defaults = {
    theme:"default", scale:"100",
    colors:{background:"#171b2a",surface:"#252d42",accent:"#7c9cff",text:"#f1f5ff",border:"#53617e"},
    elementRules:[]
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  const getSettings = () => new Promise(resolve => {
    try {
      chrome.storage.local.get(defaults, value => resolve({
        ...defaults,...value,
        colors:{...defaults.colors,...(value.colors||{})},
        elementRules:Array.isArray(value.elementRules) ? value.elementRules : []
      }));
    } catch { resolve(clone(defaults)); }
  });
  const save = values => { try { chrome.storage.local.set(values); } catch {} };
  let settings = clone(defaults), selectedSelector = "", picking = false, panelHost;

  function apply() {
    const root = document.documentElement, c = settings.colors || defaults.colors;
    root.dataset.bloxelsModTheme = settings.theme;
    root.dataset.bloxelsModScale = settings.scale;
    for (const [key,value] of Object.entries(c)) root.style.setProperty("--bm-" + key,value);
    renderElementRules();
  }
  function esc(value) {
    return window.CSS && CSS.escape ? CSS.escape(value) : String(value).replace(/[^a-zA-Z0-9_-]/g,"\\$&");
  }
  function selectorFor(el) {
    if (!(el instanceof Element)) return "";
    if (el.id) return "#" + esc(el.id);
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && node !== document.documentElement) {
      let part = node.tagName.toLowerCase();
      const classes = [...node.classList].filter(c => !/^(active|selected|hover|focus|open|disabled)$/i.test(c)).slice(0,2);
      if (classes.length) part += classes.map(c => "." + esc(c)).join("");
      const parent = node.parentElement;
      if (parent) {
        const same = [...parent.children].filter(x => x.tagName === node.tagName);
        if (same.length > 1) part += ":nth-of-type(" + (same.indexOf(node)+1) + ")";
      }
      parts.unshift(part);
      const candidate = parts.join(" > ");
      try { if (document.querySelectorAll(candidate).length === 1) return candidate; } catch {}
      node = parent;
    }
    return parts.join(" > ");
  }
  function renderElementRules() {
    let style = document.getElementById("bloxels-mod-element-rules");
    if (!style) {
      style = document.createElement("style");
      style.id = "bloxels-mod-element-rules";
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = (settings.elementRules || []).map(rule => {
      if (!rule || typeof rule.selector !== "string" || !rule.colors) return "";
      let decl = "";
      for (const key of ["background","text","border","accent"]) {
        const value = rule.colors[key];
        if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) {
          const prop = key === "text" ? "color" : key === "accent" ? "accent-color" : key === "border" ? "border-color" : "background-color";
          decl += prop + ":" + value + " !important;";
        }
      }
      return decl ? rule.selector + "{" + decl + "}" : "";
    }).join("\n");
  }
  function status(msg) {
    const node = panelHost?.shadowRoot?.getElementById("status");
    if (node) node.textContent = msg;
  }
  function stopPicking() {
    picking = false;
    document.documentElement.classList.remove("bm-picking");
    status("Режим выбора выключен.");
  }
  function handlePick(event) {
    if (!picking) return;
    const path = event.composedPath();
    if (path.includes(panelHost)) return;
    const target = path.find(node => node instanceof Element);
    if (!target || target === document.documentElement || target === document.body) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    stopPicking();
    selectedSelector = selectorFor(target);
    const root = panelHost.shadowRoot;
    root.getElementById("selected").textContent = selectedSelector || "Элемент не выбран";
    const saved = settings.elementRules.find(x => x.selector === selectedSelector);
    root.querySelectorAll("[data-element-color]").forEach(input => {
      input.value = saved?.colors?.[input.dataset.elementColor] || "#ffffff";
    });
    status("Элемент выбран. Настройте цвета и нажмите «Сохранить для элемента».");
  }
  function buildPanel() {
    panelHost = document.createElement("div");
    panelHost.id = "bloxels-mod-host";
    panelHost.style.cssText = "position:fixed;right:16px;top:16px;z-index:2147483647;";
    const shadow = panelHost.attachShadow({mode:"open"});
    shadow.innerHTML = \`
      <style>
        :host{all:initial;font-family:Arial,sans-serif}
        .panel{width:310px;max-height:calc(100vh - 32px);overflow:auto;color:#eef2ff;background:#171b2a;border:1px solid #46506b;border-radius:14px;box-shadow:0 12px 40px #0008}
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
        .hint,.selected,.status{font-size:10px;line-height:1.4;overflow-wrap:anywhere}
        .hint{color:#9aa8c2}.selected{color:#b8c8ed;background:#202940;padding:8px;border-radius:7px}
        .status{color:#a8d7b4}.hidden{display:none}
      </style>
      <section class="panel">
        <header><span>BLOXELS MOD · ВНЕШНИЙ ВИД</span><button id="fold">−</button></header>
        <div class="body">
          <label>Готовая тема<select id="theme">
            <option value="default">Оригинальная</option><option value="midnight">Midnight</option>
            <option value="contrast">Контрастная</option><option value="soft">Мягкая</option>
          </select></label>
          <label>Масштаб интерфейса<select id="scale">
            <option value="75">75%</option><option value="90">90%</option><option value="100">100%</option>
            <option value="110">110%</option><option value="125">125%</option>
          </select></label>
          <strong style="font-size:12px">Глобальные цвета интерфейса</strong>
          <div class="colors">
            <label class="color">Фон<input type="color" data-color="background"></label>
            <label class="color">Панели<input type="color" data-color="surface"></label>
            <label class="color">Акцент<input type="color" data-color="accent"></label>
            <label class="color">Текст<input type="color" data-color="text"></label>
            <label class="color">Обводки<input type="color" data-color="border"></label>
          </div>
          <div class="row"><button id="preset">Сохранить палитру</button><button id="reset">Сбросить всё</button></div>
          <strong style="font-size:12px">Точная настройка элемента</strong>
          <button id="pick">Выбрать элемент на странице</button>
          <div class="selected" id="selected">Элемент не выбран</div>
          <div class="colors">
            <label class="color">Фон элемента<input type="color" data-element-color="background" value="#ffffff"></label>
            <label class="color">Текст элемента<input type="color" data-element-color="text" value="#ffffff"></label>
            <label class="color">Обводка<input type="color" data-element-color="border" value="#ffffff"></label>
            <label class="color">Акцент<input type="color" data-element-color="accent" value="#ffffff"></label>
          </div>
          <div class="row"><button id="save-element">Сохранить для элемента</button><button id="reset-element">Сбросить элемент</button></div>
          <div class="status" id="status">Готово.</div>
          <button id="hide">Скрыть панель</button>
          <div class="hint">Редактор меняет HTML/Svelte-интерфейс. Сцену и 3D-мир он намеренно не изменяет.</div>
        </div>
      </section>\`;
    const $ = id => shadow.getElementById(id);
    $("theme").value = settings.theme;
    $("scale").value = settings.scale;
    shadow.querySelectorAll("[data-color]").forEach(input => {
      input.value = settings.colors[input.dataset.color];
      input.addEventListener("input",() => {
        settings.colors[input.dataset.color] = input.value;
        apply(); save({colors:settings.colors});
      });
    });
    $("theme").addEventListener("change",e => { settings.theme=e.target.value; apply(); save({theme:settings.theme}); });
    $("scale").addEventListener("change",e => { settings.scale=e.target.value; apply(); save({scale:settings.scale}); });
    $("preset").addEventListener("click",() => { save({colors:settings.colors}); status("Глобальная палитра сохранена."); });
    $("reset").addEventListener("click",() => {
      settings=clone(defaults); $("theme").value=settings.theme; $("scale").value=settings.scale;
      shadow.querySelectorAll("[data-color]").forEach(input => input.value=settings.colors[input.dataset.color]);
      $("selected").textContent="Элемент не выбран"; selectedSelector="";
      apply(); save(clone(settings)); status("Все настройки сброшены.");
    });
    $("pick").addEventListener("click",() => {
      picking=true; document.documentElement.classList.add("bm-picking");
      status("Нажмите на нужный элемент сайта. Его обычное действие не запустится.");
    });
    $("save-element").addEventListener("click",() => {
      if (!selectedSelector) return status("Сначала выберите элемент.");
      const colors={};
      shadow.querySelectorAll("[data-element-color]").forEach(input => colors[input.dataset.elementColor]=input.value);
      settings.elementRules=settings.elementRules.filter(x => x.selector!==selectedSelector);
      settings.elementRules.push({selector:selectedSelector,colors});
      save({elementRules:settings.elementRules}); renderElementRules();
      status("Цвета элемента сохранены для следующих открытий сайта.");
    });
    $("reset-element").addEventListener("click",() => {
      if (!selectedSelector) return status("Сначала выберите элемент.");
      settings.elementRules=settings.elementRules.filter(x => x.selector!==selectedSelector);
      save({elementRules:settings.elementRules}); renderElementRules();
      status("Правило выбранного элемента удалено.");
    });
    $("fold").addEventListener("click",() => shadow.querySelector(".body").classList.toggle("hidden"));
    $("hide").addEventListener("click",() => { stopPicking(); panelHost.remove(); });
    document.addEventListener("click",handlePick,true);
    document.documentElement.appendChild(panelHost);
  }
  getSettings().then(value => { settings=value; apply(); buildPanel(); });
})();