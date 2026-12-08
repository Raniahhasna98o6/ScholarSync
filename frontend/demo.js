(() => {
  const KEYS = { users: "ss_users", session: "ss_session", data: "ss_data" };
  const nativeFetch = window.fetch.bind(window);
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const current = () => read(KEYS.users, []).find((u) => u.id === localStorage.getItem(KEYS.session)) || null;
  const nextId = (items, key) => items.reduce((n, x) => Math.max(n, Number(x[key]) || 0), 0) + 1;
  const dataFor = (user) => {
    const all = read(KEYS.data, {});
    if (!all[user.id]) all[user.id] = {
      courses: [
        { mata_kuliah_id: 1, kode_mata_kuliah: "IF501", nama_mata_kuliah: "Dasar Komputasi Awan", dosen_pengampu: "Dosen Pengampu" },
        { mata_kuliah_id: 2, kode_mata_kuliah: "IF502", nama_mata_kuliah: "Kecerdasan Artifisial", dosen_pengampu: "Dosen Pengampu" }
      ],
      categories: [
        { kategori_id: 1, nama_kategori: "Individu", deskripsi_kategori: "Tugas individu" },
        { kategori_id: 2, nama_kategori: "Kelompok", deskripsi_kategori: "Tugas kelompok" },
        { kategori_id: 3, nama_kategori: "Praktikum", deskripsi_kategori: "Tugas praktikum" },
        { kategori_id: 4, nama_kategori: "Proyek", deskripsi_kategori: "Tugas proyek" },
        { kategori_id: 5, nama_kategori: "Kuis", deskripsi_kategori: "Kuis dan latihan" }
      ], tasks: []
    };
    write(KEYS.data, all);
    return all[user.id];
  };
  const respond = (body, status = 200) => Promise.resolve({
    ok: status >= 200 && status < 300, status,
    headers: { get: () => "application/json" }, json: async () => body
  });
  const enrich = (task, data) => ({
    ...task,
    nama_mata_kuliah: data.courses.find((c) => c.mata_kuliah_id === Number(task.mata_kuliah_id))?.nama_mata_kuliah || "",
    nama_kategori: data.categories.find((c) => c.kategori_id === Number(task.kategori_id))?.nama_kategori || ""
  });
  window.fetch = async (url, options = {}) => {
    if (!String(url).startsWith("/api")) return nativeFetch(url, options);
    const route = String(url).slice(4), method = (options.method || "GET").toUpperCase();
    let body = {}; try { body = options.body ? JSON.parse(options.body) : {}; } catch {}
    try {
      let user = current();
      if (route === "/auth/register" && method === "POST") {
        const users = read(KEYS.users, []);
        const nim = String(body.nim || "").trim(), email = String(body.email || "").trim().toLowerCase();
        if (!body.nama || !nim || !email || !body.password) throw Error("Semua data wajib diisi.");
        if (users.some((u) => u.nim === nim)) throw Error("NIM sudah terdaftar.");
        if (users.some((u) => u.email === email)) throw Error("Email sudah terdaftar.");
        if (String(body.password).length < 8) throw Error("Password minimal 8 karakter.");
        user = { id: "user_" + Date.now(), nama: body.nama.trim(), nim, NIM: nim, email, password: body.password, program_studi: "S1 Informatika" };
        users.push(user); write(KEYS.users, users); localStorage.setItem(KEYS.session, user.id);
        return respond({ message: "Registrasi berhasil.", user }, 201);
      }
      if (route === "/auth/login" && method === "POST") {
        const identity = String(body.identity || "").trim().toLowerCase();
        user = read(KEYS.users, []).find((u) => u.email.toLowerCase() === identity || u.nim.toLowerCase() === identity);
        if (!user || user.password !== body.password) throw Error("Email/NIM atau password salah.");
        localStorage.setItem(KEYS.session, user.id);
        return respond({ message: "Login berhasil.", user });
      }
      if (route === "/auth/me") return respond(user ? { authenticated: true, user } : { authenticated: false });
      if (route === "/auth/logout" && method === "POST") { localStorage.removeItem(KEYS.session); return respond({ message: "Logout berhasil." }); }
      if (!user) throw Error("Silakan login terlebih dahulu.");
      const data = dataFor(user), allUsers = read(KEYS.users, []);
      if (route === "/dashboard") {
        const tasks = data.tasks;
        return respond({
          total_tugas: tasks.length,
          belum_dikerjakan: tasks.filter((t) => t.status === "Belum Dikerjakan").length,
          sedang_dikerjakan: tasks.filter((t) => t.status === "Sedang Dikerjakan").length,
          selesai: tasks.filter((t) => t.status === "Selesai").length
        });
      }
      if (route === "/tugas-lengkap") return respond(data.tasks.map((t) => enrich(t, data)));
      if (route === "/mahasiswa") return respond([{ ...user, mahasiswa_id: user.id }]);
      if (route.startsWith("/mahasiswa/") && method === "PUT") {
        const updated = { ...user, ...body, nim: body.NIM || user.nim, NIM: body.NIM || user.nim };
        write(KEYS.users, allUsers.map((u) => u.id === user.id ? updated : u));
        return respond({ message: "Profil diperbarui." });
      }
      if (route === "/mata-kuliah" && method === "GET") return respond(data.courses);
      if (route === "/kategori-tugas" && method === "GET") return respond(data.categories);
      if (route === "/mata-kuliah" && method === "POST") {
        if (data.courses.some((c) => c.kode_mata_kuliah.toLowerCase() === String(body.kode_mata_kuliah).toLowerCase())) throw Error("Kode mata kuliah sudah digunakan.");
        data.courses.push({ ...body, mata_kuliah_id: nextId(data.courses, "mata_kuliah_id") });
      } else if (route === "/kategori-tugas" && method === "POST") {
        data.categories.push({ ...body, kategori_id: nextId(data.categories, "kategori_id") });
      } else if (route === "/tugas" && method === "POST") {
        data.tasks.push({ ...body, tugas_id: nextId(data.tasks, "tugas_id") });
      } else {
        const match = route.match(/^\/tugas\/(\d+)$/);
        if (!match) throw Error("Endpoint tidak ditemukan.");
        const id = Number(match[1]), index = data.tasks.findIndex((t) => t.tugas_id === id);
        if (index < 0) throw Error("Tugas tidak ditemukan.");
        if (method === "GET") return respond(enrich(data.tasks[index], data));
        if (method === "PUT") data.tasks[index] = { ...data.tasks[index], ...body };
        else if (method === "DELETE") data.tasks.splice(index, 1);
        else throw Error("Metode tidak didukung.");
      }
      const allData = read(KEYS.data, {}); allData[user.id] = data; write(KEYS.data, allData);
      return respond({ message: "Data berhasil disimpan." }, 201);
    } catch (error) { return respond({ message: error.message || "Terjadi kesalahan." }, 400); }
  };
})();
