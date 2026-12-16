(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const FARMS_PREFIX = "agrokabayan_farms_v1";
  const ACTIVITIES_PREFIX = "agrokabayan_activities_v1";
  const USERS_KEY = "agrokabayan_users_v1";
  const SESSION_KEY = "agrokabayan_session_v1";
  const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;
  const pageMap = { dashboard: "dashboardPage", farm: "farmPage", calendar: "calendarPage", guide: "guidePage", reports: "reportsPage", admin: "adminPage" };
  let currentUser = null;
  let farms = [];
  let activities = [];
  let toastTimer;

  function loadFarms() {
    try {
      const value = JSON.parse(localStorage.getItem(farmsKey()) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (error) {
      console.error("Unable to read farm records:", error);
      return [];
    }
  }
  function saveFarms() {
    try {
      localStorage.setItem(farmsKey(), JSON.stringify(farms));
      return true;
    } catch (error) {
      console.error("Unable to save farm records:", error);
      showToast("Could not save. Check your browser storage.");
      return false;
    }
  }
  function loadActivities() {
    try {
      const value = JSON.parse(localStorage.getItem(activitiesKey()) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (error) {
      console.error("Unable to read activities:", error);
      return [];
    }
  }
  function saveActivities() {
    try {
      localStorage.setItem(activitiesKey(), JSON.stringify(activities));
      return true;
    } catch (error) {
      console.error("Unable to save activities:", error);
      showToast("Could not save. Check your browser storage.");
      return false;
    }
  }
  function showToast(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  }
  function parseLocalDate(value) {
    if (!value) return null;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  function formatDate(value) {
    const date = parseLocalDate(value);
    return date ? date.toLocaleDateString("en-PH", { year:"numeric", month:"short", day:"numeric" }) : "—";
  }
  function calculateHarvestDate(plantingDate, days) {
    const date = parseLocalDate(plantingDate);
    if (!date || !Number.isFinite(Number(days))) return "";
    date.setDate(date.getDate() + Number(days));
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function makeId() {
    return window.crypto?.randomUUID ? crypto.randomUUID() : `farm-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
  function updateDate() {
    const el = $("currentDate");
    if (el) el.textContent = new Date().toLocaleDateString("en-PH", { weekday:"short", month:"short", day:"numeric", year:"numeric" });
  }

  function navigateTo(page) {
    if (page === "admin" && currentUser?.role !== "admin") {
      showToast("You do not have permission to open this page.");
      page = "dashboard";
    }
    const target = pageMap[page] || pageMap.dashboard;
    Object.values(pageMap).forEach((id) => $(id)?.classList.remove("active"));
    $(target)?.classList.add("active");
    document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.page === page));
    const names = { dashboard:"Dashboard", farm:"My Rice Farm", calendar:"Farm Calendar", guide:"Rice Growing Guide", reports:"Farm Reports", admin:"Farmer Management" };
    if ($("pageHeading")) $("pageHeading").textContent = names[page] || "Dashboard";
    closeSidebar();
    if (page === "farm") renderFarms();
    if (page === "dashboard") renderDashboard();
    if (page === "calendar") renderActivities();
    if (page === "reports") renderReports();
    if (page === "admin") renderAdmin();
  }
  function openSidebar() {
    $("sidebar")?.classList.add("open");
    $("sidebarScrim")?.classList.add("show");
  }
  function closeSidebar() {
    $("sidebar")?.classList.remove("open");
    $("sidebarScrim")?.classList.remove("show");
  }

  function openFarmModal(farm = null) {
    $("farmForm").reset();
    $("farmId").value = farm?.id || "";
    $("modalTitle").textContent = farm ? "Edit Farm Record" : "Add New Farm";
    $("saveFarmButton").textContent = farm ? "Update Farm Record" : "Save Farm Record";
    $("farmerName").value = farm?.farmerName || "";
    $("farmName").value = farm?.farmName || "";
    $("farmLocation").value = farm?.location || "";
    $("riceVariety").value = farm?.riceVariety || "";
    $("farmArea").value = farm?.area ?? "";
    $("plantingDate").value = farm?.plantingDate || "";
    $("harvestDays").value = farm?.harvestDays ?? 120;
    $("farmStatus").value = farm?.status || "Growing";
    updateHarvestPreview();
    $("farmModal").classList.add("open");
    $("farmModal").setAttribute("aria-hidden", "false");
    $("farmerName").focus();
  }
  function closeFarmModal() {
    $("farmModal").classList.remove("open");
    $("farmModal").setAttribute("aria-hidden", "true");
  }
  function updateHarvestPreview() {
    const date = calculateHarvestDate($("plantingDate").value, $("harvestDays").value);
    $("harvestPreview").textContent = date ? formatDate(date) : "Select a planting date";
  }

  function handleFarmSubmit(event) {
    event.preventDefault();
    const id = $("farmId").value;
    const area = Number($("farmArea").value);
    const duration = Number($("harvestDays").value);
    if (!(area > 0) || !(duration >= 1 && duration <= 365)) {
      showToast("Enter a valid farm area and growing duration.");
      return;
    }
    const record = {
      id: id || makeId(),
      farmerName: $("farmerName").value.trim(),
      farmName: $("farmName").value.trim(),
      location: $("farmLocation").value.trim(),
      riceVariety: $("riceVariety").value,
      area,
      plantingDate: $("plantingDate").value,
      harvestDays: duration,
      harvestDate: calculateHarvestDate($("plantingDate").value, duration),
      status: $("farmStatus").value,
      updatedAt: new Date().toISOString(),
      createdAt: id ? (farms.find((farm) => farm.id === id)?.createdAt || new Date().toISOString()) : new Date().toISOString()
    };
    if (!record.farmerName || !record.farmName || !record.location || !record.riceVariety || !record.plantingDate) {
      showToast("Please complete all required fields.");
      return;
    }
    if (id) {
      const index = farms.findIndex((farm) => farm.id === id);
      if (index !== -1) farms[index] = record;
    } else {
      farms.unshift(record);
    }
    if (saveFarms()) {
      closeFarmModal();
      renderFarms();
      renderDashboard();
      showToast(id ? "Farm record updated!" : "Farm record added!");
    }
  }

  function statusClass(status) {
    if (status === "Ready for Harvest") return "ready";
    if (status === "Harvested") return "harvested";
    return "";
  }
  function getFilteredFarms() {
    const query = ($("farmSearch")?.value || "").trim().toLowerCase();
    const filter = $("farmFilter")?.value || "all";
    return farms.filter((farm) => {
      const matchesText = [farm.farmerName, farm.farmName, farm.location, farm.riceVariety].some((value) => String(value || "").toLowerCase().includes(query));
      return matchesText && (filter === "all" || farm.status === filter);
    });
  }
  function renderFarms() {
    const tbody = $("farmTableBody");
    if (!tbody) return;
    const filtered = getFilteredFarms();
    tbody.innerHTML = filtered.map((farm) => `
      <tr>
        <td><strong>${escapeHTML(farm.farmName)}</strong><small>${escapeHTML(farm.farmerName)}</small></td>
        <td>${escapeHTML(farm.location)}</td>
        <td>${escapeHTML(farm.riceVariety)}</td>
        <td>${Number(farm.area).toLocaleString("en-PH")} ha</td>
        <td>${formatDate(farm.harvestDate)}</td>
        <td><span class="farm-status ${statusClass(farm.status)}">${escapeHTML(farm.status)}</span></td>
        <td><div class="action-buttons"><button type="button" data-action="edit" data-id="${escapeHTML(farm.id)}">Edit</button><button type="button" class="delete-button" data-action="delete" data-id="${escapeHTML(farm.id)}">Delete</button></div></td>
      </tr>`).join("");
    $("emptyFarm").classList.toggle("show", filtered.length === 0);
    $("farmTableBody").parentElement.parentElement.style.display = filtered.length ? "" : "none";
    updateFarmStats();
  }
  function updateFarmStats() {
    const growing = farms.filter((farm) => farm.status === "Growing").length;
    const ready = farms.filter((farm) => farm.status === "Ready for Harvest").length;
    const area = farms.reduce((sum, farm) => sum + (Number(farm.area) || 0), 0);
    $("farmCount").textContent = farms.length;
    $("growingCount").textContent = growing;
    $("totalArea").textContent = `${area.toLocaleString("en-PH", { maximumFractionDigits:2 })} ha`;
    $("harvestCount").textContent = ready;
    $("totalCrops").textContent = farms.length;
    $("dashboardGrowing").textContent = growing;
    $("dashboardArea").textContent = `${area.toLocaleString("en-PH", { maximumFractionDigits:2 })} ha`;
    $("dashboardHarvest").textContent = ready;
  }
  function renderDashboard() {
    updateFarmStats();
    const recent = $("dashboardRecent");
    if (!recent) return;
    const items = [...farms].sort((a,b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).slice(0,3);
    recent.innerHTML = items.length ? items.map((farm) => `<div class="recent-item"><div><strong>${escapeHTML(farm.farmName)}</strong><small>${escapeHTML(farm.location)} · ${Number(farm.area)} ha</small></div><span class="status-dot">${escapeHTML(farm.status)}</span></div>`).join("") : '<div class="empty-inline">No farm records yet. Add your first rice farm to get started.</div>';
  }

  function isOverdue(activity) {
    if (activity.completed) return false;
    const due = parseLocalDate(activity.date);
    if (!due) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return due < today;
  }
  function openActivityModal(activity = null) {
    $("activityForm").reset();
    $("activityId").value = activity?.id || "";
    $("activityModalTitle").textContent = activity ? "Edit Activity" : "Add Activity";
    $("saveActivityButton").textContent = activity ? "Update Activity" : "Save Activity";
    $("activityName").value = activity?.name || "";
    $("activityType").value = activity?.type || "";
    $("activityDate").value = activity?.date || "";
    $("activityNotes").value = activity?.notes || "";
    populateActivityFarmSelect();
    $("activityFarm").value = activity?.farmId || "";
    $("activityModal").classList.add("open");
    $("activityModal").setAttribute("aria-hidden", "false");
    $("activityName").focus();
  }
  function closeActivityModal() {
    $("activityModal").classList.remove("open");
    $("activityModal").setAttribute("aria-hidden", "true");
  }
  function populateActivityFarmSelect() {
    const select = $("activityFarm");
    if (!select) return;
    select.innerHTML = '<option value="">No specific farm</option>' + farms.map((farm) => `<option value="${escapeHTML(farm.id)}">${escapeHTML(farm.farmName)}</option>`).join("");
  }
  function handleActivitySubmit(event) {
    event.preventEvent?.();
    event.preventDefault();
    const id = $("activityId").value;
    const name = $("activityName").value.trim();
    const type = $("activityType").value;
    const date = $("activityDate").value;
    if (!name || !type || !date) {
      showToast("Please complete the activity name, type, and date.");
      return;
    }
    const record = { id: id || makeId(), name, type, date, notes: $("activityNotes").value.trim(), farmId: $("activityFarm").value, completed: id ? (activities.find((item) => item.id === id)?.completed || false) : false, updatedAt: new Date().toISOString() };
    if (id) {
      const index = activities.findIndex((item) => item.id === id);
      if (index !== -1) activities[index] = record;
    } else activities.unshift(record);
    if (saveActivities()) {
      closeActivityModal();
      renderActivities();
      renderReports();
      showToast(id ? "Activity updated!" : "Activity added!");
    }
  }
  function getFilteredActivities() {
    const type = $("activityTypeFilter")?.value || "all";
    const status = $("activityStatusFilter")?.value || "all";
    return activities.filter((activity) => {
      const matchesType = type === "all" || activity.type === type;
      const matchesStatus = status === "all" || (status === "completed" ? activity.completed : status === "overdue" ? isOverdue(activity) : !activity.completed && !isOverdue(activity));
      return matchesType && matchesStatus;
    }).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  }
  function renderActivities() {
    const list = $("activityList");
    if (!list) return;
    populateActivityFarmSelect();
    const upcoming = activities.filter((item) => !item.completed && !isOverdue(item)).length;
    const completed = activities.filter((item) => item.completed).length;
    const overdue = activities.filter(isOverdue).length;
    $("upcomingCount").textContent = upcoming;
    $("completedCount").textContent = completed;
    $("overdueCount").textContent = overdue;
    const filtered = getFilteredActivities();
    if (!filtered.length) {
      list.innerHTML = '<div class="empty-activity"><div>📅</div><strong>No activities found</strong><p>Add an activity or change the filters.</p></div>';
      return;
    }
    list.innerHTML = filtered.map((activity) => {
      const date = parseLocalDate(activity.date);
      const farm = farms.find((item) => item.id === activity.farmId);
      const overdue = isOverdue(activity);
      return `<article class="activity-item"><div class="activity-date"><strong>${date ? date.getDate() : "—"}</strong><small>${date ? date.toLocaleDateString("en-PH", { month:"short", year:"numeric" }) : ""}</small></div><div class="activity-details"><strong>${escapeHTML(activity.name)}</strong><small>${escapeHTML(activity.type)}${farm ? ` · ${escapeHTML(farm.farmName)}` : ""}</small>${activity.notes ? `<small>${escapeHTML(activity.notes)}</small>` : ""}<div class="activity-tags"><span class="activity-tag ${activity.completed ? "completed" : overdue ? "overdue" : ""}">${activity.completed ? "Completed" : overdue ? "Overdue" : "Upcoming"}</span></div></div><div class="activity-actions"><button type="button" data-activity-action="complete" data-id="${escapeHTML(activity.id)}" class="complete-button" ${activity.completed ? "disabled" : ""}>${activity.completed ? "Done" : "Complete"}</button><button type="button" data-activity-action="edit" data-id="${escapeHTML(activity.id)}">Edit</button><button type="button" data-activity-action="delete" data-id="${escapeHTML(activity.id)}" class="delete-button">Delete</button></div></article>`;
    }).join("");
  }
  function renderChart(containerId, counts) {
    const container = $(containerId);
    if (!container) return;
    const entries = Object.entries(counts);
    const max = Math.max(1, ...entries.map(([, count]) => count));
    container.innerHTML = entries.length ? entries.map(([label, count]) => `<div class="chart-row"><span class="chart-label">${escapeHTML(label)}</span><div class="chart-track"><div class="chart-fill" style="width:${(count / max) * 100}%"></div></div><strong class="chart-value">${count}</strong></div>`).join("") : '<div class="empty-inline">No data available yet.</div>';
  }
  function renderReports() {
    const area = farms.reduce((sum, farm) => sum + (Number(farm.area) || 0), 0);
    $("reportFarmCount").textContent = farms.length;
    $("reportArea").textContent = `${area.toLocaleString("en-PH", { maximumFractionDigits:2 })} ha`;
    $("reportCompleted").textContent = activities.filter((item) => item.completed).length;
    $("reportUpcoming").textContent = activities.filter((item) => !item.completed).length;
    const statusCounts = { Growing:0, "Ready for Harvest":0, Harvested:0 };
    const varietyCounts = {};
    farms.forEach((farm) => { if (Object.hasOwn(statusCounts, farm.status)) statusCounts[farm.status]++; varietyCounts[farm.riceVariety] = (varietyCounts[farm.riceVariety] || 0) + 1; });
    renderChart("statusChart", statusCounts);
    renderChart("varietyChart", varietyCounts);
    $("reportFarmTable").innerHTML = farms.length ? farms.map((farm) => `<tr><td><strong>${escapeHTML(farm.farmName)}</strong></td><td>${escapeHTML(farm.farmerName)}</td><td>${Number(farm.area).toLocaleString("en-PH")} ha</td><td><span class="farm-status ${statusClass(farm.status)}">${escapeHTML(farm.status)}</span></td><td>${formatDate(farm.harvestDate)}</td></tr>`).join("") : '<tr><td colspan="5">No farm records available.</td></tr>';
  }

  function renderAdmin() {
    if (currentUser?.role !== "admin") return;
    const users = loadUsers();
    const allFarms = users.flatMap((user) => {
      try {
        const records = JSON.parse(localStorage.getItem(`${FARMS_PREFIX}:${user.id}`) || "[]");
        return Array.isArray(records) ? records.map((farm) => ({ ...farm, accountName: user.displayName || user.username })) : [];
      } catch (error) {
        console.error("Unable to read a farmer's records:", error);
        return [];
      }
    });
    const farmers = users.filter((user) => user.role === "farmer");
    const totalArea = allFarms.reduce((sum, farm) => sum + (Number(farm.area) || 0), 0);
    $("adminFarmerCount").textContent = farmers.length;
    $("adminFarmCount").textContent = allFarms.length;
    $("adminFarmArea").textContent = `${totalArea.toLocaleString("en-PH", { maximumFractionDigits:2 })} ha`;
    $("adminUsersTable").innerHTML = users.length ? users.map((user) => {
      let count = 0;
      try { const records = JSON.parse(localStorage.getItem(`${FARMS_PREFIX}:${user.id}`) || "[]"); count = Array.isArray(records) ? records.length : 0; } catch {}
      return `<tr><td><strong>${escapeHTML(user.displayName || user.username)}</strong></td><td>${escapeHTML(user.username)}</td><td>${user.role === "admin" ? "Administrator" : "Farmer"}</td><td>${formatDate((user.createdAt || "").slice(0,10))}</td><td>${count}</td></tr>`;
    }).join("") : '<tr><td colspan="5">No accounts registered.</td></tr>';
    $("adminFarmsTable").innerHTML = allFarms.length ? allFarms.map((farm) => `<tr><td><strong>${escapeHTML(farm.farmName)}</strong></td><td>${escapeHTML(farm.farmerName || farm.accountName)}</td><td>${escapeHTML(farm.location)}</td><td>${Number(farm.area || 0).toLocaleString("en-PH")} ha</td><td><span class="farm-status ${statusClass(farm.status)}">${escapeHTML(farm.status || "—")}</span></td></tr>`).join("") : '<tr><td colspan="5">No farm records have been submitted.</td></tr>';
  }

  document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", () => navigateTo(link.dataset.page)));
  document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => navigateTo(button.dataset.go)));
  $("menuToggle")?.addEventListener("click", openSidebar);
  $("sidebarClose")?.addEventListener("click", closeSidebar);
  $("sidebarScrim")?.addEventListener("click", closeSidebar);
  $("addFarmButton")?.addEventListener("click", () => openFarmModal());
  $("emptyAddButton")?.addEventListener("click", () => openFarmModal());
  $("closeFarmModal")?.addEventListener("click", closeFarmModal);
  $("cancelFarmButton")?.addEventListener("click", closeFarmModal);
  $("farmModal")?.addEventListener("click", (event) => { if (event.target === $("farmModal")) closeFarmModal(); });
  $("farmForm")?.addEventListener("submit", handleFarmSubmit);
  $("plantingDate")?.addEventListener("change", updateHarvestPreview);
  $("harvestDays")?.addEventListener("input", updateHarvestPreview);
  $("farmSearch")?.addEventListener("input", renderFarms);
  $("farmFilter")?.addEventListener("change", renderFarms);
  $("farmTableBody")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const farm = farms.find((item) => item.id === button.dataset.id);
    if (!farm) return;
    if (button.dataset.action === "edit") openFarmModal(farm);
    if (button.dataset.action === "delete" && window.confirm(`Delete "${farm.farmName}"? This cannot be undone.`)) {
      farms = farms.filter((item) => item.id !== farm.id);
      if (saveFarms()) {
        renderFarms();
        renderDashboard();
        showToast("Farm record deleted.");
      }
    }
  });
  $("addActivityButton")?.addEventListener("click", () => openActivityModal());
  $("closeActivityModal")?.addEventListener("click", closeActivityModal);
  $("cancelActivityButton")?.addEventListener("click", closeActivityModal);
  $("activityModal")?.addEventListener("click", (event) => { if (event.target === $("activityModal")) closeActivityModal(); });
  $("activityForm")?.addEventListener("submit", handleActivitySubmit);
  $("activityTypeFilter")?.addEventListener("change", renderActivities);
  $("activityStatusFilter")?.addEventListener("change", renderActivities);
  $("activityList")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-activity-action]");
    if (!button) return;
    const activity = activities.find((item) => item.id === button.dataset.id);
    if (!activity) return;
    const action = button.dataset.activityAction;
    if (action === "edit") openActivityModal(activity);
    if (action === "complete") { activity.completed = true; activity.updatedAt = new Date().toISOString(); if (saveActivities()) { renderActivities(); renderReports(); showToast("Activity marked as completed!"); } }
    if (action === "delete" && window.confirm(`Delete "${activity.name}"? This cannot be undone.`)) { activities = activities.filter((item) => item.id !== activity.id); if (saveActivities()) { renderActivities(); renderReports(); showToast("Activity deleted."); } }
  });
  $("printReportButton")?.addEventListener("click", () => window.print());
  $("notificationButton")?.addEventListener("click", () => showToast("You're all caught up!"));
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeFarmModal(); });

  // ---------- Accounts (LocalStorage only) ----------
  const authScreen = $("authScreen");
  const appShell = $("appShell");

  function farmsKey() { return `${FARMS_PREFIX}:${currentUser.id}`; }
  function activitiesKey() { return `${ACTIVITIES_PREFIX}:${currentUser.id}`; }

  function loadUsers() {
    try {
      const value = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
      if (!Array.isArray(value)) return [];
      let changed = false;
      value.forEach((user, index) => {
        if (user.role !== "admin" && user.role !== "farmer") {
          user.role = index === 0 ? "admin" : "farmer";
          changed = true;
        }
      });
      if (changed) localStorage.setItem(USERS_KEY, JSON.stringify(value));
      return value;
    } catch (error) {
      console.error("Unable to read accounts:", error);
      return [];
    }
  }
  function saveUsers(users) {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      return true;
    } catch (error) {
      console.error("Unable to save accounts:", error);
      return false;
    }
  }
  function bytesToHex(buffer) {
    return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  function hexToBytes(hex) {
    return Uint8Array.from(hex.match(/../g).map((pair) => parseInt(pair, 16)));
  }
  function randomSalt() {
    return bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  }
  async function hashPassword(password, saltHex) {
    const keyMaterial = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: hexToBytes(saltHex), iterations: 150000, hash: "SHA-256" }, keyMaterial, 256);
    return bytesToHex(bits);
  }
  // Farm and activity data saved before accounts existed belongs to the first account created.
  function migrateLegacyData(userId) {
    [FARMS_PREFIX, ACTIVITIES_PREFIX].forEach((prefix) => {
      const legacy = localStorage.getItem(prefix);
      if (legacy !== null) localStorage.setItem(`${prefix}:${userId}`, legacy);
    });
  }

  function setAuthError(mode, message) {
    $(mode === "login" ? "loginError" : "registerError").textContent = message;
  }
  function showAuth(mode) {
    document.querySelectorAll("[data-auth-tab]").forEach((tab) => {
      const active = tab.dataset.authTab === mode;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    $("loginForm").hidden = mode !== "login";
    $("registerForm").hidden = mode !== "register";
    setAuthError("login", "");
    setAuthError("register", "");
  }

  async function handleRegister(event) {
    event.preventDefault();
    const displayName = $("regUsername").value.trim();
    const username = displayName.toLowerCase();
    const password = $("regPassword").value;
    const confirm = $("regConfirm").value;
    if (!USERNAME_PATTERN.test(username)) {
      setAuthError("register", "Username must be 3 to 30 characters: letters, numbers, dots, dashes, or underscores.");
      return;
    }
    if (password.length < 6) {
      setAuthError("register", "Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setAuthError("register", "Passwords do not match.");
      return;
    }
    if (loadUsers().some((user) => user.username === username)) {
      setAuthError("register", "That username is already taken.");
      return;
    }
    try {
      const users = loadUsers();
      const isFirstAccount = users.length === 0;
      const salt = randomSalt();
      const user = {
        id: makeId(),
        username,
        displayName,
        role: users.length === 0 ? "admin" : "farmer",
        salt,
        passwordHash: await hashPassword(password, salt),
        createdAt: new Date().toISOString()
      };
      if (isFirstAccount) migrateLegacyData(user.id);
      users.push(user);
      if (!saveUsers(users)) {
        setAuthError("register", "Could not create account. Check your browser storage.");
        return;
      }
      $("registerForm").reset();
      startSession(user);
    } catch (error) {
      console.error("Registration failed:", error);
      setAuthError("register", "Could not create an account in this browser.");
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    const username = $("loginUsername").value.trim().toLowerCase();
    const password = $("loginPassword").value;
    if (!username || !password) {
      setAuthError("login", "Enter your username and password.");
      return;
    }
    const user = loadUsers().find((item) => item.username === username);
    try {
      const hash = user ? await hashPassword(password, user.salt) : "";
      if (!user || hash !== user.passwordHash) {
        setAuthError("login", "Incorrect username or password.");
        return;
      }
      $("loginForm").reset();
      startSession(user);
    } catch (error) {
      console.error("Login failed:", error);
      setAuthError("login", "Could not log in on this browser.");
    }
  }

  function startSession(user) {
    currentUser = user;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id }));
    } catch (error) {
      console.error("Unable to save session:", error);
    }
    showApp();
  }
  function restoreSession() {
    try {
      const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      return loadUsers().find((user) => user.id === session?.userId) || null;
    } catch (error) {
      console.error("Unable to restore session:", error);
      return null;
    }
  }
  function showApp() {
    authScreen.hidden = true;
    appShell.hidden = false;
    $("profileName").textContent = currentUser.displayName || currentUser.username;
    $("profileRole").textContent = currentUser.role === "admin" ? "Barangay Administrator" : "Barangay Farmer";
    $("adminNavLink").hidden = currentUser.role !== "admin";
    farms = loadFarms();
    activities = loadActivities();
    updateDate();
    navigateTo("dashboard");
  }
  function logout() {
    localStorage.removeItem(SESSION_KEY);
    currentUser = null;
    farms = [];
    activities = [];
    closeFarmModal();
    closeActivityModal();
    closeSidebar();
    appShell.hidden = true;
    authScreen.hidden = false;
    $("loginForm").reset();
    $("registerForm").reset();
    showAuth("login");
  }

  document.querySelectorAll("[data-auth-tab]").forEach((tab) => tab.addEventListener("click", () => showAuth(tab.dataset.authTab)));
  $("loginForm")?.addEventListener("submit", handleLogin);
  $("registerForm")?.addEventListener("submit", handleRegister);
  $("logoutButton")?.addEventListener("click", logout);

  showAuth("login");
  const savedUser = restoreSession();
  if (savedUser) startSession(savedUser);
})();