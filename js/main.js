/* =========================================================
   MediCare Uni - main.js (FULL FIXED VERSION)
   - Robust selectors (works even if IDs differ)
   - Search + Department filter + Sort work correctly
   - Department filter auto-populates
   - Appointments counter updates
========================================================= */

/* ===================== DATA ===================== */

const departments = {
  "General Medicine": ["Dr. Ahmed Hassan", "Dr. Sara Khalid"],
  "Dentistry": ["Dr. Omar Ali", "Dr. Lina Kareem"],
  "Dermatology": ["Dr. Noor Ibrahim", "Dr. Fatima Saleh"],
  "Cardiology": ["Dr. Youssef Nabil"],
  "Pediatrics": ["Dr. Huda Saeed"],
};

/* ===================== STATE ===================== */

const STORAGE_KEY = "medicare_appointments";
window.appointments = window.appointments || [];

/* ===================== BOOKING REFS ===================== */

let viewYear, viewMonth;

let selectedDateEl,
  selectedTimeEl,
  calendarEl,
  monthLabelEl,
  calPrevBtn,
  calNextBtn,
  timeSlotsEl,
  slotHintEl;

let sumDept, sumDoctor, sumDate, sumTime;

let deptEl, doctorEl;

/* ===================== APPOINTMENTS CONTROLS REFS ===================== */

let apptSearchEl = null;
let apptDeptFilterEl = null;
let apptSortEl = null;

/* =========================================================
   INIT
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  initReveal();
  initSmoothAnchors();
  initNavbar();

  cacheBookingElements();
  populateDepartments();
  initCalendar();

  initAppointments(); // loads storage + wires controls + renders table
  updateSummary();
});

/* =========================================================
   UTIL: robust element getter
========================================================= */

function pickEl(...selectors) {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  return null;
}

/* =========================================================
   REVEAL
========================================================= */

function initReveal() {
  const items = document.querySelectorAll(".reveal");

  setTimeout(() => {
    items.forEach((el, i) => setTimeout(() => el.classList.add("is-visible"), i * 90));
  }, 150);

  const observer = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("is-visible")),
    { threshold: 0.15 }
  );

  items.forEach((el) => observer.observe(el));
}

/* =========================================================
   SMOOTH ANCHORS
========================================================= */

function initSmoothAnchors() {
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;

    const id = link.getAttribute("href");
    if (!id || id === "#") return;

    const target = document.querySelector(id);
    if (!target) return;

    e.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

/* =========================================================
   NAVBAR
========================================================= */

function initNavbar() {
  const navbar = document.querySelector(".navbar");
  const toggle = document.getElementById("menuToggle");
  const links = document.querySelector(".navbar__links");

  window.addEventListener("scroll", () => {
    if (!navbar) return;
    navbar.classList.toggle("scrolled", window.scrollY > 50);
  });

  if (toggle && links) toggle.addEventListener("click", () => links.classList.toggle("active"));
}

/* =========================================================
   BOOKING CACHE
========================================================= */

function cacheBookingElements() {
  selectedDateEl = document.getElementById("selectedDate");
  selectedTimeEl = document.getElementById("selectedTime");
  calendarEl = document.getElementById("calendar");
  monthLabelEl = document.getElementById("monthLabel");
  calPrevBtn = document.getElementById("calPrev");
  calNextBtn = document.getElementById("calNext");
  timeSlotsEl = document.getElementById("timeSlots");
  slotHintEl = document.getElementById("slotHint");

  sumDept = document.getElementById("sumDept");
  sumDoctor = document.getElementById("sumDoctor");
  sumDate = document.getElementById("sumDate");
  sumTime = document.getElementById("sumTime");

  deptEl = document.getElementById("department");
  doctorEl = document.getElementById("doctor");
}

/* =========================================================
   DEPARTMENT -> DOCTOR SELECTS
========================================================= */

function populateDepartments() {
  if (!deptEl || !doctorEl) return;

  // prevent duplicate options if code runs twice
  if (deptEl.dataset.filled === "1") return;
  deptEl.dataset.filled = "1";

  Object.keys(departments).forEach((dep) => {
    const option = document.createElement("option");
    option.value = dep;
    option.textContent = dep;
    deptEl.appendChild(option);
  });

  deptEl.addEventListener("change", () => {
    const dep = deptEl.value;

    doctorEl.innerHTML = `<option value="" disabled selected>Choose doctor</option>`;
    doctorEl.disabled = false;

    (departments[dep] || []).forEach((doc) => {
      const option = document.createElement("option");
      option.value = doc;
      option.textContent = doc;
      doctorEl.appendChild(option);
    });

    if (selectedTimeEl) selectedTimeEl.value = "";
    updateSummary();
    renderSlots();
  });

  doctorEl.addEventListener("change", () => {
    if (selectedTimeEl) selectedTimeEl.value = "";
    updateSummary();
    renderSlots();
  });
}

/* =========================================================
   CALENDAR
========================================================= */

function initCalendar() {
  if (!calendarEl) return;

  const today = new Date();
  viewYear = today.getFullYear();
  viewMonth = today.getMonth();

  renderCalendar();
  renderSlots();

  calPrevBtn?.addEventListener("click", () => {
    viewMonth--;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear--;
    }
    renderCalendar();
  });

  calNextBtn?.addEventListener("click", () => {
    viewMonth++;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear++;
    }
    renderCalendar();
  });
}

