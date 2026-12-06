(function () {
  "use strict";

  const KEY = "earth2.v1";
  const ROLES = ["adam", "eve"];
  const FIELDS = [
    { key: "skin", label: "Skin", kind: "swatch", group: "skin" },
    { key: "hairStyle", label: "Hair", kind: "choice", group: "hairStyle" },
    { key: "hairColor", label: "Hair color", kind: "swatch", group: "hairColor" },
    { key: "eye", label: "Eyes", kind: "swatch", group: "eye" },
    { key: "clothing", label: "Clothing", kind: "choice", group: "clothing" },
    { key: "clothColor", label: "Clothing color", kind: "swatch", group: "clothColor" },
  ];

  const state = load() || fresh();
  const cards = {};
  let garden = null;
  let titleRaf = 0;
  let titleLast = 0;
  let titleAcc = 0;
  let titleFrame = 0;

  function fresh() {
    return {
      screen: "title",
      adam: Object.assign({}, Earth2.DEFAULTS.adam),
      eve: Object.assign({}, Earth2.DEFAULTS.eve),
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      const screen = data && data.screen;
      return {
        screen: screen === "creator" || screen === "garden" ? screen : "title",
        adam: Earth2.sanitizePerson(data && data.adam, Earth2.DEFAULTS.adam),
        eve: Earth2.sanitizePerson(data && data.eve, Earth2.DEFAULTS.eve),
      };
    } catch (err) {
      return null;
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        screen: state.screen,
        adam: state.adam,
        eve: state.eve,
      }));
    } catch (err) {
      /* Private browsing can refuse storage; the garden still runs. */
    }
  }

  function $(id) {
    return document.getElementById(id);
  }

  function show(screen) {
    ["title", "creator", "garden"].forEach(function (name) {
      const el = $("screen-" + name);
      const on = name === screen;
      el.hidden = !on;
      el.classList.toggle("active", on);
    });
    if (garden) {
      garden.stop();
      garden = null;
    }
    if (screen === "title") startTitle();
    else stopTitle();
    if (screen === "creator") paintAll();
    if (screen === "garden") garden = Earth2.mountGarden($("world"), state);
  }

  function paintAll() {
    ROLES.forEach(function (role) {
      Earth2.paintPortrait(cards[role].canvas, state[role]);
      cards[role].canvas.setAttribute("aria-label", state[role].name + " preview");
      syncPressed(role);
    });
  }

  function syncPressed(role) {
    const card = cards[role];
    card.root.querySelectorAll("[data-key]").forEach(function (button) {
      const on = state[role][button.dataset.key] === button.dataset.value;
      button.setAttribute("aria-checked", on ? "true" : "false");
      button.tabIndex = 0;
    });
  }

  function randomize(role) {
    const person = state[role];
    const before = JSON.stringify(person);
    for (let attempt = 0; attempt < 4; attempt++) {
      FIELDS.forEach(function (field) {
        const list = Earth2.OPTIONS[field.group];
        person[field.key] = list[Math.floor(Math.random() * list.length)].id;
      });
      if (JSON.stringify(person) !== before) break;
    }
    paintAll();
    persist();
  }

  function buildCard(role) {
    const person = state[role];
    const card = document.createElement("article");
    card.className = "card";

    const canvas = document.createElement("canvas");
    canvas.className = "preview";
    canvas.width = Earth2.PORTRAIT.w;
    canvas.height = Earth2.PORTRAIT.h;
    card.appendChild(canvas);

    const nameLabel = document.createElement("label");
    nameLabel.className = "name-field";
    const nameCaption = document.createElement("span");
    nameCaption.className = "field-label";
    nameCaption.textContent = "Name";
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 16;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.autocapitalize = "words";
    input.enterKeyHint = "done";
    input.value = person.name;
    input.setAttribute("aria-label", role === "adam" ? "First name" : "Second name");
    input.addEventListener("input", function () {
      state[role].name = input.value.slice(0, 16);
      canvas.setAttribute("aria-label", (state[role].name.trim() || "Unnamed") + " preview");
      persist();
    });
    nameLabel.appendChild(nameCaption);
    nameLabel.appendChild(input);
    card.appendChild(nameLabel);

    FIELDS.forEach(function (field) {
      const wrap = document.createElement("div");
      wrap.className = "field";
      const caption = document.createElement("div");
      caption.className = "field-label";
      caption.id = role + "-" + field.key + "-label";
      caption.textContent = field.label;
      const group = document.createElement("div");
      group.className = field.kind === "swatch" ? "swatches" : "choices";
      group.setAttribute("role", "radiogroup");
      group.setAttribute("aria-labelledby", caption.id);
      Earth2.OPTIONS[field.group].forEach(function (option) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.key = field.key;
        button.dataset.value = option.id;
        button.setAttribute("role", "radio");
        button.setAttribute("aria-checked", person[field.key] === option.id ? "true" : "false");
        if (field.kind === "swatch") {
          button.className = "swatch";
          button.style.setProperty("--c", option.color);
          button.setAttribute("aria-label", option.label);
          button.title = option.label;
        } else {
          button.className = "choice";
          button.textContent = option.label;
        }
        button.addEventListener("click", function () {
          state[role][field.key] = option.id;
          Earth2.paintPortrait(canvas, state[role]);
          syncPressed(role);
          persist();
        });
        group.appendChild(button);
      });
      group.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        const buttons = Array.prototype.slice.call(group.querySelectorAll("[role='radio']"));
        const index = buttons.indexOf(document.activeElement);
        if (index < 0) return;
        event.preventDefault();
        const dir = event.key === "ArrowRight" ? 1 : buttons.length - 1;
        const next = buttons[(index + dir) % buttons.length];
        next.click();
        next.focus();
      });
      wrap.appendChild(caption);
      wrap.appendChild(group);
      card.appendChild(wrap);
    });

    const shuffle = document.createElement("button");
    shuffle.type = "button";
    shuffle.className = "btn ghost randomize";
    shuffle.textContent = "Randomize";
    shuffle.addEventListener("click", function () { randomize(role); });
    card.appendChild(shuffle);

    cards[role] = { root: card, canvas: canvas, input: input };
    return card;
  }

  function normalizeNames() {
    ROLES.forEach(function (role) {
      const clean = state[role].name.trim().slice(0, 16);
      state[role].name = clean || Earth2.DEFAULTS[role].name;
      cards[role].input.value = state[role].name;
    });
  }

  function startTitle() {
    stopTitle();
    const canvas = $("title-tree");
    canvas.width = Earth2.TREE.w;
    canvas.height = Earth2.TREE.h;
    const ctx = canvas.getContext("2d");
    titleLast = performance.now();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loop = function (now) {
      const dt = now - titleLast;
      titleLast = now;
      if (!calm) {
        titleAcc += dt;
        if (titleAcc > 280) {
          titleAcc = 0;
          titleFrame += 1;
        }
      }
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#5ea844";
      ctx.fillRect(0, Earth2.TREE.h - 10, Earth2.TREE.w, 10);
      ctx.fillStyle = "#4c9336";
      ctx.fillRect(6, Earth2.TREE.h - 8, 2, 3);
      ctx.fillStyle = "#f2d35c";
      ctx.fillRect(5, Earth2.TREE.h - 12, 3, 2);
      ctx.fillStyle = "#ee88b0";
      ctx.fillRect(36, Earth2.TREE.h - 12, 3, 2);
      ctx.drawImage(Earth2.knowledgeSprite(titleFrame), 0, 0);
      titleRaf = requestAnimationFrame(loop);
    };
    titleRaf = requestAnimationFrame(loop);
  }

  function stopTitle() {
    cancelAnimationFrame(titleRaf);
    titleRaf = 0;
  }

  function resetWorld() {
    try {
      localStorage.removeItem(KEY);
    } catch (err) { /* ignore */ }
    const next = fresh();
    state.screen = next.screen;
    state.adam = next.adam;
    state.eve = next.eve;
    ROLES.forEach(function (role) {
      cards[role].input.value = state[role].name;
    });
    show("title");
  }

  function arm(button, onConfirm) {
    const label = button.textContent;
    let timer = 0;
    button.addEventListener("click", function () {
      if (button.dataset.armed === "yes") {
        clearTimeout(timer);
        button.dataset.armed = "no";
        button.textContent = label;
        onConfirm();
        return;
      }
      button.dataset.armed = "yes";
      button.textContent = "Erase everyone?";
      clearTimeout(timer);
      timer = setTimeout(function () {
        button.dataset.armed = "no";
        button.textContent = label;
      }, 2400);
    });
  }

  function boot() {
    const cast = $("cast");
    ROLES.forEach(function (role) {
      cast.appendChild(buildCard(role));
    });

    $("begin").addEventListener("click", function () {
      state.screen = "creator";
      persist();
      show("creator");
    });

    $("enter").addEventListener("click", function () {
      normalizeNames();
      state.screen = "garden";
      persist();
      show("garden");
    });

    $("edit").addEventListener("click", function () {
      state.screen = "creator";
      persist();
      show("creator");
    });

    arm($("restart-creator"), resetWorld);
    arm($("restart-garden"), resetWorld);

    if (state.screen !== "title" && state.screen !== "creator" && state.screen !== "garden") {
      state.screen = "title";
    }
    show(state.screen);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
