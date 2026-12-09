/* MindScope – front-end logic (vanilla JS) */
const API_URL = "https://mindscope-mental-wellness-predictor.onrender.com/predict";
const GAUGE_MAX = 10;          // display scale for the gauge only
const CIRCUMFERENCE = 528;     // 2 * PI * r (r = 84)

// "USA" and "UK" match the names your backend groups on (top_countries).
const COUNTRIES = ["Afghanistan","Argentina","Australia","Austria","Bangladesh","Belgium","Brazil","Canada","Chile","China","Colombia","Czech Republic","Denmark","Egypt","Ethiopia","Finland","France","Germany","Ghana","Greece","Hong Kong","Hungary","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Japan","Jordan","Kenya","Malaysia","Mexico","Morocco","Nepal","Netherlands","New Zealand","Nigeria","Norway","Pakistan","Peru","Philippines","Poland","Portugal","Qatar","Romania","Russia","Saudi Arabia","Singapore","South Africa","South Korea","Spain","Sri Lanka","Sweden","Switzerland","Taiwan","Thailand","Turkey","UAE","UK","Ukraine","USA","Vietnam","Other"];

const state = { step: 1, answers: {}, lastResult: null };
const $ = (id) => document.getElementById(id);
const els = {
  form: $("form"), prev: $("prevBtn"), next: $("nextBtn"), submit: $("submitBtn"),
  error: $("formError"), barFill: $("barFill"), steps: [...document.querySelectorAll(".step")],
  dots: [...document.querySelectorAll("#progress li")],
  results: $("results"), assessment: $("assessment")
};

/* ---------- Sliders ---------- */
[["age","ageOut"],["usage","usageOut"],["study","studyOut"],["activity","activityOut"],["sleep","sleepOut"]]
  .forEach(([input, out]) => {
    const el = $(input);
    const sync = () => ($(out).textContent = el.value);
    el.addEventListener("input", sync); sync();
  });

/* ---------- Selectable cards ---------- */
document.querySelectorAll(".choices").forEach((group) => {
  group.addEventListener("click", (e) => {
    const btn = e.target.closest(".choice");
    if (!btn) return;
    group.querySelectorAll(".choice").forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
    state.answers[group.dataset.name] = btn.dataset.value;
    group.closest(".field").classList.remove("invalid");
  });
});

/* ---------- Searchable country dropdown ---------- */
const countryInput = $("countryInput"), countryList = $("countryList");
let highlighted = -1;

function renderCountries(filter = "") {
  const q = filter.trim().toLowerCase();
  const matches = COUNTRIES.filter((c) => c.toLowerCase().includes(q));
  countryList.innerHTML = matches.length
    ? matches.map((c) => `<li role="option" data-v="${c}">${c}</li>`).join("")
    : `<li class="none">No match. Choose "Other" if your country is missing.</li>`;
  highlighted = -1;
}
function openList(o) {
  countryList.classList.toggle("open", o);
  countryInput.setAttribute("aria-expanded", o);
}
function pickCountry(value) {
  countryInput.value = value;
  state.answers.country = value;
  countryInput.closest(".field").classList.remove("invalid");
  openList(false);
}
countryInput.addEventListener("focus", () => { renderCountries(countryInput.value === state.answers.country ? "" : countryInput.value); openList(true); });
countryInput.addEventListener("input", () => { state.answers.country = ""; renderCountries(countryInput.value); openList(true); });
countryInput.addEventListener("keydown", (e) => {
  const items = [...countryList.querySelectorAll("li[data-v]")];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    highlighted = (highlighted + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items.forEach((li, i) => li.classList.toggle("hl", i === highlighted));
    items[highlighted]?.scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter") {
    e.preventDefault();
    const target = items[highlighted] || (items.length === 1 ? items[0] : null);
    if (target) pickCountry(target.dataset.v);
  } else if (e.key === "Escape") openList(false);
});
countryList.addEventListener("mousedown", (e) => {
  const li = e.target.closest("li[data-v]");
  if (li) pickCountry(li.dataset.v);
});
document.addEventListener("click", (e) => { if (!e.target.closest("#combo")) openList(false); });
countryInput.addEventListener("blur", () => {
  // Snap to an exact match (case-insensitive) if the user typed one
  const exact = COUNTRIES.find((c) => c.toLowerCase() === countryInput.value.trim().toLowerCase());
  if (exact) pickCountry(exact);
});

