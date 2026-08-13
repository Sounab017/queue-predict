/* ---------------------------------------------------------
   QueueWell — hospital queue demo
   All data is mocked client-side with localStorage. There is
   no real backend; the "live" queue movement is simulated on
   a timer so the UI behaves like a working product. Swap the
   functions in the DATA LAYER section for real API calls when
   you're ready to connect a backend.
--------------------------------------------------------- */

/* ---------------- DATA LAYER (mock) ---------------- */

const DB_USERS = "qw_users";
const DB_SESSION = "qw_session";
const DB_QUEUES = "qw_queues"; // per department+location simulated queue counts

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getUsers() { return loadJSON(DB_USERS, []); }
function saveUsers(users) { saveJSON(DB_USERS, users); }

function getSession() { return loadJSON(DB_SESSION, null); }
function setSession(session) { saveJSON(DB_SESSION, session); }
function clearSession() { localStorage.removeItem(DB_SESSION); }

// Ambient "people already in line" per department, so the dashboard
// snapshot and a newly generated token both feel grounded in a live system.
function getQueues() {
  let q = loadJSON(DB_QUEUES, null);
  if (!q) {
    q = {
      "General OPD": 9,
      "Cardiology": 4,
      "Orthopedics": 6,
      "Pediatrics": 5,
      "Dermatology": 3,
      "Radiology / Scans": 7,
    };
    saveJSON(DB_QUEUES, q);
  }
  return q;
}
function saveQueues(q) { saveJSON(DB_QUEUES, q); }

/* ---------------- ELEMENTS ---------------- */

const viewAuth = document.getElementById("view-auth");
const viewDashboard = document.getElementById("view-dashboard");
const viewQueue = document.getElementById("view-queue");

const userBox = document.getElementById("userBox");
const userGreeting = document.getElementById("userGreeting");
const logoutBtn = document.getElementById("logoutBtn");

const tabLogin = document.getElementById("tabLogin");
const tabSignup = document.getElementById("tabSignup");
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const loginError = document.getElementById("loginError");
const signupError = document.getElementById("signupError");

const serviceSelect = document.getElementById("serviceSelect");
const locationSelect = document.getElementById("locationSelect");
const joinForm = document.getElementById("joinForm");
const deptPreview = document.getElementById("deptPreview");
const deptPreviewText = document.getElementById("deptPreviewText");
const peekGrid = document.getElementById("peekGrid");

const queueDeptLine = document.getElementById("queueDeptLine");
const tokenNumberEl = document.getElementById("tokenNumber");
const peopleAheadEl = document.getElementById("peopleAhead");
const estWaitEl = document.getElementById("estWait");
const avgServiceEl = document.getElementById("avgService");
const issuedAtEl = document.getElementById("issuedAt");
const turnBanner = document.getElementById("turnBanner");
const statusFill = document.getElementById("statusFill");
const statusNote = document.getElementById("statusNote");
const leaveBtn = document.getElementById("leaveBtn");

const toastEl = document.getElementById("toast");

let tickTimer = null;
let toastTimer = null;

/* ---------------- VIEW SWITCHING ---------------- */

function showView(name) {
  viewAuth.hidden = name !== "auth";
  viewDashboard.hidden = name !== "dashboard";
  viewQueue.hidden = name !== "queue";
}

function refreshUserBox() {
  const session = getSession();
  if (session) {
    userBox.hidden = false;
    userGreeting.textContent = `Hi, ${session.name.split(" ")[0]}`;
  } else {
    userBox.hidden = true;
  }
}

function toast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
}

/* ---------------- AUTH ---------------- */

tabLogin.addEventListener("click", () => switchTab("login"));
tabSignup.addEventListener("click", () => switchTab("signup"));

function switchTab(which) {
  const isLogin = which === "login";
  tabLogin.classList.toggle("active", isLogin);
  tabSignup.classList.toggle("active", !isLogin);
  tabLogin.setAttribute("aria-selected", String(isLogin));
  tabSignup.setAttribute("aria-selected", String(!isLogin));
  loginForm.hidden = !isLogin;
  signupForm.hidden = isLogin;
  loginError.hidden = true;
  signupError.hidden = true;
}

signupForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim().toLowerCase();
  const password = document.getElementById("signupPassword").value;

  if (password.length < 6) {
    signupError.textContent = "Password should be at least 6 characters.";
    signupError.hidden = false;
    return;
  }

  const users = getUsers();
  if (users.some(u => u.email === email)) {
    signupError.textContent = "An account with this email already exists — try logging in instead.";
    signupError.hidden = false;
    return;
  }

  users.push({ name, email, password });
  saveUsers(users);
  setSession({ name, email });
  refreshUserBox();
  toast(`Welcome, ${name.split(" ")[0]}.`);
  enterApp();
});

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value;

  const users = getUsers();
  const match = users.find(u => u.email === email && u.password === password);
  if (!match) {
    loginError.textContent = "We couldn't match that email and password. Check them and try again.";
    loginError.hidden = false;
    return;
  }
  setSession({ name: match.name, email: match.email });
  refreshUserBox();
  toast(`Welcome back, ${match.name.split(" ")[0]}.`);
  enterApp();
});

logoutBtn.addEventListener("click", () => {
  clearSession();
  stopTicking();
  refreshUserBox();
  switchTab("login");
  showView("auth");
});

/* ---------------- DASHBOARD ---------------- */

function renderPeek() {
  const queues = getQueues();
  peekGrid.innerHTML = "";
  Object.entries(queues).forEach(([dept, count]) => {
    const div = document.createElement("div");
    div.className = "peek-card";
    div.innerHTML = `<p class="peek-dept">${dept}</p><p class="peek-count">${count} in queue</p>`;
    peekGrid.appendChild(div);
  });
}

