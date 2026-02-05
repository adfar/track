const STORAGE_KEY = "shift-tracker-v1";

const STATUS_OPTIONS = [
  { value: "clocked_in", label: "Clocked In", short: "In" },
  { value: "on_break", label: "On Break", short: "Break" },
  { value: "on_lunch", label: "On Lunch", short: "Lunch" },
  { value: "late", label: "Late", short: "Late" },
  { value: "absent", label: "Absent", short: "Out" },
];

const FILTER_OPTIONS = [
  { value: "all", label: "All", short: "All" },
  ...STATUS_OPTIONS,
];

const PHASES = [
  { key: "break1", label: "1st Break", short: "B1" },
  { key: "lunch", label: "Lunch", short: "L" },
  { key: "break2", label: "2nd Break", short: "B2" },
];

const PHASE_SEQUENCE = ["pending", "active", "done"];
const PHASE_LABELS = {
  pending: "Soon",
  active: "Now",
  done: "Done",
};

const dom = {
  addEmployeeBtn: document.getElementById("addEmployeeBtn"),
  cancelBtn: document.getElementById("cancelBtn"),
  deleteEmployeeBtn: document.getElementById("deleteEmployeeBtn"),
  dialogTitle: document.getElementById("dialogTitle"),
  employeeDialog: document.getElementById("employeeDialog"),
  employeeForm: document.getElementById("employeeForm"),
  employeeList: document.getElementById("employeeList"),
  employeeName: document.getElementById("employeeName"),
  employeeTemplate: document.getElementById("employeeCardTemplate"),
  emptyState: document.getElementById("emptyState"),
  installBtn: document.getElementById("installBtn"),
  statusSummary: document.getElementById("statusSummary"),
  shiftStart: document.getElementById("shiftStart"),
  shiftEnd: document.getElementById("shiftEnd"),
  break1: document.getElementById("break1"),
  lunch: document.getElementById("lunch"),
  break2: document.getElementById("break2"),
  isMinor: document.getElementById("isMinor"),
};

const state = {
  activeFilter: "all",
  editTargetId: null,
  employees: loadEmployees(),
  installPrompt: null,
};

