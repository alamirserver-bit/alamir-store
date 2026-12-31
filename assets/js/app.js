const { products: ALL, cats: CATS, settings: SET } = STORE;
const $ = (id) => document.getElementById(id);
const money = (n) => SET.currency + n;
const wa = (t) => `https://wa.me/${SET.whatsapp}?text=${encodeURIComponent(t)}`;
const find = (id) => ALL.find((x) => x.id === id);
let cart = {}, q = "";
try { cart = JSON.parse(localStorage.getItem("alamir-cart")) || {}; } catch (e) {}
Object.keys(cart).forEach((id) => find(id) || delete cart[id]);
const save = () => { try { localStorage.setItem("alamir-cart", JSON.stringify(cart)); } catch (e) {} $("count").textContent = Object.values(cart).reduce((a, b) => a + b, 0); };
const LOGO = new URL("assets/img/logo.png", location.href).href;
document.head.insertAdjacentHTML("beforeend", "<style>.cover.nologo{background-size:65%!important;background-repeat:no-repeat!important;background-position:center!important}</style>");
const price = (p) => !(+p.price > 0) ? "السعر عند الاستفسار" : (+p.old_price > +p.price ? `<s>${money(p.old_price)}</s> ` : "") + money(p.price);
const cover = (p, cls = "") => `<div class="cover ${cls}${p.img ? " hasimg" : " hasimg nologo"}" style="--h:${p.hue}${`;--img:url('${p.img ? p.img.replace(/['()\\]/g, "") : LOGO}')`}"><span class="plat">${p.platform}</span><span class="name">${p.title}</span></div>`;
const card = (p) => `<article class="card"><a class="cardlink" href="#/item/${p.id}">${cover(p)}</a><div class="cbody"><a class="ctitle" href="#/item/${p.id}">${p.title}</a><div class="row"><strong class="price">${price(p)}</strong>${+p.price > 0 ? `<button class="addc" data-add="${p.id}" aria-label="أضف إلى السلة">+</button>` : ""}</div></div></article>`;
const section = (title, body) => `<section class="list"><h1 class="ph">${title}</h1>${body}</section>`;
const grid = (l) => (l.length ? `<div class="grid">${l.map(card).join("")}</div>` : '<p class="empty">لا توجد مواد بعد.</p>');
const text = (t) => `<p class="desc" style="white-space:pre-line">${t || "قريباً."}</p>`;
const PAGES = {
  home: () => (STORE.session || q ? "" : `<section class="list"><div class="panel"><h2>تسجيل الدخول</h2><label>البريد<input id="le" type="email"></label><label>كلمة المرور<input id="lp" type="password"></label><p id="lm" class="note"></p><div class="actions"><button class="buy" data-login>دخول</button><a class="ghost" href="account.html">حساب جديد أو نسيت كلمة المرور</a></div></div></section>`) + section(q ? "نتائج البحث" : "كل المواد", grid(ALL.filter((p) => p.title.toLowerCase().includes(q)))),
  cat: (id) => { const c = CATS.find((x) => x.id === id); return section(c ? c.name : "القسم", grid(ALL.filter((p) => p.type === id))); },
  offers: () => section("العروض", grid(ALL.filter((p) => +p.old_price > +p.price))),
  about: () => section("من نحن", text(SET.about)),
  services: () => section("الصيانة والخدمات", text(SET.services)),
  contact: () => section("تواصل معنا", text(`${SET.address}\n${SET.phone}`) + `<iframe title="الخريطة" loading="lazy" style="width:100%;height:360px;border:0" src="https://www.google.com/maps?q=${encodeURIComponent("البحصة دمشق")}&output=embed"></iframe>`),
  item: (id) => { const p = find(id); if (!p) return PAGES.home(); return section(p.title, `<div class="detail dwrap">${cover(p, "big")}<div class="dinfo">${text(p.desc)}${text(p.specs || " ")}<strong class="price big">${price(p)}</strong><div class="actions">${+p.price > 0 ? `<button class="buy lg" data-add="${p.id}">أضف إلى السلة</button>` : `<a class="buy lg" href="${wa("ما سعر: " + p.title)}">اسأل عن السعر</a>`}</div></div></div>`); },
  cart: () => {
    const l = Object.entries(cart).map(([id, n]) => [find(id), n]);
    if (!l.length) return section("السلة", '<p class="empty">السلة فارغة.</p>');
    const total = l.reduce((s, [p, n]) => s + p.price * n, 0);
    const msg = "مرحباً، أريد طلب:\n" + l.map(([p, n]) => `- ${p.title} ×${n}`).join("\n") + `\nالمجموع: ${money(total)}`;
    return section("السلة", `<ul class="lines">${l.map(([p, n]) => `<li class="line"><div class="lt">${p.title}</div><div class="qty"><button data-dec="${p.id}">−</button><span>${n}</span><button data-add="${p.id}">+</button></div><strong class="price">${money(p.price * n)}</strong></li>`).join("")}</ul><div class="sum"><span>المجموع</span><strong class="price big">${money(total)}</strong></div><div class="panel"><label>الاسم<input id="on" maxlength="80"></label><label>رقم الهاتف<input id="op" type="tel" dir="ltr"></label><label>العنوان<input id="oa" maxlength="200"></label><p id="om" class="note"></p><div class="actions"><button class="buy lg" data-checkout>إتمام الطلب</button><a class="ghost" target="_blank" rel="noopener" href="${wa(msg)}">أو اسأل عبر واتساب</a></div></div>`);
  },
};
function route() {
  const [, page, arg] = (location.hash.slice(1) || "/").split("/");
  $("view").innerHTML = (PAGES[page] || PAGES.home)(arg);
  document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === (location.hash || "#/")));
}
document.querySelector(".nav a").insertAdjacentHTML("afterend", CATS.map((c) => `<a href="#/cat/${c.id}">${c.name}</a>`).join(""));
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (b && "login" in b.dataset) {
    const { error } = await STORE.db.auth.signInWithPassword({ email: $("le").value.trim(), password: $("lp").value });
    if (error) $("lm").textContent = "البريد أو كلمة المرور غير صحيحة"; else location.reload();
    return;
  }
  if (b && "checkout" in b.dataset) {
    b.disabled = true;
    const { data, error } = await STORE.db.rpc("place_order", { cart, cust_name: $("on").value.trim(), cust_phone: $("op").value.replace(/[\s-]/g, ""), cust_address: $("oa").value.trim() });
    if (error) { $("om").textContent = error.message; b.disabled = false; return; }
    cart = {}; save();
    $("view").innerHTML = section("تم استلام طلبك", `<p class="desc">رقم الطلب ${+data}. سنتواصل معك لتأكيده.</p><a class="buy" href="#/">متابعة التسوق</a>`);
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