/* ---------- Step navigation + validation ---------- */
function showError(msg) { els.error.textContent = msg; els.error.hidden = !msg; }
function markInvalid(el) { el?.closest(".field")?.classList.add("invalid"); }

function validate(step) {
  document.querySelectorAll(".invalid").forEach((f) => f.classList.remove("invalid"));
  const missing = [];
  if (step === 1) {
    const age = Number($("age").value);
    if (!(age >= 10 && age <= 100)) { missing.push("a valid age (10–100)"); markInvalid($("age")); }
    if (!state.answers.gender) { missing.push("gender"); markInvalid(document.querySelector('[data-name="gender"]')); }
    if (!COUNTRIES.includes(state.answers.country)) { missing.push("a country from the list"); markInvalid(countryInput); }
    if (!state.answers.academic_level) { missing.push("academic level"); markInvalid(document.querySelector('[data-name="academic_level"]')); }
  } else if (step === 2) {
    if (!$("platform").value) { missing.push("your most used platform"); markInvalid($("platform")); }
    if (!state.answers.purpose_of_use) { missing.push("purpose of use"); markInvalid(document.querySelector('[data-name="purpose_of_use"]')); }
    const u = $("unlocks").value;
    if (u === "" || !Number.isInteger(Number(u)) || Number(u) < 0) { missing.push("daily unlocks as a whole number, 0 or more"); markInvalid($("unlocks")); }
  } else if (step === 3) {
    if (!state.answers.stress_level) { missing.push("stress level"); markInvalid(document.querySelector('[data-name="stress_level"]')); }
  }
  showError(missing.length ? "Please provide " + missing.join(", ") + "." : "");
  return missing.length === 0;
}

function goTo(step) {
  state.step = step;
  els.steps.forEach((s) => s.classList.toggle("active", Number(s.dataset.step) === step));
  els.dots.forEach((d, i) => {
    d.classList.toggle("active", i + 1 === step);
    d.classList.toggle("done", i + 1 < step);
  });
  els.barFill.style.width = (step / 3) * 100 + "%";
  els.prev.style.visibility = step === 1 ? "hidden" : "visible";
  els.next.hidden = step === 3;
  els.submit.hidden = step !== 3;
  showError("");
}
els.next.addEventListener("click", () => { if (validate(state.step)) goTo(state.step + 1); });
els.prev.addEventListener("click", () => goTo(state.step - 1));
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.tagName !== "BUTTON" && e.target !== countryInput) {
    e.preventDefault();
    state.step < 3 ? els.next.click() : els.submit.click();
  }
});

/* ---------- Build payload (numbers as numbers) ---------- */
function buildPayload() {
  return {
    age: parseInt($("age").value, 10),
    gender: state.answers.gender,
    country: state.answers.country,
    academic_level: state.answers.academic_level,
    most_used_platform: $("platform").value,
    purpose_of_use: state.answers.purpose_of_use,
    avg_daily_usage_hours: parseFloat($("usage").value),
    daily_unlocks: parseInt($("unlocks").value, 10),
    study_hours: parseFloat($("study").value),
    physical_activity_hours: parseFloat($("activity").value),
    sleep_hours_per_night: parseFloat($("sleep").value),
    stress_level: state.answers.stress_level
  };
}

/* ---------- Submit to FastAPI ---------- */
function setLoading(on) {
  els.submit.disabled = on;
  els.submit.querySelector(".btn-label").textContent = on ? "Analysing" : "Get my prediction";
  els.submit.querySelector(".spinner").hidden = !on;
  els.prev.disabled = on;
}

els.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validate(3)) return;
  const payload = buildPayload();
  setLoading(true); showError("");
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      let detail = "";
      try {
        const body = await res.json();
        detail = Array.isArray(body.detail)
          ? body.detail.map((d) => `${(d.loc || []).slice(1).join(".")}: ${d.msg}`).join("; ")
          : body.detail || "";
      } catch (_) {}
      throw new Error(`The server rejected the request (HTTP ${res.status}). ${detail}`);
    }
    const data = await res.json();
    const score = Number(data.predicted_mental_health_score);
    if (!Number.isFinite(score)) throw new Error("The server response did not contain a valid predicted_mental_health_score.");
    state.lastResult = {
      payload,
      score,
      keyFactors: data.key_factors || [],
      whatIfScenarios: data.what_if_scenarios || [],
      date: new Date()
    };
    showResults();
  } catch (err) {
    const offline = err instanceof TypeError;
    showError(offline
      ? "Could not reach the backend at http://127.0.0.1:8000. Check that FastAPI is running (uvicorn main:app --reload) and try again."
      : err.message);
  } finally {
    setLoading(false);
  }
});

