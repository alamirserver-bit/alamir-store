(async () => {
  const { url, key } = window.CONFIG, headers = { apikey: key, "Content-Type": "application/json" };
  const api = async (p, o = {}) => { const r = await fetch(url + "/rest/v1/" + p, { headers, ...o }); if (!r.ok) throw r.status; return r; };
  const safe = (o) => { for (const k in o) if (typeof o[k] === "string") o[k] = o[k].replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "”"); return o; };
  try {
    const [p, c, s] = await Promise.all(["products?active=eq.true&order=created_at.desc", "categories?order=sort", "settings?id=eq.1"].map(async (q) => (await api(q)).json()));
    window.STORE = { products: p.map(safe), cats: c.map(safe), settings: safe(s[0]), api, headers };
  } catch (e) { document.getElementById("view").innerHTML = '<p class="empty">تعذّر تحميل المتجر. حدّث الصفحة بعد قليل.</p>'; return; }
  const s = document.createElement("script"); s.src = "assets/js/app.js"; document.body.append(s);
})();
