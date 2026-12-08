const API = "/api";
const state = {
  page: "dashboard",
  tasks: [],
  courses: [],
  categories: [],
  students: [],
  editingTaskId: null
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const appMessage = $("#global-message");

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : {};
  if (!response.ok) throw new Error(body.message || `Request gagal (${response.status})`);
  return body;
}

function notify(message) {
  appMessage.textContent = message;
  appMessage.classList.add("show");
  window.clearTimeout(notify.timeout);
  notify.timeout = window.setTimeout(() => appMessage.classList.remove("show"), 2600);
}

function showError(error) {
  console.error(error);
  notify(error.message || "Terjadi kesalahan. Silakan coba lagi.");
}

function setActivePage(page) {
  state.page = page;
  $$(".page-section").forEach((section) => section.classList.toggle("hidden", section.id !== page));
  $$(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.page === page));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function statusClass(status) {
  if (status === "Selesai") return "status-done";
  if (status === "Sedang Dikerjakan") return "status-doing";
  return "status-todo";
}

function statusLabel(status) {
  if (status === "Selesai") return "Completed";
  if (status === "Sedang Dikerjakan") return "In Progress";
  return "To Do";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHTML(value);
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function badge(status) {
  return `<span class="status-badge ${statusClass(status)}">${statusLabel(status)}</span>`;
}

function taskRow(task, withActions = false) {
  const actions = withActions
    ? `<td><div class="row-actions"><button class="button button-quiet" data-edit-task="${task.tugas_id}">Edit</button> <button class="button button-outline" data-delete-task="${task.tugas_id}">Delete</button></div></td>`
    : "";
  return `<tr>
    <td><strong>${escapeHTML(task.judul)}</strong></td>
    <td>${escapeHTML(task.nama_mata_kuliah || "—")}</td>
    <td>${escapeHTML(task.nama_kategori || "—")}</td>
    <td>${formatDate(task.deadline)}</td>
    <td>${badge(task.status)}</td>${actions}
  </tr>`;
}

async function loadReferenceData() {
  const [courses, categories] = await Promise.all([
    api("/mata-kuliah"),
    api("/kategori-tugas")
  ]);
  state.courses = courses;
  state.categories = categories;
  $("#task-course").innerHTML = courses.map((course) =>
    `<option value="${course.mata_kuliah_id}">${escapeHTML(course.nama_mata_kuliah)}</option>`
  ).join("");
  $("#task-category").innerHTML = categories.map((category) =>
    `<option value="${category.kategori_id}">${escapeHTML(category.nama_kategori)}</option>`
  ).join("");
}

async function loadTasks() {
  state.tasks = await api("/tugas-lengkap");
  return state.tasks;
}

async function renderDashboard() {
  const [dashboard, tasks, courses] = await Promise.all([
    api("/dashboard"),
    loadTasks(),
    api("/mata-kuliah")
  ]);

  $("#total").textContent = dashboard.total_tugas ?? 0;
  $("#todoN").textContent = dashboard.belum_dikerjakan ?? 0;
  $("#doingN").textContent = dashboard.sedang_dikerjakan ?? 0;
  $("#doneN").textContent = dashboard.selesai ?? 0;

  const total = dashboard.total_tugas || 0;
  const completed = dashboard.selesai || 0;
  const percentage = total ? Math.round((completed / total) * 100) : 0;
  $("#pct").textContent = `${percentage}%`;
  $("#bar").style.width = `${percentage}%`;

  $("#recent").innerHTML = tasks.slice().reverse().slice(0, 5).map((task) => taskRow(task)).join("")
    || '<tr><td colspan="5" class="empty-state">No assignments yet.</td></tr>';

  const upcoming = tasks
    .filter((task) => task.status !== "Selesai" && task.deadline)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
    .slice(0, 4);
  $("#deadlines").innerHTML = upcoming.map((task) => {
    const date = new Date(task.deadline);
    const dateLabel = Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
    return `<div class="deadline-item">
      <div class="deadline-date">${dateLabel}</div>
      <div class="deadline-info"><strong>${escapeHTML(task.judul)}</strong><small>${escapeHTML(task.nama_mata_kuliah || "Assignment")}</small></div>
      ${badge(task.status)}
    </div>`;
  }).join("") || '<p class="empty-state">No upcoming deadlines. You are all caught up!</p>';

  $("#course-progress").innerHTML = courses.slice(0, 3).map((course) => {
    const courseTasks = tasks.filter((task) => task.mata_kuliah_id === course.mata_kuliah_id);
    const done = courseTasks.filter((task) => task.status === "Selesai").length;
    const percent = courseTasks.length ? Math.round(done / courseTasks.length * 100) : 0;
    return `<div class="course-progress-row">
      <div class="course-progress-meta"><span>${escapeHTML(course.kode_mata_kuliah || "")} · ${escapeHTML(course.nama_mata_kuliah)}</span><strong>${percent}%</strong></div>
      <div class="course-progress-track"><span style="width:${percent}%"></span></div>
    </div>`;
  }).join("") || '<p class="empty-state">Add courses to see progress.</p>';
}

function drawTaskRows() {
  const query = ($("#search").value || "").trim().toLowerCase();
  const filter = $("#filter").value;
  const visibleTasks = state.tasks.filter((task) =>
    (task.judul || "").toLowerCase().includes(query) && (!filter || task.status === filter)
  );
  $("#task-rows").innerHTML = visibleTasks.map((task) => taskRow(task, true)).join("")
    || '<tr><td colspan="6" class="empty-state">No assignments found.</td></tr>';
}

async function renderTasks() {
  await loadReferenceData();
  await loadTasks();
  drawTaskRows();
}

function resetTaskForm() {
  state.editingTaskId = null;
  $("#task-form").reset();
  $("#task-form-title").textContent = "Add Assignment";
  $("#cancel-edit").textContent = "Clear";
}

async function editTask(id) {
  try {
    const task = await api(`/tugas/${id}`);
    state.editingTaskId = id;
    const form = $("#task-form");
    Object.entries(task).forEach(([key, value]) => {
      if (form.elements[key]) {
        if (key === "deadline" && value && value.length === 16) {
          form.elements[key].value = key === "deadline" && value ? String(value).replace(" ", "T").slice(0, 16) : value;
        } else {
          form.elements[key].value = value ?? "";
        }
      }
    });
    $("#task-form-title").textContent = "Edit Assignment";
    $("#task-editor").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showError(error);
  }
}

async function deleteTask(id) {
  if (!window.confirm("Delete this assignment?")) return;
  try {
    await api(`/tugas/${id}`, { method: "DELETE" });
    await renderTasks();
    notify("Assignment deleted.");
  } catch (error) {
    showError(error);
  }
}

async function renderCourses() {
  state.courses = await api("/mata-kuliah");
  drawCourses();
}

function drawCourses() {
  const query = ($("#course-search").value || "").toLowerCase();
  const courses = state.courses.filter((course) =>
    `${course.kode_mata_kuliah} ${course.nama_mata_kuliah} ${course.dosen_pengampu}`.toLowerCase().includes(query)
  );
  $("#course-list").innerHTML = courses.map((course) => `
    <article class="card course-card">
      <span class="course-code">${escapeHTML(course.kode_mata_kuliah)}</span>
      <h2>${escapeHTML(course.nama_mata_kuliah)}</h2>
      <p>♙ &nbsp;${escapeHTML(course.dosen_pengampu || "Lecturer not specified")}</p>
    </article>`).join("") || '<p class="empty-state">No courses found.</p>';
}

async function renderCategories() {
  const [categories, tasks] = await Promise.all([api("/kategori-tugas"), loadTasks()]);
  state.categories = categories;
  $("#category-list").innerHTML = categories.map((category) => {
    const count = tasks.filter((task) => task.kategori_id === category.kategori_id).length;
    return `<article class="card category-item">
      <span class="category-icon">▤</span>
      <div class="category-copy"><strong>${escapeHTML(category.nama_kategori)}</strong><small>${escapeHTML(category.deskripsi_kategori || "Assignment category")}</small></div>
      <span class="category-count">${count} assignments</span>
    </article>`;
  }).join("") || '<p class="empty-state">No categories available.</p>';
}

async function renderProfile() {
  const users = await api("/mahasiswa");
  const user = users[0];
  if (!user) return;
  const form = $("#profile-form");
  ["nama", "NIM", "email", "program_studi"].forEach((field) => {
    if (form.elements[field] && user[field] !== undefined) form.elements[field].value = user[field];
  });
  $(".profile-banner h2").textContent = user.nama || "Student Profile";
  $(".profile-avatar").textContent = (user.nama || "S").trim().charAt(0).toUpperCase();
}


function renderTeamProfile() {
  const members = [
    ["Sean Benedict Umahag", "103012400087", "Team Member"],
    ["Raniah Hasna Fadiyah", "103012430009", "Frontend · Team Profile"],
    ["Ni Komang Cantik Marsali", "103012400319", "Team Member"],
    ["Muhammad Hafizh Zahran", "103012430012", "Team Member"]
  ];
  $("#team-grid").innerHTML = members.map((member) =>
    '<article class="card team-card"><div class="team-avatar">' + escapeHTML(member[0].charAt(0)) +
    '</div><h2>' + escapeHTML(member[0]) + '</h2><p class="team-nim">' + escapeHTML(member[1]) +
    '</p><span class="team-role">' + escapeHTML(member[2]) + '</span></article>'
  ).join("");
}

async function renderPage(page) {
  setActivePage(page);
  try {
    if (page === "dashboard") await renderDashboard();
    if (page === "tasks") await renderTasks();
    if (page === "courses") await renderCourses();
    if (page === "categories") await renderCategories();
    if (page === "profile") await renderProfile();
    if (page === "team-profile") renderTeamProfile();
  } catch (error) {
    showError(error);
  }
}

$$(".nav-link").forEach((button) => {
  button.addEventListener("click", () => renderPage(button.dataset.page));
});
$$("[data-go]").forEach((button) => {
  button.addEventListener("click", () => renderPage(button.dataset.go));
});
$$("[data-action='add-task']").forEach((button) => {
  button.addEventListener("click", async () => {
    await renderPage("tasks");
    $("#task-editor").scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

$("#task-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
  payload.mahasiswa_id = 1;
  payload.mata_kuliah_id = Number(payload.mata_kuliah_id);
  payload.kategori_id = Number(payload.kategori_id);
  if (!state.editingTaskId) payload.tanggal_dibuat = new Date().toISOString().slice(0, 10);
  try {
    await api(state.editingTaskId ? `/tugas/${state.editingTaskId}` : "/tugas", {
      method: state.editingTaskId ? "PUT" : "POST",
      body: JSON.stringify(payload)
    });
    resetTaskForm();
    await renderTasks();
    notify("Assignment saved successfully.");
  } catch (error) {
    showError(error);
  }
});

$("#cancel-edit").addEventListener("click", resetTaskForm);
$("#search").addEventListener("input", drawTaskRows);
$("#filter").addEventListener("change", drawTaskRows);
$("#task-rows").addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-task]");
  const deleteButton = event.target.closest("[data-delete-task]");
  if (editButton) editTask(Number(editButton.dataset.editTask));
  if (deleteButton) deleteTask(Number(deleteButton.dataset.deleteTask));
});

$("#course-search").addEventListener("input", drawCourses);
$("#course-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
  try {
    await api("/mata-kuliah", { method: "POST", body: JSON.stringify(payload) });
    event.currentTarget.reset();
    await renderCourses();
    notify("Course added.");
  } catch (error) {
    showError(error);
  }
});

