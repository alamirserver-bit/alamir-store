// نقطة البيع وإدارة الأقسام
let cats = [], stockList = [], bill = {};
async function loadCats() {
  cats = await run(db.from("categories").select("*").order("sort"));
  cats.forEach((c) => (TYPES[c.id] = esc(c.name)));
}
const productsPage = pages.products;
pages.products = async () => { await loadCats(); return productsPage(); };

pages.categories = async () => {
  await loadCats();
  return `<div class="panel"><p class="note">القسم الجديد يظهر في قائمة المتجر، وتختاره عند إضافة المنتج.</p>
    <ul class="plist">${cats.map((c) => `<li><div class="pt"><input value="${esc(c.name)}" id="cat-${c.id}"></div><button class="ghost sm" data-savecat="${c.id}">حفظ</button><button class="ghost sm del" data-delcat="${c.id}">حذف</button></li>`).join("")}</ul>
    <label>قسم جديد<input id="newcat" maxlength="40"></label><button class="buy" data-addcat>إضافة</button></div>`;
};

let tier = "retail", over = {}, custs = [];
const priceOf = (p) => over[p.id] ?? (tier === "wholesale" ? wsPrices[p.id] : p.price);
const posList = (q = "") => stockList.filter((p) => p.title.toLowerCase().includes(q.toLowerCase())).map((p) =>
  `<li><div class="pt"><b>${esc(p.title)}</b><small>${esc(p.platform)} · ${priceOf(p) ?? "بلا سعر جملة"}${p.stock === null ? "" : " · المتوفر " + p.stock}</small></div><button class="ghost sm" data-add="${esc(p.id)}"${p.stock === 0 || priceOf(p) === undefined ? " disabled" : ""}>أضف</button></li>`).join("");
function drawBill() {
  let total = 0;
  $("bill").innerHTML = Object.entries(bill).map(([id, n]) => {
    const p = stockList.find((x) => x.id === id); total += priceOf(p) * n;
    return `<li><div class="pt"><b>${esc(p.title)}</b><small>${n} ×</small> <input type="number" min="0" step="any" data-price="${esc(id)}" value="${priceOf(p) ?? ""}" style="width:110px"></div><button class="ghost sm" data-minus="${esc(id)}">−</button></li>`;
  }).join("") || "<li>الفاتورة فارغة</li>";
  $("total").textContent = "المجموع: " + total.toLocaleString("en") + " ل.س";
}
pages.pos = async () => {
  stockList = await run(db.from("products").select("id,title,platform,price,stock").eq("active", true).order("title"));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const mine = await run(db.from("orders").select("total").eq("cashier_id", me.id).eq("status", "done").gte("created_at", today.toISOString()));
  bill = {}; over = {}; tier = "retail"; await loadWs(); custs = await run(db.from("customers").select("name,phone").limit(1000));
  setTimeout(drawBill);
  return `<div class="panel"><h2>الفاتورة</h2><ul class="plist" id="bill"></ul><h2 id="total"></h2><label>اسم الزبون (مطلوب للآجل)<input id="cust" list="custlist"></label><datalist id="custlist">${custs.map((c) => `<option value="${esc(c.name)}">${esc(c.phone)}</option>`).join("")}</datalist><label>قائمة الأسعار<select id="tier"><option value="retail">مفرق</option><option value="wholesale">جملة</option></select></label><label>طريقة الدفع<select id="pay"><option value="cash">نقدي</option><option value="credit">آجل</option><option value="sham">شام كاش</option></select></label>
    <div class="actions"><button class="buy" data-sell>إتمام البيع</button></div><small>مبيعاتك اليوم: ${mine.reduce((s, o) => s + +o.total, 0)}</small><div id="receipt"></div></div><br>
    <div class="panel"><input id="posq" type="search" placeholder="ابحث عن منتج…"><ul class="plist" id="poslist">${posList()}</ul></div>`;
};

