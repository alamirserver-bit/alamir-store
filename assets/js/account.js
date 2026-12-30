const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const toast = (m) => { $("toast").textContent = m; $("toast").classList.add("show"); setTimeout(() => $("toast").classList.remove("show"), 3500); };
const input = (n, l, t, x = "required") => `<label>${l}<input name="${n}" type="${t}" ${x}></label>`;
const STATUS = { new: "جديد", confirmed: "مؤكد", done: "مُسلَّم", cancelled: "ملغى" };
let db, recovering = false;
async function show() {
  const { data: { session } } = await db.auth.getSession();
  if (recovering) return void ($("view").innerHTML = `<form class="panel" data-f="newpass">${input("password", "كلمة المرور الجديدة", "password", "required minlength=8")}<button class="buy">حفظ</button></form>`);
  if (!session) return void ($("view").innerHTML = `<form class="panel" data-f="login"><h2>تسجيل الدخول</h2>${input("email", "البريد", "email")}${input("password", "كلمة المرور", "password")}<div class="actions"><button class="buy">دخول</button><button type="button" class="ghost" id="forgot">نسيت كلمة المرور</button></div></form><br>
    <form class="panel" data-f="signup"><h2>حساب جديد</h2>${input("name", "الاسم", "text")}${input("phone", "الهاتف", "tel")}${input("email", "البريد", "email")}${input("password", "كلمة المرور (8 أحرف على الأقل)", "password", "required minlength=8")}<button class="buy">إنشاء الحساب</button></form>`);
  const [{ data: me }, { data: orders }] = await Promise.all([db.from("profiles").select("*").eq("id", session.user.id).single(),
    db.from("orders").select("*").eq("user_id", session.user.id).order("id", { ascending: false })]);
  $("view").innerHTML = `<div class="panel"><h2>أهلاً ${esc(me?.name || me?.email)}</h2><div class="actions">${me && me.role !== "customer" ? '<a class="buy" href="admin.html">لوحة التحكم</a>' : ""}<button class="ghost" id="out">خروج</button></div>
    <h2>طلباتي</h2><ul class="plist">${(orders || []).map((o) => `<li><div class="pt"><b>#${o.id} · ${o.total} · ${STATUS[o.status]}</b><small>${o.items.map((i) => `${esc(i.title)} ×${+i.qty}`).join("، ")}</small></div></li>`).join("") || "<li>لا توجد طلبات بعد.</li>"}</ul></div>`;
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)), f = e.target.dataset.f;
  const { data, error } = f === "login" ? await db.auth.signInWithPassword(v)
    : f === "newpass" ? await db.auth.updateUser(v)
    : await db.auth.signUp({ email: v.email, password: v.password, options: { data: { name: v.name, phone: v.phone }, emailRedirectTo: location.href.split("#")[0] } });
  if (error) return toast("خطأ: " + error.message);
  if (f === "newpass") recovering = false;
  if (f === "signup" && !data.session) return toast("تحقق من بريدك لتأكيد الحساب");
  show();
});
document.addEventListener("click", async (e) => {
  if (e.target.id === "out") { await db.auth.signOut(); show(); }
  if (e.target.id === "forgot") {
    const email = document.querySelector('[data-f="login"] [name="email"]').value;
    if (!email) return toast("اكتب بريدك أولاً");
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: location.href.split("#")[0] });
    toast(error ? "خطأ: " + error.message : "أرسلنا رابط الاستعادة إلى بريدك");
  }
});
if (!CONFIG.url) $("view").innerHTML = '<p class="empty">الحسابات تحتاج ربط قاعدة البيانات. راجع SETUP.md.</p>';
else { db = supabase.createClient(CONFIG.url, CONFIG.key); db.auth.onAuthStateChange((ev) => { if (ev === "PASSWORD_RECOVERY") { recovering = true; setTimeout(show); } }); show(); }
