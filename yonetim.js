(() => {
"use strict";
const $ = s => document.querySelector(s);
const db = supabase.createClient(AYAR.supabaseUrl, AYAR.supabaseAnahtar);
const KOVA = "urunler", kok = AYAR.supabaseUrl + "/storage/v1/object/public/" + KOVA + "/";
let urunler = [], su = null, fotolar = [], silinecek = [];

const el = (ad, oz = {}, ...ic) => { const e = document.createElement(ad); for (const [k, v] of Object.entries(oz)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...ic); return e; };
const goster = id => ["giris", "liste-bolum", "duzenle"].forEach(x => $("#" + x).hidden = x !== id);
const uyar = (id, m = "", tamam) => { const e = $(id); e.textContent = m; e.classList.toggle("tamam", !!tamam); };
const hata = h => /JWT|session|expired/i.test(h.message) ? "Oturumun kapanmış. Çıkış yapıp yeniden gir." : /security policy|permission/i.test(h.message) ? "Bu hesabın düzenleme yetkisi yok." : /fetch|network/i.test(h.message) ? "Bağlantı kurulamadı. İnternetini kontrol edip yeniden dene." : "İşlem yapılamadı: " + h.message;
const tam = u => (u.marka ? u.marka + " " : "") + u.ad;

/* Giriş */
$("#giris").addEventListener("submit", async e => {
  e.preventDefault(); uyar("#g-uyari", "Giriş yapılıyor", true);
  const { error } = await db.auth.signInWithPassword({ email: $("#g-eposta").value.trim(), password: $("#g-sifre").value });
  $("#g-sifre").value = "";
  if (error) return uyar("#g-uyari", /invalid/i.test(error.message) ? "E-posta ya da şifre yanlış." : hata(error));
  uyar("#g-uyari"); ac();
});
$("#cikis").onclick = async () => { await db.auth.signOut({ scope: "local" }); ac(); };
async function ac() {
  const { data } = await db.auth.getSession();
  $("#cikis").hidden = !data.session;
  if (!data.session) return goster("giris");
  goster("liste-bolum"); yukle(); kota();
}
// Ücretsiz sınırın yarısı geçilince uyarır. Sınırlar: veritabanı 500 MB, fotoğraf 1 GB.
async function kota() {
  const { data, error } = await db.rpc("kota"), k = $("#kota");
  k.hidden = !!error || !data; if (k.hidden) return;
  const v = +data.veritabani, f = +data.fotograf, en = Math.max(v, f), yuz = n => "%" + String(n).replace(".", ",");
  k.className = en >= 80 ? "dolu" : en >= 50 ? "yari" : "";
  k.replaceChildren(
    ...(en >= 50 ? [el("b", { textContent: en >= 80 ? "Ücretsiz alan dolmak üzere" : "Ücretsiz alanın yarısı geçildi" }),
      el("p", { textContent: (f >= v ? "Satılan araçları ve fazla fotoğrafları sil." : "Eski araç kayıtlarını sil.") + " Para kesilmez, ama alan dolarsa site güncellenemez." })] : []),
    el("small", { textContent: `Ücretsiz alan kullanımı: fotoğraflar ${yuz(f)}, veritabanı ${yuz(v)}` }));
}

/* Liste */
async function yukle(m) {
  const { data, error } = await db.from("urunler").select("*").order("sira").order("olusturma", { ascending: false });
  if (error) return uyar("#l-uyari", hata(error));
  urunler = data; uyar("#l-uyari", m || "", true); ciz(); if (m) kota();
}
function ciz() {
  $("#liste").replaceChildren(...urunler.map((u, i) => {
    const f = u.fotograflar[0];
    const ac = (ad, alan, deger) => el("button", { type: "button", textContent: ad, "aria-pressed": String(!!deger), onclick: () => degis(u, { [alan]: !u[alan] }) });
    return el("li", { className: u.yayinda ? "" : "gizli" },
      f ? el("img", { className: "k-foto" + (f.kesim ? " kesim" : ""), src: f.url, alt: "" }) : el("span", { className: "k-foto" }),
      el("div", {}, el("h2", { textContent: tam(u) }), el("p", { textContent: u.teker + " teker, " + (u.durum === "0km" ? "0 km" : "2. el") + (u.yakinda ? ", yakında gelecek" : "") + (u.yayinda ? "" : ", sitede görünmüyor") })),
      el("div", { className: "islem" }, ac("Yayında", "yayinda", u.yayinda), ac("Yakında", "yakinda", u.yakinda), ac("Satıldı", "satildi", u.satildi),
        el("button", { type: "button", textContent: "Yukarı", disabled: !i, onclick: () => tasi(i, -1) }),
        el("button", { type: "button", textContent: "Aşağı", disabled: i === urunler.length - 1, onclick: () => tasi(i, 1) }),
        el("button", { type: "button", textContent: "Düzenle", onclick: () => form(u) }),
        el("button", { type: "button", className: "sil", textContent: "Sil", onclick: () => sil(u) })));
  }));
  if (!urunler.length) $("#liste").append(el("li", {}, el("p", { textContent: "Henüz araç yok. Araç ekle düğmesiyle başla." })));
}
async function degis(u, d) {
  const { data, error } = await db.from("urunler").update(d).eq("id", u.id).select();
  if (error || !data.length) return uyar("#l-uyari", error ? hata(error) : "Bu hesabın düzenleme yetkisi yok.");
  yukle(tam(u) + " güncellendi.");
}
async function tasi(i, y) {
  const l = [...urunler]; l.splice(i + y, 0, l.splice(i, 1)[0]);
  document.querySelectorAll(".islem button").forEach(b => b.disabled = true);
  const s = await Promise.all(l.map((u, n) => u.sira === (n + 1) * 10 ? {} : db.from("urunler").update({ sira: (n + 1) * 10 }).eq("id", u.id)));
  const h = s.find(x => x.error); await yukle(); if (h) uyar("#l-uyari", hata(h.error));
}
const onayla = m => new Promise(r => { const d = $("#onay"); $("#onay-yazi").textContent = m; let c = false; d.onclick = e => { if (e.target.value) { c = e.target.value === "evet"; d.close(); } }; d.onclose = () => r(c); d.showModal(); });
const yollar = l => l.map(f => f.url).filter(u => u.startsWith(kok)).map(u => u.slice(kok.length));
async function sil(u) {
  if (!await onayla(tam(u) + " kalıcı olarak silinsin mi? Geri alınamaz. Sadece gizlemek için Yayında düğmesini kapat.")) return;
  const { data, error } = await db.from("urunler").delete().eq("id", u.id).select();
  if (error || !data.length) return uyar("#l-uyari", error ? hata(error) : "Bu hesabın silme yetkisi yok.");
  const y = yollar(u.fotograflar); if (y.length) await db.storage.from(KOVA).remove(y);
  yukle(tam(u) + " silindi.");
}

/* Form */
$("#yeni").onclick = () => form(null);
$("#vazgec").onclick = () => { temizleYerel(); goster("liste-bolum"); };
const temizleYerel = () => fotolar.forEach(f => f.dosya && URL.revokeObjectURL(f.url));
function form(u) {
  su = u; silinecek = []; fotolar = u ? u.fotograflar.map(f => ({ ...f })) : [];
  $("#f-baslik").textContent = u ? "Aracı düzenle" : "Araç ekle";
  for (const a of ["marka", "ad", "teker", "yakit", "durum", "hiz", "menzil", "aciklama"]) $("#f-" + a).value = u ? u[a] ?? "" : { teker: 2, yakit: "elektrik", durum: "0km" }[a] ?? "";
  $("#ozellikler").replaceChildren(...(u ? u.ozellikler : []).map(ozSatir));
  uyar("#f-uyari"); fotoCiz(); goster("duzenle"); scrollTo(0, 0);
}
function ozSatir(o = {}) {
  const s = el("div", { className: "oz" }, el("input", { value: o.ad || "", placeholder: "Motor", ariaLabel: "Özellik adı", maxLength: 40 }), el("input", { value: o.deger || "", placeholder: "2000 W", ariaLabel: "Değeri", maxLength: 60 }), el("button", { type: "button", className: "metin", textContent: "Sil" }));
  s.lastChild.onclick = () => s.remove(); return s;
}
$("#oz-ekle").onclick = () => { const s = ozSatir(); $("#ozellikler").append(s); s.firstChild.focus(); };
function fotoCiz() {
  $("#fotolar").replaceChildren(...fotolar.map((f, i) => {
    const ad = el("input", { value: f.ad || "", placeholder: "Renk adı (istersen)", ariaLabel: "Renk adı", maxLength: 30, oninput: e => f.ad = e.target.value });
    const r = el("input", { type: "color", value: f.renk || "#cccccc", ariaLabel: "Renk", oninput: e => f.renk = e.target.value });
    return el("div", { className: "foto" }, el("img", { className: "k-foto" + (f.kesim ? " kesim" : ""), src: f.url, alt: "" }),
      el("div", {}, el("div", { className: "ikisi" }, ad, r), i ? el("button", { type: "button", className: "metin", textContent: "Öne al", onclick: () => { fotolar.unshift(...fotolar.splice(i, 1)); fotoCiz(); } }) : el("small", { textContent: "Vitrin fotoğrafı" })),
      el("button", { type: "button", className: "metin", textContent: "Kaldır", onclick: () => { const x = fotolar.splice(i, 1)[0]; if (x.dosya) URL.revokeObjectURL(x.url); else silinecek.push(x); fotoCiz(); } }));
  }));
}
// Telefon fotoğrafı 1400 piksele küçülür: site hızlı kalır, ücretsiz depo dolmaz.
async function kucult(d) {
  const b = await createImageBitmap(d, { imageOrientation: "from-image" }), o = Math.min(1, 1400 / Math.max(b.width, b.height));
  const c = el("canvas", { width: Math.round(b.width * o), height: Math.round(b.height * o) }), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(b, 0, 0, c.width, c.height);
  const kesim = [[1, 1], [c.width - 2, 1]].every(([p, q]) => x.getImageData(p, q, 1, 1).data[3] < 20);
  const blob = (t, k) => new Promise(r => c.toBlob(r, t, k));
  let s = await blob("image/webp", .84);
  if (!s || s.type !== "image/webp") s = kesim ? await blob("image/png") : await blob("image/jpeg", .84);
  return { dosya: s, url: URL.createObjectURL(s), ad: "", renk: "", kesim };
}
$("#f-foto").onchange = async e => {
  uyar("#f-uyari");
  for (const d of e.target.files) { try { fotolar.push(await kucult(d)); } catch { uyar("#f-uyari", d.name + " açılamadı. JPG ya da PNG olarak dene."); } }
  e.target.value = ""; fotoCiz();
};
$("#duzenle").addEventListener("submit", async e => {
  e.preventDefault();
  const v = a => $("#f-" + a).value.trim();
  const oz = [...document.querySelectorAll(".oz")].map(s => ({ ad: s.children[0].value.trim(), deger: s.children[1].value.trim() })).filter(o => o.ad && o.deger);
  if (/\d\s*(₺|tl\b|lira)/i.test([v("ad"), v("aciklama"), ...oz.map(o => o.ad + " " + o.deger)].join(" "))) return uyar("#f-uyari", "Yazılarda fiyat var. Sitede fiyat gösterilmiyor, fiyatı çıkarıp kaydet.");
  if (!fotolar.length && !(su && su.yakinda)) return uyar("#f-uyari", "En az bir fotoğraf ekle.");
  $("#kaydet").disabled = true; uyar("#f-uyari", "Kaydediliyor", true);
  const yeniler = [];
  try {
    const f = [];
    for (const x of fotolar) {
      let url = x.url;
      if (x.dosya) {
        const yol = crypto.randomUUID() + "." + x.dosya.type.split("/")[1].replace("jpeg", "jpg");
        const { error } = await db.storage.from(KOVA).upload(yol, x.dosya, { contentType: x.dosya.type, cacheControl: "31536000" });
        if (error) throw error;
        yeniler.push(yol); url = kok + yol;
      }
      f.push({ url, ad: (x.ad || "").trim(), renk: x.renk || "", kesim: !!x.kesim });
    }
    const satir = { marka: v("marka"), ad: v("ad"), teker: +v("teker"), yakit: v("yakit"), durum: v("durum"), hiz: v("hiz") ? +v("hiz") : null, menzil: v("menzil").replace(/\s*km$/i, ""), aciklama: v("aciklama"), ozellikler: oz, fotograflar: f };
    const { data, error } = su ? await db.from("urunler").update(satir).eq("id", su.id).select() : await db.from("urunler").insert({ ...satir, sira: Math.min(10, ...urunler.map(u => u.sira)) - 10 }).select();
    if (error) throw error;
    if (!data.length) throw new Error("permission");
    const y = yollar(silinecek); if (y.length) await db.storage.from(KOVA).remove(y);
    temizleYerel(); goster("liste-bolum"); yukle(tam(satir) + " kaydedildi.");
  } catch (h) {
    if (yeniler.length) await db.storage.from(KOVA).remove(yeniler).catch(() => {});
    uyar("#f-uyari", hata(h));
  } finally { $("#kaydet").disabled = false; }
});
ac();
})();