function renderCalendar() {
  if (!calendarEl || !monthLabelEl || !selectedDateEl) return;

  calendarEl.innerHTML = "";

  const monthName = new Date(viewYear, viewMonth, 1).toLocaleString(undefined, { month: "long" });
  monthLabelEl.textContent = `${monthName} ${viewYear}`;

  const firstDay = new Date(viewYear, viewMonth, 1);
  const firstDow = (firstDay.getDay() + 6) % 7; // Monday first

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  for (let i = 0; i < firstDow; i++) {
    const empty = document.createElement("button");
    empty.type = "button";
    empty.className = "dayBtn dayBtn--empty";
    empty.tabIndex = -1;
    calendarEl.appendChild(empty);
  }

  const today = startOfDay(new Date());

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(viewYear, viewMonth, day);
    const iso = toISODate(d);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dayBtn";
    btn.textContent = String(day);

    const isPast = startOfDay(d) < today;
    if (isPast) btn.classList.add("dayBtn--disabled");
    if (toISODate(today) === iso) btn.classList.add("dayBtn--today");
    if (selectedDateEl.value === iso) btn.classList.add("dayBtn--selected");

    btn.addEventListener("click", () => {
      if (isPast) return;
      selectedDateEl.value = iso;
      if (selectedTimeEl) selectedTimeEl.value = "";
      updateSummary();
      renderCalendar();
      renderSlots();
    });

    calendarEl.appendChild(btn);
  }
}

/* =========================================================
   TIME SLOTS
========================================================= */

function renderSlots() {
  if (!timeSlotsEl || !slotHintEl || !selectedDateEl || !selectedTimeEl) return;

  timeSlotsEl.innerHTML = "";

  const department = deptEl?.value;
  const doctor = doctorEl?.value;
  const date = selectedDateEl.value;

  if (!department || !doctor || !date) {
    slotHintEl.textContent = "Choose department + doctor + date to see available times.";
    return;
  }

  slotHintEl.textContent = "Select an available time slot.";

  const slots = generateSlots([
    { start: "09:00", end: "12:30", stepMin: 30 },
    { start: "14:00", end: "17:30", stepMin: 30 },
  ]);

  const booked = (window.appointments || [])
    .filter((a) => a.doctor === doctor && a.date === date)
    .map((a) => a.time);

  slots.forEach((t) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slotBtn";
    btn.textContent = t;

    const isBooked = booked.includes(t);
    if (isBooked) btn.classList.add("slotBtn--disabled");
    if (selectedTimeEl.value === t) btn.classList.add("slotBtn--selected");

    btn.addEventListener("click", () => {
      if (isBooked) return;
      selectedTimeEl.value = t;
      updateSummary();
      renderSlots();
    });

    timeSlotsEl.appendChild(btn);
  });
}

/* =========================================================
   SUMMARY
========================================================= */

function updateSummary() {
  if (!sumDept) return;
  sumDept.textContent = deptEl?.value || "—";
  sumDoctor.textContent = doctorEl?.value || "—";
  sumDate.textContent = selectedDateEl?.value || "—";
  sumTime.textContent = selectedTimeEl?.value || "—";
}