/* ---------- Results ---------- */
function showResults() {
  const { payload: p, score, keyFactors, whatIfScenarios } = state.lastResult;
  els.results.hidden = false;

  const stats = [
    ["Age", p.age], ["Gender", p.gender], ["Country", p.country], ["Academic level", p.academic_level],
    ["Main platform", p.most_used_platform], ["Purpose", p.purpose_of_use],
    ["Daily usage", p.avg_daily_usage_hours + " h"], ["Daily unlocks", p.daily_unlocks],
    ["Study", p.study_hours + " h"], ["Physical activity", p.physical_activity_hours + " h"],
    ["Sleep", p.sleep_hours_per_night + " h"], ["Stress level", p.stress_level]
  ];
  $("statGrid").innerHTML = stats.map(([k, v]) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`).join("");

  // Render Key Habit Factors
  $("factorsList").innerHTML = keyFactors.map((item) => {
    const isRisk = item.status === "Risk";
    const bg = isRisk ? "#fee2e2" : "#dcfce7";
    const color = isRisk ? "#b91c1c" : "#15803d";
    return `
      <div style="padding: 12px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; gap: 12px;">
        <div>
          <strong>${item.factor}</strong>
          <div style="font-size: 0.88rem; color: #475569; margin-top: 2px;">${item.detail}</div>
        </div>
        <span style="padding: 4px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 600; white-space: nowrap; background: ${bg}; color: ${color};">
          ${item.status}
        </span>
      </div>
    `;
  }).join("");

// Render Key Habit Factors
  $("factorsList").innerHTML = keyFactors.map((item) => {
    const badgeClass = item.status === "Risk" ? "badge-risk" : "badge-pos";
    return `
      <div class="insight-item">
        <div>
          <strong>${item.factor}</strong>
          <div class="insight-sub">${item.detail}</div>
        </div>
        <span class="badge ${badgeClass}">${item.status}</span>
      </div>
    `;
  }).join("");

  // Render What-If Simulator
  $("whatIfList").innerHTML = whatIfScenarios.map((sim) => {
    const sign = sim.score_change >= 0 ? "+" : "";
    const deltaClass = sim.score_change >= 0 ? "delta-pos" : "delta-neg";
    return `
      <div class="insight-item">
        <strong>${sim.habit_change}</strong>
        <span style="white-space: nowrap;">
          Score: <strong>${sim.new_score.toFixed(2)}</strong>
          <span class="${deltaClass}">(${sign}${sim.score_change.toFixed(2)})</span>
        </span>
      </div>
    `;
  }).join("");
}

// General habit suggestions only. They do not interpret the model's score.
function buildTips(p) {
  const tips = [
    ["fa-moon", "Keep a steady sleep schedule. Going to bed and waking at similar times helps most people feel more rested."],
    ["fa-person-walking", "Short daily movement, such as a 20–30 minute walk, is an easy way to build an activity habit."],
    ["fa-mobile-screen", "Try phone-free windows, for example during meals and the hour before bed."],
    ["fa-comments", "Talk with friends, family or a counsellor when things feel heavy. You don't have to handle stress alone."]
  ];
  if (p.avg_daily_usage_hours >= 6) tips.push(["fa-hourglass-half", "Your daily usage is on the higher side. Screen-time limits in your phone settings can help you see where the hours go."]);
  if (p.sleep_hours_per_night < 7) tips.push(["fa-bed", "You reported under 7 hours of sleep. Many guidelines suggest 7–9 hours for adults, and more for teenagers."]);
  if (p.stress_level === "High" || p.stress_level === "Very High") tips.push(["fa-spa", "You reported high stress. Breathing exercises, breaks, and speaking to a trusted person or professional can help."]);
  return tips;
}

/* ---------- Retake + download ---------- */
$("retakeBtn").addEventListener("click", () => {
  state.answers = {}; state.lastResult = null;
  els.form.reset();
  document.querySelectorAll(".choice.selected").forEach((b) => b.classList.remove("selected"));
  ["age","usage","study","activity","sleep"].forEach((id) => $(id).dispatchEvent(new Event("input")));
  countryInput.value = "";
  els.results.hidden = true;
  goTo(1);
  els.assessment.scrollIntoView({ behavior: "smooth" });
});

$("downloadBtn").addEventListener("click", () => {
  if (!state.lastResult) return;
  const { payload, score, keyFactors, whatIfScenarios, date } = state.lastResult;
  const lines = [
    "MindScope – Mental Health Predictor",
    "Generated: " + date.toLocaleString(), "",
    "Predicted mental health score (from model): " + score.toFixed(2), "",
    "Key Habit Factors:",
    ...keyFactors.map((f) => `  - [${f.status}] ${f.factor}: ${f.detail}`), "",
    "What-If Scenarios:",
    ...whatIfScenarios.map((s) => `  - ${s.habit_change} -> ${s.new_score.toFixed(2)} (${s.score_change >= 0 ? "+" : ""}${s.score_change.toFixed(2)})`), "",
    "Inputs:",
    ...Object.entries(payload).map(([k, v]) => `  ${k}: ${v}`), "",
    "Disclaimer: educational ML prediction tool. Not a medical diagnosis."
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "mindscope-results.txt" });
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
});

/* ---------- Init ---------- */
goTo(1);

/* ---------- Theme Toggle (Default: Dark) ---------- */
const themeBtn = $("themeBtn");
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("mindscope-theme", theme);
  const isLight = theme === "light";
  themeBtn.innerHTML = `<i class="fa-solid ${isLight ? "fa-moon" : "fa-sun"}"></i>`;
  themeBtn.title = isLight ? "Switch to Dark Mode" : "Switch to Light Mode";
}
applyTheme(localStorage.getItem("mindscope-theme") || "dark");
themeBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "light" ? "dark" : "light");
});

/* ---------- Calming Ambient Wellness Sound (Ocean Waves + Soft Chimes) ---------- */
const audioBtn = $("audioBtn");
let audioCtx = null;
let isPlaying = false;
let masterGain = null;
let chimeTimer = null;

function createPinkNoiseBuffer(ctx) {
  const bufferSize = ctx.sampleRate * 5;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
    b6 = white * 0.115926;
  }
  return buffer;
}

function playSoftChime() {
  if (!audioCtx || !isPlaying) return;
  const notes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25]; // Soft C-major pentatonic
  const freq = notes[Math.floor(Math.random() * notes.length)];
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const noteGain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);

  // Slow 2s fade in, 3.5s fade out
  noteGain.gain.setValueAtTime(0.0001, now);
  noteGain.gain.linearRampToValueAtTime(0.035, now + 2.0);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.5);

  osc.connect(noteGain);
  noteGain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 5.6);
}

function toggleAmbientAudio() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();

    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(audioCtx.destination);

    // 1. Soft Ocean Wave Layer
    const noise = audioCtx.createBufferSource();
    noise.buffer = createPinkNoiseBuffer(audioCtx);
    noise.loop = true;

    const waveFilter = audioCtx.createBiquadFilter();
    waveFilter.type = "lowpass";
    waveFilter.frequency.value = 300;

    // Slow breathing LFO to make the waves roll in and out gently
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    lfo.frequency.value = 0.11; // ~9 second wave cycle
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain);
    lfoGain.connect(waveFilter.frequency);

    noise.connect(waveFilter);
    waveFilter.connect(masterGain);
    noise.start();
    lfo.start();

    // 2. Gentle Periodic Chimes
    chimeTimer = setInterval(playSoftChime, 5500);
  }

  if (audioCtx.state === "suspended") audioCtx.resume();

  isPlaying = !isPlaying;
  const now = audioCtx.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setTargetAtTime(isPlaying ? 0.7 : 0.0001, now, 0.5);

  if (isPlaying) playSoftChime();

  audioBtn.classList.toggle("playing", isPlaying);
  audioBtn.innerHTML = `<i class="fa-solid ${isPlaying ? "fa-volume-high" : "fa-volume-xmark"}"></i>`;
  audioBtn.title = isPlaying ? "Ambient Sound (On)" : "Ambient Sound (Off)";
}

audioBtn.addEventListener("click", toggleAmbientAudio);