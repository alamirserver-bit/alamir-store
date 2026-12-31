// العملاء، الأرباح، وترتيب الأقسام
pages.customers = async () => {
  const l = await run(db.from("customers").select("*").order("id", { ascending: false }).limit(1000));
  return `<div class="panel"><h2>العملاء</h2><input type="hidden" id="cid">${[["cn", "الاسم"], ["cp", "رقم الهاتف"], ["ce", "البريد"], ["ca", "العنوان"], ["co", "ملاحظات"]].map(([i, t]) => `<label>${t}<input id="${i}"></label>`).join("")}<button class="buy" data-savec>حفظ العميل</button></div><br>
    <div class="panel"><input id="cs" type="search" placeholder="ابحث بالاسم أو الرقم…"><ul class="plist" id="clist">${l.map((c) => `<li><div class="pt"><b>${esc(c.name)}</b><small><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a> ${esc(c.address)} ${esc(c.notes)}</small></div>${can("customers") ? `<button class="ghost sm" data-editc='${esc(JSON.stringify(c))}'>تعديل</button><button class="ghost sm del" data-delc="${c.id}">حذف</button>` : ""}</li>`).join("")}</ul></div>`;
};
pages.profit = async () => {
  const l = await run(db.from("sale_profit").select("*").order("order_id", { ascending: false }).limit(300));
  const total = l.reduce((s, x) => s + +x.profit, 0);
  return `<div class="panel"><h2>الربح والخسارة (آخر 300 فاتورة): ${total.toLocaleString("en")}</h2><p class="note">المواد التي بلا تكلفة لا تدخل في المجموع.</p><ul class="plist">${l.map((x) => `<li><div class="pt"><b>فاتورة #${x.order_id} · ${+x.profit >= 0 ? "ربح" : "خسارة"} ${Math.abs(x.profit).toLocaleString("en")}</b><small>${x.items.map((i) => `${esc(i.title)} ×${i.qty}: ${i.cost === null ? "بلا تكلفة" : ((i.price - i.cost) * i.qty).toLocaleString("en")}`).join("<br>")}</small></div></li>`).join("")}</ul></div>`;
};
const catPage = pages.categories;
pages.categories = async () => {
  const html = await catPage();
  setTimeout(() => cats.forEach((c) => $("cat-" + c.id)?.insertAdjacentHTML("afterend", `<input type="number" id="sort-${c.id}" value="${c.sort}" title="الترتيب" style="width:80px">`)));
  return html;
};
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if ("savec" in d) {
    const v = { name: $("cn").value.trim(), phone: $("cp").value.trim(), email: $("ce").value.trim(), address: $("ca").value, notes: $("co").value };
    if (!v.name || !v.phone) return toast("الاسم والرقم مطلوبان");
    await run($("cid").value ? db.from("customers").update(v).eq("id", $("cid").value) : db.from("customers").insert(v)); toast("تم الحفظ"); show();
  } else if (d.editc) {
    const c = JSON.parse(d.editc);
    Object.entries({ cid: c.id, cn: c.name, cp: c.phone, ce: c.email, ca: c.address, co: c.notes }).forEach(([i, v]) => ($(i).value = v)); scrollTo(0, 0);
  } else if (d.delc && confirm("حذف العميل؟")) { await run(db.from("customers").delete().eq("id", d.delc)); show(); }
  else if (d.savecat) { await run(db.from("categories").update({ sort: +$("sort-" + d.savecat).value }).eq("id", d.savecat)); }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "cs") document.querySelectorAll("#clist li").forEach((li) => (li.hidden = !li.textContent.includes(e.target.value)));
});
if (db && ["#customers", "#profit", "#categories"].includes(location.hash)) show();

// الحسم أو الزيادة على كامل الفاتورة، والتكلفة بالليرة داخل صفحة المادة
function adjust(sign) {
  const pct = +$("pct").value;
  if (!(pct > 0) || (sign < 0 && pct >= 100)) return toast("اكتب نسبة صحيحة");
  Object.keys(bill).forEach((id) => {
    const base = tier === "wholesale" ? wsPrices[id] : stockList.find((p) => p.id === id).price;
    over[id] = Math.round(base * (1 + (sign * pct) / 100));
  });
  drawBill();
}
const posPage = pages.pos;
pages.pos = async () => (await posPage()).replace('<h2 id="total"></h2>',
  '<h2 id="total"></h2><label>نسبة الحسم أو الزيادة %<input id="pct" type="number" min="0" step="any"></label><div class="actions"><button class="ghost" data-adj="-1">حسم</button><button class="ghost" data-adj="1">زيادة</button></div>');
let costs = {};
const prodPage2 = pages.products;
pages.products = async () => {
  costs = Object.fromEntries((await run(db.from("product_costs").select("*"))).map((x) => [x.product_id, x.cost]));
  return prodPage2();
};
const edit2 = edit;
edit = (id) => {
  edit2(id);
  $("view").querySelector('[name="price"]')?.closest("label").insertAdjacentHTML("afterend", field("cost", "التكلفة (ل.س)", costs[id] ?? "", "number", "min=0 step=any"));
};
document.addEventListener("click", (e) => { const s = e.target.closest("button")?.dataset.adj; if (s) adjust(+s); });