/* =========================================================
   APPOINTMENTS SYSTEM
========================================================= */

function initAppointments() {
  const form = document.getElementById("appointmentForm");
  if (!form) return;

  loadAppointments();
  cacheAppointmentsControls();
  fillDepartmentFilterOptions();
  wireAppointmentsControls();

  applyAppointmentsView(); // initial render
  renderSlots(); // disable booked times

  const resetBtn = document.getElementById("resetBtn");
  resetBtn?.addEventListener("click", () => {
    form.reset();
    if (doctorEl) {
      doctorEl.disabled = true;
      doctorEl.innerHTML = `<option value="" disabled selected>Choose doctor</option>`;
    }
    if (selectedDateEl) selectedDateEl.value = "";
    if (selectedTimeEl) selectedTimeEl.value = "";
    showMessage("", "");
    updateSummary();
    renderCalendar();
    renderSlots();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const fullName = document.getElementById("fullName")?.value.trim();
    const phone = document.getElementById("phone")?.value.trim();
    const department = deptEl?.value;
    const doctor = doctorEl?.value;
    const date = selectedDateEl?.value;
    const time = selectedTimeEl?.value;
    const notes = document.getElementById("notes")?.value.trim() || "";

    if (!fullName || !phone || !department || !doctor || !date || !time) {
      showMessage("Please complete all required fields and select date + time.", "error");
      return;
    }

    const exists = window.appointments.some(
      (a) => a.doctor === doctor && a.date === date && a.time === time
    );
    if (exists) {
      showMessage("This time slot is already booked. Please choose another time.", "error");
      return;
    }

    window.appointments.push({
      id: makeId(),
      fullName,
      phone,
      department,
      doctor,
      date,
      time,
      notes,
      createdAt: Date.now(),
    });

    saveAppointments();
    showMessage("Appointment added successfully.", "success");

    applyAppointmentsView();
    renderSlots();
  });
}

/* ---------- Find controls robustly ---------- */

function cacheAppointmentsControls() {
  // Try IDs first (if you have them)
  apptSearchEl = pickEl("#searchInput", "#search", ".controls input[type='text']", ".controls input");
  apptDeptFilterEl = pickEl("#filterDepartment", "#deptFilter", ".controls select");
  apptSortEl = pickEl("#sortSelect", "#sort", ".controls select:nth-of-type(2)");

  // If there are 2 selects in controls: first is dept, second is sort
  const controls = document.querySelector(".controls");
  if (controls) {
    const selects = controls.querySelectorAll("select");
    if (selects.length >= 1) apptDeptFilterEl = apptDeptFilterEl || selects[0];
    if (selects.length >= 2) apptSortEl = apptSortEl || selects[1];
  }
}

/* ---------- Fill department filter with options ---------- */

function fillDepartmentFilterOptions() {
  if (!apptDeptFilterEl) return;

  // prevent duplicate filling
  if (apptDeptFilterEl.dataset.filled === "1") return;
  apptDeptFilterEl.dataset.filled = "1";

  // Keep existing first option if it's "All"
  apptDeptFilterEl.innerHTML = "";

  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = "All Departments";
  apptDeptFilterEl.appendChild(allOpt);

  Object.keys(departments).forEach((dep) => {
    const opt = document.createElement("option");
    opt.value = dep;
    opt.textContent = dep;
    apptDeptFilterEl.appendChild(opt);
  });
}

/* ---------- Wire search/filter/sort events ---------- */

function wireAppointmentsControls() {
  apptSearchEl?.addEventListener("input", applyAppointmentsView);
  apptDeptFilterEl?.addEventListener("change", applyAppointmentsView);
  apptSortEl?.addEventListener("change", applyAppointmentsView);
}

/* ---------- Apply search + filter + sort together ---------- */

function applyAppointmentsView() {
  const search = (apptSearchEl?.value || "").trim().toLowerCase();
  const deptFilter = apptDeptFilterEl?.value || "";
  const sortKey = (apptSortEl?.value || "newest").trim();

  let list = [...window.appointments];

  // filter by department
  if (deptFilter) list = list.filter((a) => a.department === deptFilter);

  // search
  if (search) {
    list = list.filter((a) => {
      const hay = `${a.fullName} ${a.phone} ${a.department} ${a.doctor} ${a.date} ${a.time}`.toLowerCase();
      return hay.includes(search);
    });
  }

  // sort (support many possible values)
  list = sortAppointmentsList(list, sortKey);

  renderAppointments(list);
}

