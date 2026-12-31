const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const toast = (m) => { $("toast").textContent = m; $("toast").classList.add("show"); setTimeout(() => $("toast").classList.remove("show"), 2500); };
const run = async (q) => { const { data, error } = await q; if (error) { toast("خطأ: " + error.message); throw error; } return data; };
const TYPES = {};
const STATUS = { new: "جديد", confirmed: "مؤكد", done: "مُسلَّم", cancelled: "ملغى" };
const field = (n, label, v, type = "text", extra = "") => `<label>${label}<input name="${n}" type="${type}" value="${esc(v)}" ${extra}></label>`;
const area = (n, label, v) => `<label>${label}<textarea name="${n}" rows="3">${esc(v)}</textarea></label>`;
const options = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${t}</option>`).join("");
let db, me, products = [], search = "";
const PERMS = { products: "المنتجات", orders: "الطلبات", settings: "الإعدادات", pos: "نقطة البيع", cash: "الصندوق", customers: "العملاء", profit: "الأرباح" };
const ROLES = { customer: "عميل", staff: "موظف", admin: "مدير" };
const can = (p) => p === "home" || me.role === "admin" || (p !== "users" && me.perms.includes(p === "categories" || p === "moves" ? "products" : p));

const pages = {
  async users() {
    const u = await run(db.from("profiles").select("*").order("role").limit(500));
    return `<p class="note">ينشئ الموظف حسابه من صفحة «حسابي»، ثم تمنحه الدور والصلاحيات هنا.</p>${u.map((x) => `<form class="panel user" data-id="${x.id}"><b>${esc(x.name || "بلا اسم")}</b> <small dir="ltr">${esc(x.email)}</small>
      <label>الدور<select name="role"${x.id === me.id ? " disabled" : ""}>${options(ROLES, x.role)}</select></label>
      <div class="actions">${Object.entries(PERMS).map(([k, t]) => `<label class="chk"><input type="checkbox" name="${k}"${x.perms.includes(k) ? " checked" : ""}> ${t}</label>`).join("")}</div>${x.id === me.id ? "" : '<button class="buy">حفظ</button>'}</form>`).join("<br>")}`;
  },
  async home() {
    const [p, o] = await Promise.all([run(db.from("products").select("active,stock")), run(db.from("orders").select("status,total"))]);
    const stats = [["المنتجات", p.length], ["المخفية", p.filter((x) => !x.active).length], ["نفد مخزونها", p.filter((x) => x.stock === 0).length],
      ["طلبات جديدة", o.filter((x) => x.status === "new").length], ["مجموع المسلَّم", o.filter((x) => x.status === "done").reduce((s, x) => s + +x.total, 0)]];
    return `<div class="grid">${stats.map(([t, n]) => `<div class="panel"><small>${t}</small><h2>${n}</h2></div>`).join("")}</div>`;
  },
  async products() {
    products = await run(db.from("products").select("*").order("sort", { ascending: false }).order("created_at", { ascending: false }));
    return `<div class="panel"><div class="bar"><input id="s" type="search" placeholder="بحث…" value="${esc(search)}"><button class="buy" data-edit="">منتج جديد</button></div><ul class="plist" id="rows">${rows()}</ul></div>`;
  },
  async orders() {
    const o = await run(db.from("orders").select("*").order("id", { ascending: false }).limit(200));
    return `<div class="panel"><ul class="plist">${o.map((x) => `<li><div class="pt"><b>#${x.id} · ${x.total} · ${esc(x.name || "زائر")} ${esc(x.phone)}</b><small>${new Date(x.created_at).toLocaleString("ar")}<br>${x.items.map((i) => `${esc(i.title)} ×${+i.qty}`).join("، ")}</small></div><select data-order="${x.id}">${options(STATUS, x.status)}</select></li>`).join("") || "<li>لا توجد طلبات بعد.</li>"}</ul></div>`;
  },
  async settings() {
    const s = await run(db.from("settings").select("*").single());
    return `<form class="panel" id="set">${field("whatsapp", "واتساب (دولي بدون +)", s.whatsapp)}${field("phone", "الهاتف", s.phone)}${field("currency", "العملة", s.currency)}${area("about", "صفحة من نحن", s.about)}${area("services", "الصيانة والخدمات", s.services)}${field("address", "العنوان", s.address)}<button class="buy">حفظ</button></form>`;
  },
};
const rows = () => products.filter((p) => p.title.toLowerCase().includes(search.toLowerCase())).map((p) =>
  `<li><div class="pt"><b>${esc(p.title)}</b><small>${TYPES[p.type]} · ${esc(p.platform)} · ${p.price}${p.active ? "" : " · مخفي"}</small></div><button class="ghost sm" data-edit="${esc(p.id)}">تعديل</button><button class="ghost sm del" data-del="${esc(p.id)}">حذف</button></li>`).join("") || "<li>لا توجد منتجات.</li>";
function edit(id) {
  if (!Object.keys(TYPES).length) return toast("أضف قسماً أولاً من صفحة الأقسام");
  const p = products.find((x) => x.id === id) || { platform: "", hue: 210, active: true };
  $("view").innerHTML = `<form class="panel" id="prod" data-id="${esc(p.id)}" data-img="${esc(p.img)}"><h2>${p.id ? "تعديل منتج" : "منتج جديد"}</h2>
    <label>النوع<select name="type">${options(TYPES, p.type)}</select></label>${field("title", "الاسم", p.title, "text", "required")}
    ${field("platform", "المنصّة أو الماركة (اختياري)", p.platform)}${field("price", "السعر", p.price, "number", "required min=0 step=any")}
    ${field("old_price", "السعر قبل الخصم (للعروض)", p.old_price, "number", "min=0 step=any")}
    ${field("stock", "الكمية (اتركها فارغة إن لم تتابع المخزون)", p.stock, "number", "min=0")}${field("genre", "التصنيف", p.genre)}
    ${area("desc", "الوصف", p.desc)}${area("specs", "المواصفات (سطر لكل مواصفة)", p.specs)}<label>صورة<input name="file" type="file" accept="image/*"></label>
    <label class="chk"><input type="checkbox" name="featured"${p.featured ? " checked" : ""}> مميّز</label><label class="chk"><input type="checkbox" name="active"${p.active ? " checked" : ""}> ظاهر في المتجر</label>
    <div class="actions"><button class="buy">حفظ</button><button type="button" class="ghost" data-back>رجوع</button></div></form>`;
}
async function upload(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 600 / bmp.width), c = document.createElement("canvas");
  c.width = bmp.width * k; c.height = bmp.height * k; c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.8));
  const name = crypto.randomUUID() + (blob.type === "image/webp" ? ".webp" : ".png");
  await run(db.storage.from("products").upload(name, blob, { contentType: blob.type }));
  return db.storage.from("products").getPublicUrl(name).data.publicUrl;
}
async function show() {
  const { data: { session } } = await db.auth.getSession();
  $("tabs").hidden = $("out").hidden = !session;
  if (!session) return void ($("view").innerHTML = `<form class="panel" id="login">${field("email", "البريد", "", "email", "required")}${field("password", "كلمة المرور", "", "password", "required")}<button class="buy">دخول</button></form>`);
  me = (await run(db.from("profiles").select("*").eq("id", session.user.id).single()));
  if (me.role === "customer") { $("tabs").hidden = true; return void ($("view").innerHTML = '<p class="empty">هذا الحساب لا يملك صلاحية الدخول إلى اللوحة.</p>'); }
  document.querySelectorAll("#tabs a").forEach((a) => (a.hidden = !can(a.hash.slice(1))));
  const h = location.hash.slice(1), page = pages[h] && can(h) ? h : "home";
  document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.hash === "#" + page));
  $("view").innerHTML = await pages[page]();
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f)), btn = f.querySelector("button");
  btn.disabled = true;
  try {
    if (f.id === "login") { await run(db.auth.signInWithPassword(v)); await show(); }
    else if (f.classList.contains("user")) {
      const perms = Object.keys(PERMS).filter((k) => f.elements[k].checked);
      await run(db.from("profiles").update({ role: v.role, perms }).eq("id", f.dataset.id)); toast("تم الحفظ");
    }
    else if (f.id === "set") { await run(db.from("settings").update(v).eq("id", 1)); toast("تم الحفظ"); }
    else {
      const file = f.elements.file.files[0], ws = v.wholesale, cost = v.cost; delete v.cost; delete v.file; delete v.wholesale;
      Object.assign(v, { price: +v.price, old_price: v.old_price === "" ? null : +v.old_price, stock: v.stock === "" ? null : +v.stock, featured: f.elements.featured.checked, active: f.elements.active.checked, img: file ? await upload(file) : f.dataset.img });
      const saved = await run((f.dataset.id ? db.from("products").update(v).eq("id", f.dataset.id) : db.from("products").insert(v)).select("id").single());
      await run(+ws > 0 ? db.from("wholesale_prices").upsert({ product_id: saved.id, price: +ws }) : db.from("wholesale_prices").delete().eq("product_id", saved.id));
      if (cost !== "") await run(db.from("product_costs").upsert({ product_id: saved.id, cost: +cost }));
      toast("تم الحفظ"); await show();
    }
  } finally { btn.disabled = false; }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "out") { await db.auth.signOut(); show(); }
  else if ("edit" in b.dataset) edit(b.dataset.edit);
  else if ("back" in b.dataset) show();
  else if (b.dataset.del && confirm("حذف المنتج؟")) { await run(db.from("products").delete().eq("id", b.dataset.del)); show(); }
});
document.addEventListener("input", (e) => { if (e.target.id === "s") { search = e.target.value; $("rows").innerHTML = rows(); } });
document.addEventListener("change", async (e) => { if (e.target.dataset.order) { await run(db.from("orders").update({ status: e.target.value }).eq("id", e.target.dataset.order)); toast("تم التحديث"); } });
if (!CONFIG.url) $("view").innerHTML = '<p class="empty">لوحة التحكم تحتاج ربط قاعدة البيانات أولاً. اتبع الخطوات في ملف SETUP.md.</p>';
else { db = supabase.createClient(CONFIG.url, CONFIG.key); window.addEventListener("hashchange", show); show(); }
