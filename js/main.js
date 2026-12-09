import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
import { supabaseUrl, supabaseKey, enabledProviders, providers } from "./config.js";

const GUEST_KEY = "earth2.guest.v1";
const ROLES = ["adam", "eve"];
const FIELDS = [
  { key: "skin", label: "Skin", kind: "swatch", group: "skin" },
  { key: "hairStyle", label: "Hair", kind: "choice", group: "hairStyle" },
  { key: "hairColor", label: "Hair color", kind: "swatch", group: "hairColor" },
  { key: "eye", label: "Eyes", kind: "swatch", group: "eye" },
  { key: "clothing", label: "Clothing", kind: "choice", group: "clothing" },
  { key: "clothColor", label: "Clothing color", kind: "swatch", group: "clothColor" },
];

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: "pkce",
  },
});

const state = fresh();
const cards = {};
let garden = null;
let titleRaf = 0;
let titleLast = 0;
let titleAcc = 0;
let titleFrame = 0;
let gateRaf = 0;
let gateLast = 0;
let gateAcc = 0;
let gatePhase = 0;
let currentSession = null;
let guestMode = false;
let signedInUserId = null;
let recovering = false;
let keepProgress = false;
let holdWorld = null;
let pendingLocal = null;
let pendingCloud = null;
let importMode = "empty";
let gateMode = "signin";
let saveTimer = 0;
let savesOpen = true;
let holdWrites = false;
let saveSerial = 0;
let saveAbort = null;
let authReady = false;

function $(id) {
  return document.getElementById(id);
}

function fresh() {
  return {
    screen: "title",
    era: "eden",
    karma: 0,
    adam: Object.assign({ form: "adam" }, Earth2.DEFAULTS.adam),
    eve: Object.assign({ form: "eve" }, Earth2.DEFAULTS.eve),
  };
}

function stampForms() {
  state.adam.form = "adam";
  state.eve.form = "eve";
}

function clampKarma(value) {
  let karma = Math.round(Number(value));
  if (!isFinite(karma)) karma = 0;
  if (karma > 100) karma = 100;
  if (karma < -100) karma = -100;
  return karma;
}

function resetMemory() {
  const next = fresh();
  state.screen = next.screen;
  state.era = next.era;
  state.karma = next.karma;
  state.adam = next.adam;
  state.eve = next.eve;
  ROLES.forEach(function (role) {
    if (cards[role]) cards[role].input.value = state[role].name;
  });
  updateKarmaUi();
}

function snapshot() {
  const screen = state.screen === "garden" || state.screen === "creator"
    || state.screen === "title" || state.screen === "ending"
    ? state.screen
    : "creator";
  return {
    screen: screen,
    era: state.era === "caveman" ? "caveman" : "eden",
    karma: clampKarma(state.karma),
    adam: Earth2.sanitizePerson(state.adam, Earth2.DEFAULTS.adam),
    eve: Earth2.sanitizePerson(state.eve, Earth2.DEFAULTS.eve),
  };
}

function readGuest() {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    return data;
  } catch (err) {
    return null;
  }
}

function writeGuest() {
  localStorage.setItem(GUEST_KEY, JSON.stringify(snapshot()));
}

function clearGuest() {
  try { localStorage.removeItem(GUEST_KEY); } catch (err) { /* ignore */ }
}

function applySave(data) {
  const source = data && typeof data === "object" ? data : {};
  const screen = source.screen;
  state.screen = screen === "garden" || screen === "creator" || screen === "title" || screen === "ending"
    ? screen
    : "creator";
  state.era = source.era === "caveman" ? "caveman" : "eden";
  state.karma = clampKarma(source.karma);
  state.adam = Earth2.sanitizePerson(source.adam, Earth2.DEFAULTS.adam);
  state.eve = Earth2.sanitizePerson(source.eve, Earth2.DEFAULTS.eve);
  stampForms();
  ROLES.forEach(function (role) {
    if (cards[role]) cards[role].input.value = state[role].name;
  });
  updateKarmaUi();
}

function setGuest(on) {
  document.querySelectorAll(".guest-badge").forEach(function (el) {
    el.hidden = !on;
  });
}

