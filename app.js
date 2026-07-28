const STORAGE_CURRENT = "theaterRoomCurrentUsage";
const STORAGE_HISTORY = "theaterRoomUsageHistory";

const $ = (id) => document.getElementById(id);

const elements = {
  currentDate: $("currentDate"),
  currentTime: $("currentTime"),
  statusBadge: $("statusBadge"),
  freeView: $("freeView"),
  usingView: $("usingView"),
  displayUser: $("displayUser"),
  displayGroup: $("displayGroup"),
  displayPurpose: $("displayPurpose"),
  displayStart: $("displayStart"),
  displayEnd: $("displayEnd"),
  elapsedTime: $("elapsedTime"),
  checkinForm: $("checkinForm"),
  userName: $("userName"),
  groupName: $("groupName"),
  purpose: $("purpose"),
  plannedEnd: $("plannedEnd"),
  studentId: $("studentId"),
  note: $("note"),
  startButton: $("startButton"),
  formMessage: $("formMessage"),
  finishButton: $("finishButton"),
  confirmDialog: $("confirmDialog"),
  confirmFinishButton: $("confirmFinishButton"),
  historyBody: $("historyBody"),
  exportButton: $("exportButton"),
  clearHistoryButton: $("clearHistoryButton")
};

let elapsedTimerId = null;

function getCurrentUsage() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_CURRENT));
  } catch {
    return null;
  }
}

function getHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_HISTORY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveHistory(history) {
  localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history));
}

function formatDateTime(isoString) {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("ja-JP", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function formatDuration(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

function updateClock() {
  const now = new Date();
  elements.currentDate.textContent = new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short"
  }).format(now);
  elements.currentTime.textContent = now.toLocaleTimeString("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function setDefaultEndTime() {
  const date = new Date();
  date.setHours(date.getHours() + 1);
  elements.plannedEnd.value =
    String(date.getHours()).padStart(2, "0") + ":" +
    String(date.getMinutes()).padStart(2, "0");
}

function renderCurrentUsage() {
  const current = getCurrentUsage();

  if (elapsedTimerId) {
    clearInterval(elapsedTimerId);
    elapsedTimerId = null;
  }

  if (!current) {
    elements.statusBadge.textContent = "空室";
    elements.statusBadge.className = "badge badge--free";
    elements.freeView.classList.remove("hidden");
    elements.usingView.classList.add("hidden");
    elements.startButton.disabled = false;
    Array.from(elements.checkinForm.elements).forEach((item) => {
      item.disabled = false;
    });
    return;
  }

  elements.statusBadge.textContent = "使用中";
  elements.statusBadge.className = "badge badge--using";
  elements.freeView.classList.add("hidden");
  elements.usingView.classList.remove("hidden");

  elements.displayUser.textContent = current.userName;
  elements.displayGroup.textContent = current.groupName;
  elements.displayPurpose.textContent = current.purpose;
  elements.displayStart.textContent = formatDateTime(current.startAt);
  elements.displayEnd.textContent = current.plannedEnd;

  const updateElapsed = () => {
    elements.elapsedTime.textContent =
      formatDuration(Date.now() - new Date(current.startAt).getTime());
  };

  updateElapsed();
  elapsedTimerId = setInterval(updateElapsed, 1000);

  Array.from(elements.checkinForm.elements).forEach((item) => {
    item.disabled = true;
  });
}

function renderHistory() {
  const history = getHistory();

  if (history.length === 0) {
    elements.historyBody.innerHTML =
      '<tr><td colspan="6" class="empty-cell">利用履歴はありません。</td></tr>';
    return;
  }

  elements.historyBody.innerHTML = history
    .slice()
    .reverse()
    .map((item) => `
      <tr>
        <td>${escapeHtml(item.userName)}</td>
        <td>${escapeHtml(item.groupName)}</td>
        <td>${escapeHtml(item.purpose)}</td>
        <td>${formatDateTime(item.startAt)}</td>
        <td>${formatDateTime(item.endAt)}</td>
        <td>${formatDuration(new Date(item.endAt) - new Date(item.startAt))}</td>
      </tr>
    `)
    .join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

elements.checkinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  elements.formMessage.textContent = "";

  if (getCurrentUsage()) {
    elements.formMessage.textContent = "現在使用中のため、新しく登録できません。";
    return;
  }

  const usage = {
    userName: elements.userName.value.trim(),
    groupName: elements.groupName.value.trim(),
    purpose: elements.purpose.value.trim(),
    plannedEnd: elements.plannedEnd.value,
    studentId: elements.studentId.value.trim(),
    note: elements.note.value.trim(),
    startAt: new Date().toISOString()
  };

  if (!usage.userName || !usage.groupName || !usage.purpose || !usage.plannedEnd) {
    elements.formMessage.textContent = "必須項目をすべて入力してください。";
    return;
  }

  localStorage.setItem(STORAGE_CURRENT, JSON.stringify(usage));
  elements.checkinForm.reset();
  setDefaultEndTime();
  renderCurrentUsage();
});

elements.finishButton.addEventListener("click", () => {
  if (typeof elements.confirmDialog.showModal === "function") {
    elements.confirmDialog.showModal();
  } else if (confirm("利用を終了しますか？")) {
    finishUsage();
  }
});

elements.confirmDialog.addEventListener("close", () => {
  if (elements.confirmDialog.returnValue === "confirm") {
    finishUsage();
  }
});

function finishUsage() {
  const current = getCurrentUsage();
  if (!current) return;

  const history = getHistory();
  history.push({
    ...current,
    endAt: new Date().toISOString()
  });

  saveHistory(history);
  localStorage.removeItem(STORAGE_CURRENT);
  renderCurrentUsage();
  renderHistory();
}

elements.clearHistoryButton.addEventListener("click", () => {
  const history = getHistory();
  if (history.length === 0) return;

  if (confirm("利用履歴をすべて削除しますか？この操作は元に戻せません。")) {
    localStorage.removeItem(STORAGE_HISTORY);
    renderHistory();
  }
});

elements.exportButton.addEventListener("click", () => {
  const history = getHistory();

  if (history.length === 0) {
    alert("出力できる利用履歴がありません。");
    return;
  }

  const header = [
    "利用者名", "所属・クラス", "利用目的", "開始時刻",
    "終了時刻", "終了予定", "学生番号", "備考"
  ];

  const rows = history.map((item) => [
    item.userName,
    item.groupName,
    item.purpose,
    formatDateTime(item.startAt),
    formatDateTime(item.endAt),
    item.plannedEnd,
    item.studentId || "",
    item.note || ""
  ]);

  const csv = [header, ...rows]
    .map((row) => row.map(csvEscape).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "シアタールーム利用履歴.csv";
  anchor.click();
  URL.revokeObjectURL(url);
});

function csvEscape(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

updateClock();
setInterval(updateClock, 1000);
setDefaultEndTime();
renderCurrentUsage();
renderHistory();
