const { products: ALL, cats: CATS, settings: SET } = STORE;
const $ = (id) => document.getElementById(id);
const money = (n) => SET.currency + n;
const wa = (t) => `https://wa.me/${SET.whatsapp}?text=${encodeURIComponent(t)}`;
const find = (id) => ALL.find((x) => x.id === id);
let cart = {}, q = "";
try { cart = JSON.parse(localStorage.getItem("alamir-cart")) || {}; } catch (e) {}
Object.keys(cart).forEach((id) => find(id) || delete cart[id]);
const save = () => { try { localStorage.setItem("alamir-cart", JSON.stringify(cart)); } catch (e) {} $("count").textContent = Object.values(cart).reduce((a, b) => a + b, 0); };
const price = (p) => (+p.old_price > +p.price ? `<s>${money(p.old_price)}</s> ` : "") + money(p.price);
const cover = (p, cls = "") => `<div class="cover ${cls}${p.img ? " hasimg" : ""}" style="--h:${p.hue}${p.img ? `;--img:url('${p.img.replace(/['()\\]/g, "")}')` : ""}"><span class="plat">${p.platform}</span><span class="name">${p.title}</span></div>`;
const card = (p) => `<article class="card"><a class="cardlink" href="#/item/${p.id}">${cover(p)}</a><div class="cbody"><a class="ctitle" href="#/item/${p.id}">${p.title}</a><div class="row"><strong class="price">${price(p)}</strong><button class="addc" data-add="${p.id}" aria-label="أضف إلى السلة">+</button></div></div></article>`;
const section = (title, body) => `<section class="list"><h1 class="ph">${title}</h1>${body}</section>`;
const grid = (l) => (l.length ? `<div class="grid">${l.map(card).join("")}</div>` : '<p class="empty">لا توجد مواد بعد.</p>');
const text = (t) => `<p class="desc" style="white-space:pre-line">${t || "قريباً."}</p>`;
const PAGES = {
  home: () => section(q ? "نتائج البحث" : "كل المواد", grid(ALL.filter((p) => p.title.toLowerCase().includes(q)))),
  cat: (id) => { const c = CATS.find((x) => x.id === id); return section(c ? c.name : "القسم", grid(ALL.filter((p) => p.type === id))); },
  offers: () => section("العروض", grid(ALL.filter((p) => +p.old_price > +p.price))),
  about: () => section("من نحن", text(SET.about)),
  services: () => section("الصيانة والخدمات", text(SET.services)),
  contact: () => section("تواصل معنا", text(`${SET.address}\n${SET.phone}`) + `<iframe title="الخريطة" loading="lazy" style="width:100%;height:360px;border:0" src="https://www.google.com/maps?q=${encodeURIComponent("البحصة دمشق")}&output=embed"></iframe>`),
  item: (id) => { const p = find(id); if (!p) return PAGES.home(); return section(p.title, `<div class="detail dwrap">${cover(p, "big")}<div class="dinfo">${text(p.desc)}${text(p.specs || " ")}<strong class="price big">${price(p)}</strong><div class="actions"><button class="buy lg" data-add="${p.id}">أضف إلى السلة</button></div></div></div>`); },
  cart: () => {
    const l = Object.entries(cart).map(([id, n]) => [find(id), n]);
    if (!l.length) return section("السلة", '<p class="empty">السلة فارغة.</p>');
    const total = l.reduce((s, [p, n]) => s + p.price * n, 0);
    const msg = "مرحباً، أريد طلب:\n" + l.map(([p, n]) => `- ${p.title} ×${n}`).join("\n") + `\nالمجموع: ${money(total)}`;
    return section("السلة", `<ul class="lines">${l.map(([p, n]) => `<li class="line"><div class="lt">${p.title}</div><div class="qty"><button data-dec="${p.id}">−</button><span>${n}</span><button data-add="${p.id}">+</button></div><strong class="price">${money(p.price * n)}</strong></li>`).join("")}</ul><div class="sum"><span>المجموع</span><strong class="price big">${money(total)}</strong></div><div class="actions"><a class="buy lg" id="order" target="_blank" rel="noopener" href="${wa(msg)}">أرسل الطلب عبر واتساب</a></div>`);
  },
};
function route() {
  const [, page, arg] = (location.hash.slice(1) || "/").split("/");
  $("view").innerHTML = (PAGES[page] || PAGES.home)(arg);
  document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === (location.hash || "#/")));
}
document.querySelector(".nav a").insertAdjacentHTML("afterend", CATS.map((c) => `<a href="#/cat/${c.id}">${c.name}</a>`).join(""));
document.addEventListener("click", (e) => {
  if (e.target.closest("#order")) {
    let token;
    try { const s = JSON.parse(localStorage.getItem(`sb-${new URL(CONFIG.url).hostname.split(".")[0]}-auth-token`)); if (s.expires_at * 1000 > Date.now()) token = s.access_token; } catch (err) {}
    STORE.api("rpc/place_order", { method: "POST", keepalive: true, body: JSON.stringify({ cart }), headers: token ? { ...STORE.headers, Authorization: "Bearer " + token } : STORE.headers }).catch(() => {});
    return;
  }
  const d = e.target.closest("button")?.dataset;
  if (d?.add) cart[d.add] = (cart[d.add] || 0) + 1;
  else if (d?.dec) { if (!--cart[d.dec]) delete cart[d.dec]; }
  else return;
  save(); route();
});
$("q").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); if (location.hash !== "#/") location.hash = "#/"; route(); });
$("waFoot").href = wa("مرحباً، لدي استفسار");
addEventListener("hashchange", () => { route(); scrollTo(0, 0); });
save(); route();