serviceSelect.addEventListener("change", () => {
  const opt = serviceSelect.selectedOptions[0];
  if (!opt || !opt.value) { deptPreview.hidden = true; return; }
  const avg = opt.dataset.avg;
  const queues = getQueues();
  const ahead = queues[opt.value] ?? 0;
  deptPreviewText.textContent = `${ahead} people currently waiting · ~${avg} min per patient`;
  deptPreview.hidden = false;
});

joinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const deptOpt = serviceSelect.selectedOptions[0];
  const locOpt = locationSelect.selectedOptions[0];
  if (!deptOpt || !deptOpt.value || !locOpt || !locOpt.value) return;

  const dept = deptOpt.value;
  const avgService = Number(deptOpt.dataset.avg);
  const location = locOpt.value;

  const queues = getQueues();
  const peopleAhead = queues[dept] ?? 0;

  const token = generateToken(dept);
  const ticket = {
    dept,
    location,
    token,
    avgService,
    peopleAhead,
    issuedAt: Date.now(),
  };
  saveJSON("qw_active_ticket", ticket);
  toast(`Token ${token} generated.`);
  renderQueueView(ticket);
  showView("queue");
  startTicking();
});

function deptPrefix(dept) {
  const map = {
    "General OPD": "G",
    "Cardiology": "C",
    "Orthopedics": "O",
    "Pediatrics": "P",
    "Dermatology": "D",
    "Radiology / Scans": "R",
  };
  return map[dept] || "T";
}

function generateToken(dept) {
  const n = Math.floor(Math.random() * 90) + 10; // 2-digit running number
  return `${deptPrefix(dept)}-${n}`;
}

/* ---------------- QUEUE / TICKET VIEW ---------------- */

function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function renderQueueView(ticket) {
  queueDeptLine.textContent = `${ticket.dept} · ${ticket.location}`;
  tokenNumberEl.textContent = ticket.token;
  peopleAheadEl.textContent = ticket.peopleAhead;
  estWaitEl.textContent = `${ticket.peopleAhead * ticket.avgService} min`;
  avgServiceEl.textContent = `${ticket.avgService} min`;
  issuedAtEl.textContent = fmtTime(ticket.issuedAt);
  updateStatusUI(ticket);
}

function updateStatusUI(ticket) {
  const total = Math.max(ticket.initialAhead || ticket.peopleAhead || 1, 1);
  const progressed = total - ticket.peopleAhead;
  const pct = Math.min(100, Math.round((progressed / total) * 100));
  statusFill.style.width = `${pct}%`;

  if (ticket.peopleAhead <= 0) {
    statusNote.textContent = "It's your turn now — please proceed to the counter.";
    turnBanner.hidden = false;
  } else if (ticket.peopleAhead <= 2) {
    statusNote.textContent = `Almost there — only ${ticket.peopleAhead} ${ticket.peopleAhead === 1 ? "person" : "people"} ahead of you.`;
    turnBanner.hidden = false;
  } else {
    statusNote.textContent = `${ticket.peopleAhead} people ahead · updates automatically.`;
    turnBanner.hidden = true;
  }
}

function startTicking() {
  stopTicking();
  const ticket = loadJSON("qw_active_ticket", null);
  if (!ticket) return;
  if (!ticket.initialAhead) {
    ticket.initialAhead = ticket.peopleAhead;
    saveJSON("qw_active_ticket", ticket);
  }
  let notifiedNearTurn = false;

  tickTimer = setInterval(() => {
    const t = loadJSON("qw_active_ticket", null);
    if (!t) { stopTicking(); return; }

    if (t.peopleAhead > 0) {
      t.peopleAhead -= 1;
      saveJSON("qw_active_ticket", t);

      // also nudge the ambient department counter down so the
      // dashboard snapshot stays consistent with this ticket
      const queues = getQueues();
      if (queues[t.dept] > 0) {
        queues[t.dept] -= 1;
        saveQueues(queues);
      }
    }

    renderQueueView(t);

    if (t.peopleAhead <= 2 && !notifiedNearTurn) {
      notifiedNearTurn = true;
      toast("You're almost up — get ready.");
      maybeBrowserNotify(t);
    }

    if (t.peopleAhead <= 0) {
      stopTicking();
    }
  }, 4000);
}

function stopTicking() {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = null;
}

function maybeBrowserNotify(ticket) {
  if (!("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification("QueueWell", { body: `Your turn for ${ticket.dept} is almost here.` });
  } else if (Notification.permission !== "denied") {
    Notification.requestPermission().then(perm => {
      if (perm === "granted") {
        new Notification("QueueWell", { body: `Your turn for ${ticket.dept} is almost here.` });
      }
    });
  }
}

leaveBtn.addEventListener("click", () => {
  stopTicking();
  localStorage.removeItem("qw_active_ticket");
  toast("You've left the queue.");
  serviceSelect.value = "";
  locationSelect.value = "";
  deptPreview.hidden = true;
  renderPeek();
  showView("dashboard");
});

/* ---------------- BOOTSTRAP ---------------- */

function enterApp() {
  const activeTicket = loadJSON("qw_active_ticket", null);
  renderPeek();
  if (activeTicket) {
    renderQueueView(activeTicket);
    showView("queue");
    startTicking();
  } else {
    showView("dashboard");
  }
}

(function init() {
  refreshUserBox();
  const session = getSession();
  if (session) {
    enterApp();
  } else {
    switchTab("login");
    showView("auth");
  }
})();