function setSaveState(text) {
  document.querySelectorAll(".save-state").forEach(function (el) {
    el.hidden = !text;
    el.textContent = text || "";
  });
  const live = $("save-live");
  if (live) live.textContent = text || "";
}

function pageUrl() {
  const url = new URL(window.location.href);
  url.hash = "";
  url.search = "";
  return url.href;
}

function show(screen) {
  ["title", "gate", "creator", "garden", "ending"].forEach(function (name) {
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
  if (screen === "gate") startGate();
  else stopGate();
  if (screen === "creator") {
    ROLES.forEach(function (role) {
      cards[role].input.value = state[role].name;
    });
    $("enter").textContent = state.era === "caveman" ? "Return" : "Enter the Garden";
    paintAll();
  }
  const eraBar = $("era-bar");
  if (eraBar) eraBar.hidden = !(screen === "garden" && state.era === "caveman");
  if (screen !== "garden") setWorldNote("");
  if (screen === "garden") {
    stampForms();
    setPowersBusy(false);
    if (state.era === "caveman") {
      garden = Earth2.mountCaveman($("world"), state, {
        onKarma: addKarma,
        onNote: setWorldNote,
        onBusy: setPowersBusy,
        karma: function () { return state.karma; },
      });
    } else {
      garden = Earth2.mountGarden($("world"), state, { onTree: openTree });
    }
    updateKarmaUi();
  }
  state.screen = screen === "gate" ? state.screen : screen;
}

function paintAll() {
  ROLES.forEach(function (role) {
    Earth2.paintPortrait(cards[role].canvas, state[role]);
    const name = state[role].name.trim() || "Unnamed";
    cards[role].canvas.setAttribute("aria-label", name + " preview");
    syncPressed(role);
  });
}

function syncPressed(role) {
  cards[role].root.querySelectorAll("[data-key]").forEach(function (button) {
    const on = state[role][button.dataset.key] === button.dataset.value;
    button.setAttribute("aria-checked", on ? "true" : "false");
  });
}

function importOpen() {
  const dialog = $("import-dialog");
  return !!(dialog && dialog.open);
}

function scheduleSave() {
  if (!savesOpen || recovering || importOpen()) return;
  if (holdWrites) holdWrites = false;
  if (!guestMode && !(currentSession && currentSession.access_token)) return;
  setSaveState("Saving…");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function () { flushSave(false); }, 700);
}

function flushSave(keepalive) {
  clearTimeout(saveTimer);
  saveTimer = 0;
  if (!savesOpen || recovering || holdWrites || importOpen()) return Promise.resolve();
  const data = snapshot();
  if (guestMode) {
    try {
      localStorage.setItem(GUEST_KEY, JSON.stringify(data));
      setSaveState("Saved");
    } catch (err) {
      setSaveState("Not saved");
    }
    return Promise.resolve();
  }
  const token = currentSession && currentSession.access_token;
  const userId = currentSession && currentSession.user && currentSession.user.id;
  if (!token || !userId) {
    setSaveState("Not saved");
    return Promise.resolve();
  }
  // A new save supersedes any request still running, so a hung creator
  // write cannot block the garden write or a later one.
  const serial = ++saveSerial;
  if (saveAbort) saveAbort.abort();
  const controller = keepalive ? null : new AbortController();
  saveAbort = controller;
  setSaveState("Saving…");
  const init = {
    method: "POST",
    keepalive: !!keepalive,
    headers: {
      apikey: supabaseKey,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({
      user_id: userId,
      data: data,
      updated_at: new Date().toISOString(),
    }),
  };
  if (controller) init.signal = controller.signal;
  let req;
  try {
    req = fetch(supabaseUrl + "/rest/v1/saves?on_conflict=user_id", init);
  } catch (err) {
    if (serial === saveSerial) setSaveState("Not saved");
    return Promise.resolve();
  }
  return req.then(function (res) {
    if (serial !== saveSerial) return null;
    if (!res.ok) throw new Error("save failed");
    setSaveState("Saved");
    return null;
  }).catch(function (err) {
    if (serial !== saveSerial) return null;
    if (err && err.name === "AbortError") return null;
    setSaveState("Not saved");
    return null;
  });
}

async function loadSave(session) {
  const { data, error } = await supabase
    .from("saves")
    .select("data")
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (error) throw error;
  return data ? data.data : null;
}

function guestWaiting() {
  return readGuest() || (keepProgress ? holdWorld : null);
}

function castNames(data) {
  function one(raw, fallback) {
    if (!raw || typeof raw.name !== "string") return fallback;
    const name = raw.name.trim().slice(0, 16);
    return name || fallback;
  }
  return one(data && data.adam, "Adam") + " and " + one(data && data.eve, "Eve");
}

function openImport(local, cloud) {
  pendingLocal = local;
  pendingCloud = cloud || null;
  importMode = cloud ? "conflict" : "empty";
  holdWrites = true;
  const title = $("import-title");
  const copy = $("import-copy");
  const cast = $("import-cast");
  const yes = $("import-yes");
  const no = $("import-no");
  const guest = castNames(local);
  if (cloud) {
    const account = castNames(cloud);
    title.textContent = "This account already has a garden";
    copy.textContent = "It stays as it is unless you replace it. Your guest garden remains on this browser if you keep the account one.";
    cast.textContent = "Account garden: " + account + "\nGuest garden: " + guest;
    yes.textContent = "Keep " + account;
    no.textContent = "Replace it with " + guest;
    yes.className = "btn primary";
    no.className = "btn danger";
  } else {
    title.textContent = "Keep this garden?";
    copy.textContent = "Save this guest garden to the account you just signed in with?";
    cast.textContent = "Guest garden: " + guest;
    yes.textContent = "Save " + guest;
    no.textContent = "Start fresh";
    yes.className = "btn primary";
    no.className = "btn ghost";
  }
  show("creator");
  const dialog = $("import-dialog");
  if (!dialog.open) dialog.showModal();
}

function finishImport() {
  pendingLocal = null;
  pendingCloud = null;
  keepProgress = false;
  holdWorld = null;
  holdWrites = false;
  const dialog = $("import-dialog");
  if (dialog.open) dialog.close();
}

function useAccountGarden() {
  const cloud = pendingCloud;
  finishImport();
  if (!cloud) {
    clearGuest();
    resetMemory();
    setSaveState("");
    show("creator");
    return;
  }
  applySave(cloud);
  setSaveState("Saved");
  show(state.screen === "title" ? "creator" : state.screen);
}

function useGuestGarden() {
  const local = pendingLocal;
  finishImport();
  if (!local) {
    show("creator");
    return;
  }
  applySave(local);
  show(state.screen === "title" ? "creator" : state.screen);
  flushSave().then(function () { clearGuest(); });
}

async function enterAccount(session) {
  currentSession = session;
  guestMode = false;
  signedInUserId = session.user.id;
  setGuest(false);
  const local = guestWaiting();
  if (local) {
    holdWrites = true;
    clearTimeout(saveTimer);
    saveTimer = 0;
  }
  if (recovering) {
    holdWrites = false;
    show("gate");
    setGateMode("recover");
    return;
  }
  let cloud = null;
  try {
    cloud = await loadSave(session);
  } catch (err) {
    holdWrites = false;
    setSaveState("Not saved");
    show("creator");
    return;
  }
  if (local && cloud) {
    openImport(local, cloud);
    return;
  }
  if (local) {
    openImport(local, null);
    return;
  }
  holdWrites = false;
  if (cloud) {
    applySave(cloud);
    setSaveState("Saved");
    show(state.screen === "title" ? "creator" : state.screen);
    return;
  }
  resetMemory();
  setSaveState("");
  show("creator");
}

function leaveAccount() {
  cancelShift();
  pendingLocal = null;
  pendingCloud = null;
  holdWrites = false;
  const importDialog = $("import-dialog");
  if (importDialog && importDialog.open) importDialog.close();
  currentSession = null;
  signedInUserId = null;
  guestMode = false;
  keepProgress = false;
  holdWorld = null;
  recovering = false;
  clearTimeout(saveTimer);
  resetMemory();
  setGuest(false);
  setSaveState("");
  show("title");
}

function explainAuthError(error) {
  const message = (error && error.message) || "Something went wrong. Try again.";
  const lower = message.toLowerCase();
  if (lower.indexOf("invalid login") !== -1 || lower.indexOf("invalid credentials") !== -1) {
    return "That email and password don't match.";
  }
  if (lower.indexOf("email not confirmed") !== -1) {
    return "Confirm your email first, then sign in.";
  }
  if (lower.indexOf("already registered") !== -1 || lower.indexOf("already been registered") !== -1) {
    return "That email already has an account. Sign in instead.";
  }
  if (lower.indexOf("password") !== -1 && lower.indexOf("6") !== -1) {
    return "Use at least 6 characters.";
  }
  return message;
}

function showGateError(text) {
  const el = $("gate-error");
  if (!text) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = text;
}

function setGateMode(mode) {
  gateMode = mode;
  const auth = $("gate-auth");
  const check = $("gate-check");
  const recover = $("gate-recover");
  const providers = $("gate-providers");
  const guest = $("gate-guest");
  const guestNote = $("gate-guest-note");
  const or = $("gate-or");
  auth.hidden = mode === "check" || mode === "recover";
  check.hidden = mode !== "check";
  recover.hidden = mode !== "recover";
  const social = mode === "signin" || mode === "signup";
  providers.hidden = !social;
  guest.hidden = !social;
  guestNote.hidden = !social;
  or.hidden = !social;
  $("gate-password-wrap").hidden = mode === "forgot";
  $("gate-password").required = mode === "signin" || mode === "signup";
  $("gate-email").required = mode !== "recover";
  $("gate-forgot").hidden = mode !== "signin";
  const title = $("gate-title");
  const lead = $("gate-lead");
  const submit = $("gate-submit");
  const swap = $("gate-switch");
  lead.hidden = mode === "check";
  if (mode === "signup") {
    title.textContent = "Create an account";
    lead.textContent = keepProgress
      ? "Create an account to keep this garden."
      : "A password is enough. Throwaway email is fine.";
    submit.textContent = "Create account";
    swap.textContent = "Already have an account? Sign in";
    $("gate-password").autocomplete = "new-password";
  } else if (mode === "forgot") {
    title.textContent = "Reset password";
    lead.textContent = "We'll email you a link.";
    submit.textContent = "Send reset link";
    swap.textContent = "Back to sign in";
  } else if (mode === "check") {
    title.textContent = "Check your email";
  } else if (mode === "recover") {
    title.textContent = "New password";
    lead.textContent = "Choose a new password for this account.";
  } else {
    title.textContent = "The gate";
    lead.textContent = "Sign in, or walk in as a guest.";
    submit.textContent = "Sign in";
    swap.textContent = "Need an account? Sign up";
    $("gate-password").autocomplete = "current-password";
  }
  showGateError("");
}

function currentEmail() {
  return $("gate-email").value.trim().toLowerCase();
}

async function submitGate(event) {
  event.preventDefault();
  if (gateMode === "recover") {
    setNewPassword();
    return;
  }
  if (gateMode === "check") return;
  const email = currentEmail();
  const password = $("gate-password").value;
  const submit = $("gate-submit");
  if (!email || !email.includes("@")) {
    showGateError("Enter an email address.");
    return;
  }
  if ((gateMode === "signin" || gateMode === "signup") && password.length < 6) {
    showGateError("Use at least 6 characters.");
    return;
  }
  submit.disabled = true;
  showGateError("");
  try {
    if (gateMode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: pageUrl(),
      });
      if (error) throw error;
      $("gate-check-copy").textContent = "Check your email to reset your password.";
      setGateMode("check");
      return;
    }
    if (gateMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email,
        password: password,
        options: { emailRedirectTo: pageUrl() },
      });
      if (error) throw error;
      const identities = data.user && data.user.identities;
      if (data.user && Array.isArray(identities) && identities.length === 0) {
        showGateError("That email already has an account. Sign in instead.");
        setGateMode("signin");
        return;
      }
      if (!data.session) {
        $("gate-check-copy").textContent = "Check your email to confirm.";
        setGateMode("check");
        return;
      }
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password,
    });
    if (error) throw error;
  } catch (err) {
    showGateError(explainAuthError(err));
  } finally {
    submit.disabled = false;
  }
}

