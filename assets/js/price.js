// قائمتا الأسعار (مفرق / جملة) وعملاء الجملة
let wsPrices = {};
async function loadWs() {
  wsPrices = Object.fromEntries((await run(db.from("wholesale_prices").select("*"))).map((x) => [x.product_id, x.price]));
}
const prodPage = pages.products;
pages.products = async () => { await loadWs(); return prodPage(); };
const baseEdit = edit;
edit = (id) => {
  baseEdit(id);
  $("view").querySelector('[name="price"]')?.closest("label").insertAdjacentHTML("afterend", field("wholesale", "سعر الجملة", wsPrices[id] ?? "", "number", "min=0 step=any"));
};
pages.wholesale = async () => {
  const l = await run(db.from("wholesale_emails").select("*").order("email"));
  return `<div class="panel"><h2>عملاء الجملة</h2><p class="note">من يسجل الدخول بأحد هذه العناوين يرى أسعار الجملة. بقية العملاء يرون المفرق.</p>
    <label>البريد<input id="we" type="email" dir="ltr"></label><label>اسم العميل<input id="wn"></label><button class="buy" data-addws>إضافة</button>
    <ul class="plist">${l.map((x) => `<li><div class="pt"><b>${esc(x.name || "—")}</b><small dir="ltr">${esc(x.email)}</small></div><button class="ghost sm del" data-delws="${esc(x.email)}">حذف</button></li>`).join("")}</ul></div>`;
};
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if ("addws" in b.dataset) {
    const email = $("we").value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast("اكتب بريداً صحيحاً");
    await run(db.from("wholesale_emails").upsert({ email, name: $("wn").value.trim() })); toast("تمت الإضافة"); show();
  } else if (b.dataset.delws && confirm("إزالة العميل من الجملة؟")) { await run(db.from("wholesale_emails").delete().eq("email", b.dataset.delws)); show(); }
});

// تصميم الفاتورة
invoice = (s) => `<div class="inv"><header><img src="assets/img/logo.png" alt="الأمير تك"><div><h2>الأمير تك</h2><small>دمشق، البحصة، مقابل فرن مرحبا<br>0989815272</small></div></header>
  <section><div><small>فاتورة رقم</small><b>${s.id}</b></div><div><small>التاريخ</small><b>${new Date(s.created_at).toLocaleDateString("ar-SY")}</b></div><div><small>الدفع</small><b>${PAY[s.payment] || "—"}</b></div></section>
  <p>العميل: <b>${esc(s.name || "زبون نقدي")}</b>${s.tier === "wholesale" ? " · جملة" : ""}</p>
  <table><thead><tr><th>#</th><th>المادة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>${s.items.map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.title)}</td><td>${+i.qty}</td><td>${(+i.price).toLocaleString("en")}</td><td>${(i.qty * i.price).toLocaleString("en")}</td></tr>`).join("")}</tbody></table>
  <div class="tot"><span>المجموع الكلي</span><b>${(+s.total).toLocaleString("en")} ل.س</b></div><footer>شكراً لثقتكم بنا</footer></div><button class="ghost" data-print>طباعة A5</button>`;
document.head.insertAdjacentHTML("beforeend", `<style>
.inv{background:#fff;color:#1c2333;padding:20px;border-radius:14px;margin-bottom:10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.inv *{color:inherit}.inv header{display:flex;gap:14px;align-items:center;border-bottom:3px solid #c8a24a;padding-bottom:12px}.inv header img{height:64px}.inv h2{margin:0}
.inv section{display:flex;gap:8px;margin:12px 0}.inv section div{flex:1;background:#f4f5f8;border-radius:8px;padding:8px}.inv section small{display:block}
.inv table{width:100%;border-collapse:collapse}.inv th{background:#1c2333;color:#fff}.inv th,.inv td{border:0;border-bottom:1px solid #e3e5ea;padding:6px;text-align:start}
.inv .tot{display:flex;justify-content:space-between;background:#1c2333;color:#fff;border-radius:8px;padding:12px;margin-top:12px;font-size:1.15em}.inv footer{text-align:center;margin-top:14px;color:#8a6d22}
@media print{.inv{padding:0;border-radius:0}}</style>`);
if (db && ["#products", "#wholesale"].includes(location.hash)) show();