/* ---------- Sorting that supports many value names ---------- */

function sortAppointmentsList(list, key) {
  const out = [...list];

  const k = key.toLowerCase();

  // newest / oldest
  if (k.includes("new")) out.sort((a, b) => b.createdAt - a.createdAt);
  else if (k.includes("old")) out.sort((a, b) => a.createdAt - b.createdAt);

  // name
  else if (k.includes("name")) out.sort((a, b) => a.fullName.localeCompare(b.fullName));

  // doctor
  else if (k.includes("doctor")) out.sort((a, b) => a.doctor.localeCompare(b.doctor));

  // department
  else if (k.includes("dept")) out.sort((a, b) => a.department.localeCompare(b.department));

  // date/time (upcoming first)
  else if (k.includes("date")) {
    out.sort((a, b) => {
      const aT = new Date(`${a.date}T${a.time}`).getTime();
      const bT = new Date(`${b.date}T${b.time}`).getTime();
      return aT - bT;
    });
  }

  // fallback: newest
  else out.sort((a, b) => b.createdAt - a.createdAt);

  return out;
}

/* ---------- Render table ---------- */

function renderAppointments(data) {
  const body = document.getElementById("appointmentsBody");
  const empty = document.getElementById("emptyState");
  if (!body) return;

  body.innerHTML = "";

  updateAppointmentsCount();

  if (!data || data.length === 0) {
    if (empty) empty.style.display = "block";
    return;
  }
  if (empty) empty.style.display = "none";

  data.forEach((a) => {
    const row = document.createElement("div");
    row.className = "table__row";
    row.innerHTML = `
      <div class="cell">${escapeHtml(a.fullName)}</div>
      <div class="cell">${escapeHtml(a.phone)}</div>
      <div class="cell">${escapeHtml(a.department)}</div>
      <div class="cell">${escapeHtml(a.doctor)}</div>
      <div class="cell">${escapeHtml(a.date)} ${escapeHtml(a.time)}</div>
      <div class="cell">
        <div class="actions">
          <button class="smallBtn smallBtn--delete" data-id="${a.id}">Delete</button>
        </div>
      </div>
    `;
    body.appendChild(row);
  });

  // delete (single handler)
  body.onclick = (e) => {
    const btn = e.target.closest(".smallBtn--delete");
    if (!btn) return;

    const id = btn.getAttribute("data-id");
    window.appointments = window.appointments.filter((a) => a.id !== id);
    saveAppointments();

    applyAppointmentsView();
    renderSlots();
  };
}

/* ---------- Counter ---------- */

function updateAppointmentsCount() {
  const countEl = document.getElementById("appointmentsCount");
  if (!countEl) return;
  countEl.textContent = String(window.appointments.length);
}

/* =========================================================
   STORAGE
========================================================= */

function loadAppointments() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : [];
    window.appointments = Array.isArray(data) ? data : [];
  } catch {
    window.appointments = [];
  }
}

function saveAppointments() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(window.appointments));
  } catch {}
}

/* =========================================================
   UI HELPERS
========================================================= */

function showMessage(text, type) {
  const el = document.getElementById("formMessage");
  if (!el) return;

  el.textContent = text || "";
  el.classList.remove("success", "error");
  if (type) el.classList.add(type);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* =========================================================
   TIME HELPERS
========================================================= */

function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${da}`;
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function fromMinutes(min) {
  const h = String(Math.floor(min / 60)).padStart(2, "0");
  const m = String(min % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function generateSlots(windows) {
  const out = [];
  windows.forEach((w) => {
    const start = toMinutes(w.start);
    const end = toMinutes(w.end);
    for (let m = start; m <= end; m += w.stepMin) out.push(fromMinutes(m));
  });
  return out;
}

function makeId() {
  return (crypto?.randomUUID && crypto.randomUUID()) || String(Date.now());
}
const scrollUp = document.getElementById("scrollUp");
const scrollDown = document.getElementById("scrollDown");

scrollUp.addEventListener("click", () => {
  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
});

scrollDown.addEventListener("click", () => {
  window.scrollTo({
    top: document.body.scrollHeight,
    behavior: "smooth"
  });
});