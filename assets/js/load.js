// يقرأ من قاعدة البيانات، وإن لم تُضبط أو تعذّر الاتصال يعرض النسخة المحلية data.js
(async () => {
  const { url, key } = window.CONFIG;
  const script = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
  const headers = { apikey: key, "Content-Type": "application/json" };
  const api = async (path, opt = {}) => { const r = await fetch(url + "/rest/v1/" + path, { headers, signal: AbortSignal.timeout(6000), ...opt }); if (!r.ok) throw r.status; return r; };
  const token = () => { try { const s = JSON.parse(localStorage.getItem(`sb-${new URL(url).hostname.split(".")[0]}-auth-token`)); if (s.expires_at * 1000 > Date.now()) return s.access_token; } catch (e) {} return null; };
  const safe = (o) => { for (const k in o) if (typeof o[k] === "string") o[k] = o[k].replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "”"); return o; };
  try {
    if (!url) throw 0;
    const [products, settings] = await Promise.all(["products?active=eq.true&order=sort.desc,created_at.desc", "settings?id=eq.1"].map(async (p) => (await api(p)).json()));
    window.STORE_DATA = { products, settings: settings[0] };
  } catch (e) { await script("assets/js/data.js"); }
  STORE_DATA.products.forEach(safe); safe(STORE_DATA.settings);
  await script("assets/js/games.js"); await script("assets/js/app.js");
  // تسجيل الطلب في لوحة التحكم عند إرساله عبر واتساب
  if (url) document.addEventListener("click", (e) => {
    if (e.target.closest(".sum + .actions a.buy")) api("rpc/place_order", { method: "POST", keepalive: true, body: JSON.stringify({ cart }), headers: token() ? { ...headers, Authorization: "Bearer " + token() } : headers }).catch(() => {});
  });
})();