$("#category-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
  try {
    await api("/kategori-tugas", { method: "POST", body: JSON.stringify(payload) });
    event.currentTarget.reset();
    await renderCategories();
    notify("Category added.");
  } catch (error) {
    showError(error);
  }
});

$("#profile-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const users = await api("/mahasiswa");
    const user = users[0];
    if (!user) throw new Error("Student profile not found.");
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    await api(`/mahasiswa/${user.mahasiswa_id}`, { method: "PUT", body: JSON.stringify(payload) });
    await renderProfile();
    notify("Profile updated.");
  } catch (error) {
    showError(error);
  }
});

function showAuth(view = "login", message = "", success = false) {
  $("#auth-screen").classList.remove("hidden");
  $("#app-shell").classList.add("hidden");
  $("#login-panel").classList.toggle("hidden", view !== "login");
  $("#register-panel").classList.toggle("hidden", view !== "register");
  $("#auth-message").textContent = message;
  $("#auth-message").classList.toggle("success", success);
}

function enterApp(user) {
  $("#auth-screen").classList.add("hidden");
  $("#app-shell").classList.remove("hidden");
  const name = user?.nama || "Student";
  $("#sidebar-name").textContent = name;
  $("#welcome-heading").textContent = `Welcome back, ${name.split(" ")[0]}!`;
  $(".profile-banner h2").textContent = name;
  $(".mini-avatar").textContent = name.trim().charAt(0).toUpperCase();
  $(".profile-avatar").textContent = name.trim().charAt(0).toUpperCase();
  renderPage("dashboard");
}