function createId() {
  if (globalThis.crypto && globalThis.crypto.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `emp-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizePhase(value) {
  return PHASE_SEQUENCE.includes(value) ? value : "pending";
}

function normalizeEmployee(employee) {
  if (!employee || typeof employee !== "object") {
    return null;
  }

  const normalizedStatus = STATUS_OPTIONS.some((option) => option.value === employee.status)
    ? employee.status
    : "clocked_in";

  return {
    id: typeof employee.id === "string" ? employee.id : createId(),
    name: typeof employee.name === "string" ? employee.name.trim() : "",
    shiftStart: typeof employee.shiftStart === "string" ? employee.shiftStart : "",
    shiftEnd: typeof employee.shiftEnd === "string" ? employee.shiftEnd : "",
    break1: typeof employee.break1 === "string" ? employee.break1 : "",
    lunch: typeof employee.lunch === "string" ? employee.lunch : "",
    break2: typeof employee.break2 === "string" ? employee.break2 : "",
    isMinor: employee.isMinor === true,
    status: normalizedStatus,
    phases: {
      break1: normalizePhase(employee.phases?.break1),
      lunch: normalizePhase(employee.phases?.lunch),
      break2: normalizePhase(employee.phases?.break2),
    },
  };
}

function loadEmployees() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map(normalizeEmployee)
      .filter((employee) => employee && employee.name.length > 0);
  } catch {
    return [];
  }
}

function saveEmployees() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.employees));
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) {
    return null;
  }

  const [hourPart, minutePart] = timeStr.split(":");
  const hour = Number(hourPart);
  const minute = Number(minutePart);

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return null;
  }

  return hour * 60 + minute;
}

function validateMinorLunchTime(shiftStart, lunch) {
  const startMinutes = parseTimeToMinutes(shiftStart);
  const lunchMinutes = parseTimeToMinutes(lunch);

  if (startMinutes === null || lunchMinutes === null) {
    return true;
  }

  const maxLunchMinutes = startMinutes + 5 * 60;
  return lunchMinutes <= maxLunchMinutes;
}

function formatTime(value) {
  if (!value) {
    return "--";
  }

  const [hourPart, minutePart] = value.split(":");
  const hour = Number(hourPart);
  const minute = Number(minutePart);

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return value;
  }

  const date = new Date();
  date.setHours(hour, minute, 0, 0);

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function clearActivePhases(employee) {
  for (const phase of PHASES) {
    if (employee.phases[phase.key] === "active") {
      employee.phases[phase.key] = "pending";
    }
  }
}

function hasActivePhase(employee) {
  return PHASES.some((phase) => employee.phases[phase.key] === "active");
}

function activatePhase(employee, key) {
  for (const phase of PHASES) {
    if (phase.key !== key && employee.phases[phase.key] === "active") {
      employee.phases[phase.key] = "pending";
    }
  }

  employee.phases[key] = "active";
}

function getNextPhase(current) {
  const index = PHASE_SEQUENCE.indexOf(current);
  return PHASE_SEQUENCE[(index + 1) % PHASE_SEQUENCE.length];
}

function getPrecedingPhaseKeys(phaseKey) {
  const phaseIndex = PHASES.findIndex((p) => p.key === phaseKey);
  return PHASES.slice(0, phaseIndex).map((p) => p.key);
}

function canAdvancePhase(employee, phaseKey, nextPhase) {
  if (nextPhase === "pending") {
    return true;
  }

  const precedingKeys = getPrecedingPhaseKeys(phaseKey);

  for (const key of precedingKeys) {
    const precedingState = employee.phases[key];
    if (precedingState === "pending") {
      return false;
    }
  }

  return true;
}

function getEmployeeById(id) {
  return state.employees.find((employee) => employee.id === id);
}

function getVisibleEmployees() {
  if (state.activeFilter === "all") {
    return state.employees;
  }

  return state.employees.filter((employee) => employee.status === state.activeFilter);
}

function setActiveFilter(filterValue) {
  if (!FILTER_OPTIONS.some((option) => option.value === filterValue)) {
    return;
  }

  state.activeFilter = filterValue;
  render();
}

function renderStatusSummary() {
  dom.statusSummary.innerHTML = "";

  for (const option of FILTER_OPTIONS) {
    const count = option.value === "all"
      ? state.employees.length
      : state.employees.filter((employee) => employee.status === option.value).length;

    const button = document.createElement("button");
    button.type = "button";
    button.className = `summary-pill ${option.value === "all" ? "status-all" : `status-${option.value}`}`;

    if (state.activeFilter === option.value) {
      button.classList.add("summary-pill-active");
    }

    button.innerHTML = `<span>${option.label}</span><strong>${count}</strong>`;
    button.addEventListener("click", () => setActiveFilter(option.value));
    dom.statusSummary.append(button);
  }
}

function populateStatusSelect(select, value) {
  select.innerHTML = "";

  for (const option of STATUS_OPTIONS) {
    const optionNode = document.createElement("option");
    optionNode.value = option.value;
    optionNode.textContent = option.label;
    select.append(optionNode);
  }

  select.value = value;
}

function renderEmployees() {
  const visibleEmployees = getVisibleEmployees();

  dom.employeeList.innerHTML = "";
  dom.emptyState.hidden = visibleEmployees.length > 0;

  if (visibleEmployees.length === 0) {
    dom.emptyState.textContent = state.employees.length === 0
      ? "No employees yet. Tap Add Employee to get started."
      : "No employees match this filter.";
  }

  for (let index = 0; index < visibleEmployees.length; index += 1) {
    const employee = visibleEmployees[index];
    const card = dom.employeeTemplate.content.firstElementChild.cloneNode(true);
    card.classList.add(`status-${employee.status}`);
    card.style.animationDelay = `${Math.min(index * 35, 280)}ms`;

    card.querySelector(".employee-name").textContent = employee.name;

    const minorBadge = card.querySelector(".minor-badge");
    minorBadge.hidden = !employee.isMinor;

    card.querySelector(".shift-window").textContent =
      `${formatTime(employee.shiftStart)} - ${formatTime(employee.shiftEnd)}`;

    const editLink = card.querySelector(".edit-link");
    editLink.addEventListener("click", () => openDialog(employee.id));

    const statusSelect = card.querySelector(".status-select");
    populateStatusSelect(statusSelect, employee.status);
    statusSelect.addEventListener("change", (event) => {
      updateEmployeeStatus(employee.id, event.target.value);
    });

    const phaseTrack = card.querySelector(".phase-track");
    for (const phase of PHASES) {
      const phaseState = employee.phases[phase.key];
      const phaseTime = formatTime(employee[phase.key]);
      const nextPhase = getNextPhase(phaseState);
      const canAdvance = canAdvancePhase(employee, phase.key, nextPhase);

      const phaseButton = document.createElement("button");
      phaseButton.type = "button";
      phaseButton.className = `phase-chip phase-${phaseState}`;
      phaseButton.disabled = !canAdvance;
      phaseButton.innerHTML = `<span>${phase.short}</span><strong>${phaseTime}</strong>`;

      if (phaseState !== "pending") {
        const phaseFlag = document.createElement("em");
        phaseFlag.className = "phase-flag";
        phaseFlag.textContent = PHASE_LABELS[phaseState];
        phaseButton.append(phaseFlag);
      }

      const ariaLabel = canAdvance
        ? `${phase.label} ${phaseTime}. ${PHASE_LABELS[phaseState]}. Tap to change.`
        : `${phase.label} ${phaseTime}. ${PHASE_LABELS[phaseState]}. Complete earlier events first.`;
      phaseButton.setAttribute("aria-label", ariaLabel);
      phaseButton.addEventListener("click", () => cyclePhase(employee.id, phase.key));
      phaseTrack.append(phaseButton);
    }

    dom.employeeList.append(card);
  }
}

function render() {
  renderStatusSummary();
  renderEmployees();
}

function commit() {
  saveEmployees();
  render();
}

function openDialog(employeeId = null) {
  const employee = employeeId ? getEmployeeById(employeeId) : null;

  state.editTargetId = employee ? employee.id : null;
  dom.employeeForm.reset();

  if (employee) {
    dom.dialogTitle.textContent = "Edit Employee";
    dom.deleteEmployeeBtn.hidden = false;
    dom.employeeName.value = employee.name;
    dom.isMinor.checked = employee.isMinor;
    dom.shiftStart.value = employee.shiftStart;
    dom.shiftEnd.value = employee.shiftEnd;
    dom.break1.value = employee.break1;
    dom.lunch.value = employee.lunch;
    dom.break2.value = employee.break2;
  } else {
    dom.dialogTitle.textContent = "Add Employee";
    dom.deleteEmployeeBtn.hidden = true;
  }

  if (typeof dom.employeeDialog.showModal === "function") {
    dom.employeeDialog.showModal();
  } else {
    dom.employeeDialog.setAttribute("open", "open");
  }
}

function closeDialog() {
  if (dom.employeeDialog.open && typeof dom.employeeDialog.close === "function") {
    dom.employeeDialog.close();
  } else {
    dom.employeeDialog.removeAttribute("open");
  }

  state.editTargetId = null;
}

function getFormPayload() {
  return {
    name: dom.employeeName.value.trim(),
    isMinor: dom.isMinor.checked,
    shiftStart: dom.shiftStart.value,
    shiftEnd: dom.shiftEnd.value,
    break1: dom.break1.value,
    lunch: dom.lunch.value,
    break2: dom.break2.value,
  };
}

function saveFromDialog() {
  const payload = getFormPayload();
  if (!payload.name) {
    dom.employeeName.reportValidity();
    return;
  }

  if (!payload.shiftStart) {
    window.alert("Shift start time is required.");
    dom.shiftStart.focus();
    return;
  }

  if (!payload.shiftEnd) {
    window.alert("Shift end time is required.");
    dom.shiftEnd.focus();
    return;
  }

  if (payload.isMinor && !validateMinorLunchTime(payload.shiftStart, payload.lunch)) {
    window.alert("Minor employees must have lunch scheduled within 5 hours of their shift start time.");
    dom.lunch.focus();
    return;
  }

  if (state.editTargetId) {
    const employee = getEmployeeById(state.editTargetId);
    if (employee) {
      Object.assign(employee, payload);
    }
  } else {
    state.employees.unshift({
      id: createId(),
      ...payload,
      status: "clocked_in",
      phases: {
        break1: "pending",
        lunch: "pending",
        break2: "pending",
      },
    });
  }

  commit();
  closeDialog();
}

function deleteFromDialog() {
  if (!state.editTargetId) {
    return;
  }

  const employee = getEmployeeById(state.editTargetId);
  if (!employee) {
    return;
  }

  const shouldDelete = window.confirm(`Delete ${employee.name}?`);
  if (!shouldDelete) {
    return;
  }

  state.employees = state.employees.filter((entry) => entry.id !== state.editTargetId);
  commit();
  closeDialog();
}

function updateEmployeeStatus(employeeId, statusValue) {
  const employee = getEmployeeById(employeeId);
  if (!employee) {
    return;
  }

  employee.status = statusValue;

  if (statusValue === "on_lunch") {
    activatePhase(employee, "lunch");
  } else if (statusValue === "on_break") {
    const breakKey = employee.phases.break1 !== "done" ? "break1" : "break2";
    activatePhase(employee, breakKey);
  } else {
    clearActivePhases(employee);
  }

  commit();
}

function cyclePhase(employeeId, phaseKey) {
  const employee = getEmployeeById(employeeId);
  if (!employee) {
    return;
  }

  const nextPhase = getNextPhase(employee.phases[phaseKey]);

  if (!canAdvancePhase(employee, phaseKey, nextPhase)) {
    return;
  }

  employee.phases[phaseKey] = nextPhase;

  if (nextPhase === "active") {
    activatePhase(employee, phaseKey);
    employee.status = phaseKey === "lunch" ? "on_lunch" : "on_break";
  } else if ((employee.status === "on_break" || employee.status === "on_lunch") && !hasActivePhase(employee)) {
    employee.status = "clocked_in";
  }

  commit();
}

function wireEvents() {
  dom.addEmployeeBtn.addEventListener("click", () => openDialog());
  dom.cancelBtn.addEventListener("click", closeDialog);
  dom.deleteEmployeeBtn.addEventListener("click", deleteFromDialog);

  dom.employeeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveFromDialog();
  });

  dom.employeeDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDialog();
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.installPrompt = event;
    dom.installBtn.hidden = false;
  });

  dom.installBtn.addEventListener("click", async () => {
    if (!state.installPrompt) {
      return;
    }

    dom.installBtn.disabled = true;

    try {
      state.installPrompt.prompt();
      await state.installPrompt.userChoice;
    } finally {
      state.installPrompt = null;
      dom.installBtn.hidden = true;
      dom.installBtn.disabled = false;
    }
  });

  window.addEventListener("appinstalled", () => {
    state.installPrompt = null;
    dom.installBtn.hidden = true;
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Ignore registration failures so the tracker still works as a regular web app.
    });
  });
}

function init() {
  wireEvents();
  registerServiceWorker();
  render();
}

init();
