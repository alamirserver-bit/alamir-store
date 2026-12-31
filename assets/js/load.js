(async () => {
  const { url, key } = window.CONFIG, headers = { apikey: key, "Content-Type": "application/json" };
  const api = async (p, o = {}) => { const r = await fetch(url + "/rest/v1/" + p, { headers, ...o }); if (!r.ok) throw r.status; return r; };
  const safe = (o) => { for (const k in o) if (typeof o[k] === "string") o[k] = o[k].replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "”"); return o; };
  try {
    const [p, c, s] = await Promise.all(["products?active=eq.true&order=created_at.desc", "categories?order=sort", "settings?id=eq.1"].map(async (q) => (await api(q)).json()));
    const db = supabase.createClient(url, key); let session = null;
    // عميل الجملة المسجل دخوله يرى أسعاره
    try {
      const { data: { session: s0 } } = await db.auth.getSession();
      session = s0;
      if (session) {
        const h = { ...headers, Authorization: "Bearer " + session.access_token };
        if (await (await api("rpc/is_wholesale", { method: "POST", headers: h, body: "{}" })).json()) {
          const w = Object.fromEntries((await (await api("wholesale_prices", { headers: h })).json()).map((x) => [x.product_id, x.price]));
          p.forEach((x) => { if (w[x.id]) { x.price = w[x.id]; x.old_price = null; } });
        }
      }
    } catch (e) {}
    window.STORE = { db, session, products: p.map(safe), cats: c.map(safe), settings: safe(s[0]), api, headers };
  } catch (e) { document.getElementById("view").innerHTML = '<p class="empty">تعذّر تحميل المتجر. حدّث الصفحة بعد قليل.</p>'; return; }
  const s = document.createElement("script"); s.src = "assets/js/app.js"; document.body.append(s);
})();