document.addEventListener("change", (e) => { if (e.target.id === "tier") { tier = e.target.value; bill = {}; over = {}; drawBill(); $("poslist").innerHTML = posList($("posq").value); } });
document.addEventListener("change", (e) => { const id = e.target.dataset.price; if (id) { over[id] = +e.target.value; drawBill(); } });
document.addEventListener("input", (e) => { if (e.target.id === "posq") $("poslist").innerHTML = posList(e.target.value); });
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.add) { const p = stockList.find((x) => x.id === d.add), n = (bill[d.add] || 0) + 1; if (p.stock !== null && n > p.stock) return toast("لا توجد كمية إضافية"); bill[d.add] = n; drawBill(); }
  else if (d.minus) { if (!--bill[d.minus]) delete bill[d.minus]; drawBill(); }
  else if ("sell" in d) {
    if (!Object.keys(bill).length) return toast("الفاتورة فارغة");
    b.disabled = true;
    try {
      const sale = await run(db.rpc("pos_sale", { cart: bill, customer: $("cust").value, pay: $("pay").value, price_list: tier, prices: over }));
      $("view").innerHTML = await pages.pos();
      $("receipt").innerHTML = invoice(sale);
    } finally { b.disabled = false; }
  }
  else if ("print" in d) window.print();
  else if (d.savecat || "addcat" in d) {
    const name = $(d.savecat ? "cat-" + d.savecat : "newcat").value.trim();
    if (!name) return toast("اكتب اسم القسم");
    await run(d.savecat ? db.from("categories").update({ name }).eq("id", d.savecat) : db.from("categories").insert({ name, sort: cats.length + 1 }));
    toast("تم الحفظ"); show();
  }
  else if (d.delcat && confirm("حذف القسم؟ لا يُحذف إن كان فيه منتجات.")) { await run(db.from("categories").delete().eq("id", d.delcat)); show(); }
});
document.head.insertAdjacentHTML("beforeend", "<style>@media print{body *{visibility:hidden}#receipt,#receipt *{visibility:visible;color:#000}#receipt{position:absolute;top:0;right:0;width:100%}#receipt button{display:none}}</style>");
if (db && ["#pos", "#categories"].includes(location.hash)) show();

// ---------- الفاتورة وطرق الدفع وحركة المواد والصندوق ----------
const PAY = { cash: "نقدي", credit: "آجل", sham: "شام كاش" };
let invoice = (s) => `<div class="inv"><h2>الأمير تك</h2><p>دمشق، البحصة، مقابل فرن مرحبا · 0989815272</p><p>فاتورة رقم ${s.id} · ${new Date(s.created_at).toLocaleString("ar-SY")}<br>الزبون: ${esc(s.name || "—")} · الدفع: ${PAY[s.payment] || "—"}</p>
  <table><tr><th>المادة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr>${s.items.map((i) => `<tr><td>${esc(i.title)}</td><td>${+i.qty}</td><td>${+i.price}</td><td>${i.qty * i.price}</td></tr>`).join("")}</table><h2>المجموع: ${+s.total}</h2></div><button class="ghost" data-print>طباعة A5</button>`;

let history_ = [];
pages.orders = async () => {
  history_ = await run(db.from("orders").select("*").order("id", { ascending: false }).limit(200));
  return `<div class="panel"><div id="receipt"></div><ul class="plist">${history_.map((o) => `<li><div class="pt"><b>#${o.id} · ${o.total} · ${esc(o.name || "زائر")} ${esc(o.phone)} ${esc(o.address)}</b><small>${new Date(o.created_at).toLocaleString("ar")} · ${o.payment ? PAY[o.payment] : "غير مدفوع"}</small></div>
    <select data-order="${o.id}">${options(STATUS, o.status)}</select>${o.payment ? "" : `<select data-pay="${o.id}">${options({ "": "تحصيل…", ...PAY }, "")}</select>`}<button class="ghost sm" data-inv="${o.id}">فاتورة</button></li>`).join("") || "<li>لا توجد فواتير بعد.</li>"}</ul></div>`;
};