async function setNewPassword() {
  const password = $("gate-new-password").value;
  if (password.length < 6) {
    showGateError("Use at least 6 characters.");
    return;
  }
  $("gate-set-password").disabled = true;
  try {
    const { error } = await supabase.auth.updateUser({ password: password });
    if (error) throw error;
    recovering = false;
    $("gate-new-password").value = "";
    signedInUserId = null;
    if (currentSession) await enterAccount(currentSession);
  } catch (err) {
    showGateError(explainAuthError(err));
  } finally {
    $("gate-set-password").disabled = false;
  }
}

function buildProviders() {
  const root = $("gate-providers");
  const enabled = new Set(enabledProviders);
  providers.forEach(function (provider) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn oauth";
    if (!enabled.has(provider.id)) {
      button.classList.add("soon");
      button.disabled = true;
      button.textContent = provider.label + " · Coming soon";
      root.appendChild(button);
      return;
    }
    button.textContent = provider.label;
    button.dataset.provider = provider.id;
    button.addEventListener("click", function () {
      showGateError("");
      const options = { redirectTo: pageUrl() };
      if (provider.scopes) options.scopes = provider.scopes;
      supabase.auth.signInWithOAuth({
        provider: provider.id,
        options: options,
      }).then(function (result) {
        if (result.error) showGateError(explainAuthError(result.error));
      });
    });
    root.appendChild(button);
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
  scheduleSave();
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
    const name = state[role].name.trim() || "Unnamed";
    canvas.setAttribute("aria-label", name + " preview");
    scheduleSave();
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
        scheduleSave();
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

function startGate() {
  stopGate();
  const canvas = $("gate-garden");
  Earth2.paintEdenStill(canvas, 0);
  gateLast = performance.now();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const loop = function (now) {
    const dt = now - gateLast;
    gateLast = now;
    if (!calm) {
      gateAcc += dt;
      if (gateAcc > 280) {
        gateAcc = 0;
        gatePhase = (gatePhase + 1) % 10;
        Earth2.paintEdenStill(canvas, gatePhase);
      }
    }
    gateRaf = requestAnimationFrame(loop);
  };
  gateRaf = requestAnimationFrame(loop);
}

function stopGate() {
  cancelAnimationFrame(gateRaf);
  gateRaf = 0;
}

function resetWorld() {
  cancelShift();
  const wasGuest = guestMode;
  resetMemory();
  if (wasGuest) clearGuest();
  guestMode = false;
  setGuest(false);
  setSaveState("");
  show("title");
  if (currentSession && !wasGuest) scheduleSave();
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

function openMenu() {
  const signedIn = !!(currentSession && !guestMode);
  $("settings-keep").hidden = !guestMode;
  $("settings-delete").hidden = !(signedIn || guestMode);
  $("settings-signout").hidden = !signedIn;
  $("settings-delete").dataset.armed = "no";
  $("settings-delete").textContent = "Delete my save";
  $("settings-note").textContent = guestMode
    ? "Guest: progress is saved on this browser only."
    : signedIn
      ? "This account's garden is stored for you alone."
      : "";
  $("settings-dialog").showModal();
}

function playGuest() {
  guestMode = true;
  currentSession = null;
  signedInUserId = null;
  keepProgress = false;
  setGuest(true);
  setSaveState("");
  show(state.screen === "garden" ? "garden" : "creator");
}

function offerSignup() {
  holdWorld = snapshot();
  try { writeGuest(); } catch (err) { /* full storage */ }
  keepProgress = true;
  guestMode = false;
  setGuest(false);
  const dialog = $("settings-dialog");
  if (dialog.open) dialog.close();
  show("gate");
  setGateMode("signup");
}

async function deleteSave() {
  const button = $("settings-delete");
  if (button.dataset.armed !== "yes") {
    button.dataset.armed = "yes";
    button.textContent = "Delete it for good?";
    return;
  }
  button.disabled = true;
  savesOpen = false;
  clearTimeout(saveTimer);
  if (saveAbort) saveAbort.abort();
  try {
    if (currentSession) {
      const { error } = await supabase.from("saves").delete().eq("user_id", currentSession.user.id);
      if (error) throw error;
    }
    clearGuest();
    holdWrites = true;
    resetMemory();
    setSaveState("");
    $("settings-dialog").close();
    if (guestMode) setGuest(true);
    show("creator");
  } catch (err) {
    setSaveState("Not saved");
    button.textContent = "Delete my save";
    button.dataset.armed = "no";
  } finally {
    savesOpen = true;
    button.disabled = false;
  }
}

async function signOut() {
  clearTimeout(saveTimer);
  await flushSave();
  const { error } = await supabase.auth.signOut();
  if (error) setSaveState("Not saved");
  const dialog = $("settings-dialog");
  if (dialog.open) dialog.close();
}

function updateKarmaUi() {
  const word = state.karma > 0 ? "good" : state.karma < 0 ? "harsh" : "balanced";
  const score = state.karma > 0 ? "+" + state.karma : String(state.karma);
  document.querySelectorAll(".karma-word").forEach(function (el) { el.textContent = word; });
  document.querySelectorAll(".karma-score").forEach(function (el) { el.textContent = score; });
  const meter = document.querySelector(".meter");
  if (meter) meter.style.setProperty("--karma", String(state.karma));
}

function addKarma(delta) {
  state.karma = clampKarma(state.karma + delta);
  updateKarmaUi();
  flushSave();
}

function setWorldNote(text) {
  const el = $("world-note");
  if (!el) return;
  el.hidden = !text;
  el.textContent = text || "";
}

function setPowersBusy(busy) {
  const fire = $("power-fire");
  const meteor = $("power-meteor");
  if (fire) fire.disabled = !!busy;
  if (meteor) meteor.disabled = !!busy;
}

function openTree() {
  const dialog = $("tree-dialog");
  if (!dialog || dialog.open || state.era !== "eden") return;
  dialog.showModal();
}

function chooseAbstain() {
  const dialog = $("tree-dialog");
  if (dialog && dialog.open) dialog.close();
  show("ending");
  flushSave();
}

function chooseCaveman() {
  const dialog = $("tree-dialog");
  if (dialog && dialog.open) dialog.close();
  runShift(function () {
    state.era = "caveman";
    show("garden");
    flushSave();
  });
}

function playAgain() {
  cancelShift();
  state.era = "eden";
  state.karma = 0;
  updateKarmaUi();
  setWorldNote("");
  show("garden");
  flushSave();
}

let shiftTimer = 0;
let shiftRaf = 0;

function cancelShift() {
  clearTimeout(shiftTimer);
  shiftTimer = 0;
  cancelAnimationFrame(shiftRaf);
  shiftRaf = 0;
  const veil = $("shift");
  if (veil) veil.hidden = true;
}

function paintShift(ctx, t) {
  ctx.clearRect(0, 0, 96, 120);
  ctx.imageSmoothingEnabled = false;
  const y = 8 + Math.round(Math.min(1, t) * 78);
  ctx.fillStyle = "#3e9444";
  ctx.fillRect(48, y - 4, 7, 3);
  ctx.fillStyle = "#2f6a28";
  ctx.fillRect(44, y - 2, 5, 2);
  ctx.fillStyle = "#d23b3b";
  ctx.fillRect(40, y, 14, 12);
  ctx.fillStyle = "#a82828";
  ctx.fillRect(42, y + 7, 10, 4);
  ctx.fillStyle = "#f0b0a8";
  ctx.fillRect(43, y + 2, 4, 3);
  ctx.fillStyle = "#6b4630";
  ctx.fillRect(46, y - 1, 2, 3);
}

function runShift(done) {
  cancelShift();
  const veil = $("shift");
  const text = $("shift-text");
  const art = $("shift-art");
  veil.hidden = false;
  text.textContent = "The fruit is eaten.";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = reduce ? 420 : 2600;
  const ctx = art.getContext("2d");
  const start = performance.now();
  if (reduce) {
    text.textContent = "Ages pass.";
    paintShift(ctx, 1);
  } else {
    const loop = function (now) {
      const t = Math.min(1, (now - start) / dur);
      if (t > 0.46) text.textContent = "Ages pass.";
      paintShift(ctx, t);
      if (t < 1) shiftRaf = requestAnimationFrame(loop);
    };
    shiftRaf = requestAnimationFrame(loop);
  }
  shiftTimer = setTimeout(function () {
    shiftTimer = 0;
    cancelAnimationFrame(shiftRaf);
    veil.hidden = true;
    done();
  }, dur);
}

function bind() {
  const cast = $("cast");
  ROLES.forEach(function (role) {
    cast.appendChild(buildCard(role));
  });
  buildProviders();

  $("begin").addEventListener("click", function () {
    if (currentSession && !guestMode) {
      show(state.screen === "garden" ? "garden" : "creator");
      return;
    }
    show("gate");
    setGateMode("signin");
  });

  $("gate-form").addEventListener("submit", submitGate);
  $("gate-switch").addEventListener("click", function () {
    if (gateMode === "signup") setGateMode("signin");
    else if (gateMode === "forgot") setGateMode("signin");
    else setGateMode("signup");
  });
  $("gate-forgot").addEventListener("click", function () { setGateMode("forgot"); });
  $("gate-back").addEventListener("click", function () { setGateMode("signin"); });
  $("gate-guest").addEventListener("click", playGuest);
  $("gate-toggle").addEventListener("click", function () {
    const input = $("gate-password");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    $("gate-toggle").textContent = show ? "Hide" : "Show";
    $("gate-toggle").setAttribute("aria-pressed", show ? "true" : "false");
  });
  $("gate-set-password").addEventListener("click", setNewPassword);

  $("enter").addEventListener("click", function () {
    normalizeNames();
    show("garden");
    flushSave();
  });
  $("tree-abstain").addEventListener("click", chooseAbstain);
  $("tree-caveman").addEventListener("click", chooseCaveman);
  $("play-again").addEventListener("click", playAgain);
  $("power-fire").addEventListener("click", function () {
    if (garden && garden.giftFire) garden.giftFire();
  });
  $("power-meteor").addEventListener("click", function () {
    if (garden && garden.meteor) garden.meteor();
  });
  $("edit").addEventListener("click", function () {
    show("creator");
    flushSave();
  });
  arm($("restart-creator"), resetWorld);
  arm($("restart-garden"), resetWorld);
  $("menu-creator").addEventListener("click", openMenu);
  $("menu-garden").addEventListener("click", openMenu);
  $("settings-keep").addEventListener("click", offerSignup);
  $("settings-delete").addEventListener("click", deleteSave);
  $("settings-signout").addEventListener("click", signOut);
  $("import-yes").addEventListener("click", function () {
    if (importMode === "conflict") useAccountGarden();
    else useGuestGarden();
  });
  $("import-no").addEventListener("click", function () {
    if (importMode === "conflict") useGuestGarden();
    else useAccountGarden();
  });
  $("import-dialog").addEventListener("close", function () {
    if (!pendingLocal) return;
    useAccountGarden();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flushSave(true);
  });
  window.addEventListener("pagehide", function () { flushSave(true); });
}

function onAuthEvent(event, session) {
  if (event === "TOKEN_REFRESHED") {
    if (session) currentSession = session;
    return;
  }
  if (event === "PASSWORD_RECOVERY") {
    recovering = true;
    currentSession = session;
    show("gate");
    setGateMode("recover");
    return;
  }
  if (event === "SIGNED_OUT") {
    leaveAccount();
    return;
  }
  if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
    if (event === "INITIAL_SESSION") {
      if (authReady) return;
      authReady = true;
      if (!session) {
        const guest = readGuest();
        if (guest) {
          guestMode = true;
          applySave(guest);
          setGuest(true);
          setSaveState("Saved");
          show(state.screen === "title" ? "creator" : state.screen);
          return;
        }
        show("title");
        return;
      }
    }
    if (!session) return;
    if (signedInUserId === session.user.id && !recovering) {
      currentSession = session;
      return;
    }
    signedInUserId = session.user.id;
    enterAccount(session);
  }
}

function boot() {
  try { localStorage.removeItem("earth2.v1"); } catch (err) { /* ignore */ }
  bind();
  supabase.auth.onAuthStateChange(function (event, session) {
    setTimeout(function () { onAuthEvent(event, session); }, 0);
  });
  setTimeout(function () {
    if (authReady) return;
    supabase.auth.getSession().then(function (result) {
      if (authReady) return;
      onAuthEvent("INITIAL_SESSION", result.data.session);
    });
  }, 2000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