$$("[data-auth-view]").forEach((button) => {
  button.addEventListener("click", () => showAuth(button.dataset.authView));
});

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type='submit']");
  button.disabled = true;
  showAuth("login", "Signing you in…", true);
  const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
  try {
    const result = await api("/auth/login", { method: "POST", body: JSON.stringify(payload) });
    event.currentTarget.reset();
    enterApp(result.user);
  } catch (error) {
    showAuth("login", error.message);
  } finally {
    button.disabled = false;
  }
});

$("#register-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = Object.fromEntries(new FormData(form).entries());
  if (payload.password !== payload.confirm_password) {
    showAuth("register", "Password dan konfirmasi password tidak sama.");
    return;
  }
  delete payload.confirm_password;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  showAuth("register", "Creating your account…", true);
  try {
    const result = await api("/auth/register", { method: "POST", body: JSON.stringify(payload) });
    form.reset();
    enterApp(result.user);
  } catch (error) {
    showAuth("register", error.message);
  } finally {
    button.disabled = false;
  }
});

$("#logout-button").addEventListener("click", async () => {
  try {
    await api("/auth/logout", { method: "POST", body: JSON.stringify({}) });
    showAuth("login", "You have been signed out.", true);
  } catch (error) {
    showError(error);
  }
});

async function init() {
  try {
    const result = await api("/auth/me");
    if (result.authenticated) enterApp(result.user);
    else showAuth("login");
  } catch (error) {
    showAuth("login", "Could not connect to ScholarSync. Please refresh the page.");
  }
}
init();
