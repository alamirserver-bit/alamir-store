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
    <ul class="plist">${cats.map((c) => `<li><div class="pt"><input value="${esc(c.name)}" id="cat-${c.id}"></div><button class="ghost sm" data-savecat="${c.id}">حفظ</button>${c.builtin ? "" : `<button class="ghost sm del" data-delcat="${c.id}">حذف</button>`}</li>`).join("")}</ul>
    <label>قسم جديد<input id="newcat" maxlength="40"></label><button class="buy" data-addcat>إضافة</button></div>`;
};

const posList = (q = "") => stockList.filter((p) => p.title.toLowerCase().includes(q.toLowerCase())).map((p) =>
  `<li><div class="pt"><b>${esc(p.title)}</b><small>${esc(p.platform)} · ${p.price}${p.stock === null ? "" : " · المتوفر " + p.stock}</small></div><button class="ghost sm" data-add="${esc(p.id)}"${p.stock === 0 ? " disabled" : ""}>أضف</button></li>`).join("");
function drawBill() {
  let total = 0;
  $("bill").innerHTML = Object.entries(bill).map(([id, n]) => {
    const p = stockList.find((x) => x.id === id); total += p.price * n;
    return `<li><div class="pt"><b>${esc(p.title)}</b><small>${n} × ${p.price}</small></div><button class="ghost sm" data-minus="${esc(id)}">−</button></li>`;
  }).join("") || "<li>الفاتورة فارغة</li>";
  $("total").textContent = "المجموع: " + total;
}
pages.pos = async () => {
  stockList = await run(db.from("products").select("id,title,platform,price,stock").eq("active", true).order("title"));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const mine = await run(db.from("orders").select("total").eq("cashier_id", me.id).eq("status", "done").gte("created_at", today.toISOString()));
  bill = {};
  setTimeout(drawBill);
  return `<div class="panel"><h2>الفاتورة</h2><ul class="plist" id="bill"></ul><h2 id="total"></h2><label>اسم الزبون (اختياري)<input id="cust"></label>
    <div class="actions"><button class="buy" data-sell>إتمام البيع</button></div><small>مبيعاتك اليوم: ${mine.reduce((s, o) => s + +o.total, 0)}</small><div id="receipt"></div></div><br>
    <div class="panel"><input id="posq" type="search" placeholder="ابحث عن منتج…"><ul class="plist" id="poslist">${posList()}</ul></div>`;
};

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
      const sale = await run(db.rpc("pos_sale", { cart: bill, customer: $("cust").value }));
      const customer = $("cust").value;
      $("view").innerHTML = await pages.pos();
      $("receipt").innerHTML = `<hr><h2>الأمير تك</h2><p>فاتورة #${sale.id} · ${new Date().toLocaleString("ar")}<br>${esc(customer)}</p>${sale.items.map((i) => `<p>${esc(i.title)}: ${+i.qty} × ${i.price}</p>`).join("")}<h2>المجموع: ${sale.total}</h2><button class="ghost" data-print>طباعة</button>`;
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
document.head.insertAdjacentHTML("beforeend", "<style>@media print{body *{visibility:hidden}#receipt,#receipt *{visibility:visible;color:#000}#receipt{position:fixed;top:0;right:0;width:100%}#receipt button{display:none}}</style>");
if (db && ["#pos", "#categories"].includes(location.hash)) show();