pages.moves = async () => {
  const [p, m] = await Promise.all([run(db.from("products").select("id,title,stock").order("title")), run(db.from("stock_moves").select("*,products(title)").order("id", { ascending: false }).limit(100))]);
  return `<div class="panel"><h2>حركة المواد</h2><label>المادة<select id="mp">${p.map((x) => `<option value="${esc(x.id)}">${esc(x.title)} (${x.stock ?? 0})</option>`).join("")}</select></label>
    <label>النوع<select id="mk">${options({ 1: "إدخال", "-1": "إخراج" }, "1")}</select></label><label>الكمية<input id="mq" type="number" min="1" value="1"></label><label>ملاحظة<input id="mn"></label><button class="buy" data-move>تسجيل</button>
    <ul class="plist">${m.map((x) => `<li><div class="pt"><b>${x.qty > 0 ? "إدخال" : "إخراج"} ${Math.abs(x.qty)} · ${esc(x.products?.title)}</b><small>${new Date(x.created_at).toLocaleString("ar")} ${esc(x.note)}</small></div></li>`).join("")}</ul></div>`;
};

let day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Damascus" });
pages.cash = async () => {
  const [s, all] = await Promise.all([run(db.rpc("cash_day", { d: day })), run(db.from("cash_moves").select("*").order("id", { ascending: false }).limit(200))]);
  const m = all.filter((x) => new Date(x.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Damascus" }) === day);
  const rows = [["رصيد أول اليوم", s.opening], ["مبيعات نقدية", s.cash], ["مقبوضات", s.in], ["مصروفات", s.out], ["رصيد الصندوق", s.opening + s.cash + s.in - s.out], ["شام كاش", s.sham], ["آجل", s.credit]];
  return `<div class="panel" id="receipt"><h2>الحركة اليومية للصندوق</h2><input type="date" id="day" value="${day}">${rows.map(([t, v]) => `<p><b>${t}:</b> ${v}</p>`).join("")}<ul class="plist">${m.map((x) => `<li>${x.kind === "in" ? "قبض" : "صرف"} ${x.amount} · ${esc(x.note)}</li>`).join("")}</ul><button class="ghost" data-print>طباعة A5</button></div><br>
    <div class="panel"><label>الحركة<select id="ck">${options({ in: "قبض", out: "صرف" }, "in")}</select></label><label>المبلغ<input id="ca" type="number" min="0" step="any"></label><label>البيان<input id="cn"></label><button class="buy" data-cash>تسجيل</button></div>`;
};

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.inv) $("receipt").innerHTML = invoice(history_.find((o) => o.id == d.inv));
  else if ("move" in d) {
    b.disabled = true;
    try { await run(db.rpc("stock_move", { pid: $("mp").value, q: $("mk").value * Math.abs(parseInt($("mq").value, 10)), note: $("mn").value })); toast("تم التسجيل"); await show(); } finally { b.disabled = false; }
  } else if ("cash" in d) {
    b.disabled = true;
    try { await run(db.from("cash_moves").insert({ kind: $("ck").value, amount: +$("ca").value, note: $("cn").value })); toast("تم التسجيل"); await show(); } finally { b.disabled = false; }
  }
});
document.addEventListener("change", async (e) => {
  if (e.target.id === "day" && e.target.value) { day = e.target.value; show(); }
  if (e.target.dataset.pay && e.target.value) { await run(db.from("orders").update({ payment: e.target.value, paid_at: new Date().toISOString(), status: "done" }).eq("id", e.target.dataset.pay)); show(); }
});
document.head.insertAdjacentHTML("beforeend", "<style>.inv table{width:100%;border-collapse:collapse}.inv td,.inv th{border:1px solid #888;padding:4px;text-align:start}@media print{@page{size:A5;margin:10mm}body{background:#fff}#receipt{font-size:11pt}#receipt input{border:0}}</style>");
if (db && ["#orders", "#moves", "#cash"].includes(location.hash)) show();
