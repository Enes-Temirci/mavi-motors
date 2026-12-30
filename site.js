(() => {
"use strict";
const $ = (s, k = document) => k.querySelector(s);
const kac = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const guvenliUrl = u => /^(img\/|https:\/\/)/.test(u || "") ? u : "";
const guvenliRenk = r => /^#[0-9a-f]{6}$/i.test(r || "") ? r : "";
const kisa = u => (u.marka + " " + u.ad).toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\+/g, "-arti").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const tamAd = u => (u.marka ? u.marka + " " : "") + u.ad;
const DURUM = { "0km": "0 km", ikinciel: "2. el" }, YAKIT = { elektrik: "Elektrikli", benzin: "Benzinli" };

let urunler = [], teker = 0, sira = 0, suzgec = "hepsi", acik = null, renk = 0;

/* ---------- Veri ---------- */
const temizle = l => (Array.isArray(l) ? l : []).map(u => ({
  ...u, marka: u.marka || "", menzil: u.menzil || "", aciklama: u.aciklama || "",
  ozellikler: Array.isArray(u.ozellikler) ? u.ozellikler : [],
  fotograflar: (Array.isArray(u.fotograflar) ? u.fotograflar : []).filter(f => f && guvenliUrl(f.url))
})).sort((a, b) => a.sira - b.sira);

async function canli() {
  const k = new AbortController(), z = setTimeout(() => k.abort(), 9000);
  try {
    const c = await fetch(AYAR.supabaseUrl + "/rest/v1/urunler?select=sira,ad,marka,teker,yakit,durum,hiz,menzil,aciklama,ozellikler,fotograflar,satildi,yakinda&yayinda=eq.true&order=sira", { headers: { apikey: AYAR.supabaseAnahtar }, signal: k.signal });
    if (!c.ok) throw new Error(c.status);
    return await c.json();
  } finally { clearTimeout(z); }
}
function basla(l) {
  urunler = temizle(l);
  const sayi = n => urunler.filter(u => u.teker === n && !u.satildi && !u.yakinda && u.fotograflar.length).length;
  if (!teker || !sayi(teker)) { teker = [4, 3, 2].find(sayi) || 0; sira = 0; }
  yonler(); sahne(0); suzgecler(); izgara(); menzil(); secenekler(); hashtenAc();
}
let cizildi = false;
const istek = canli();
istek.then(l => { const ayni = cizildi && JSON.stringify(temizle(l)) === JSON.stringify(urunler); cizildi = true; if (!ayni) basla(l); })
     .catch(() => { if (!cizildi) { cizildi = true; basla(window.YEDEK_URUNLER); } });
setTimeout(() => { if (!cizildi) { cizildi = true; basla(window.YEDEK_URUNLER); } }, 900);

/* ---------- WhatsApp ---------- */
const wa = m => "https://wa.me/" + AYAR.whatsapp + "?text=" + encodeURIComponent(m);
const waUrun = (u, r) => {
  if (u.yakinda) return wa(`Merhaba, sitenizde gördüm: ${tamAd(u)}. Ne zaman gelir, haber verir misiniz?`);
  const ek = [r && r.ad, DURUM[u.durum]].filter(Boolean).join(", ");
  const web = /^https?:/.test(location.protocol) ? "\n" + location.href.split("#")[0] + "#" + kisa(u) : "";
  return wa(`Merhaba, sitenizde gördüm: ${tamAd(u)} (${ek}). Fiyatını öğrenebilir miyim?${web}`);
};
$("#cep-wa").href = wa("Merhaba, sitenizden yazıyorum. Bilgi alabilir miyim?");

document.querySelectorAll("[data-hizmet]").forEach(a => a.href = wa(`Merhaba, sitenizden yazıyorum. ${a.dataset.hizmet} için bilgi alabilir miyim?\nAracım: `));

/* ---------- Tabela ---------- */
const OK = {
  2: '<path d="M52 54V34L18 12M34 8 14 9l3 20"/>',
  3: '<path d="M36 58V12M20 26 36 9l16 17"/>',
  4: '<path d="M20 54V34l34-22M38 8l20 1-3 20"/>'
};
const ALT = { 2: "scooter ve elektrikli bisiklet", 3: "kabinli ve kasalı", 4: "kamyonet ve arazi aracı" };
function yonler() {
  $("#yonler").innerHTML = [2, 3, 4].filter(n => urunler.some(u => u.teker === n && !u.satildi && !u.yakinda && u.fotograflar.length)).map(n =>
    `<button class="yon" type="button" data-n="${n}" aria-pressed="${n === teker}"><svg viewBox="0 0 72 60" aria-hidden="true">${OK[n]}</svg><span><b>${n} teker</b><small>${ALT[n]}</small></span></button>`).join("");
}
$("#yonler").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  teker = +b.dataset.n; sira = 0; renk = 0;
  document.querySelectorAll(".yon").forEach(x => x.setAttribute("aria-pressed", x === b));
  sahne(1);
});
// Sahnede önce zemini temizlenmiş görseller, yoksa düz fotoğraflar
const sahneListe = () => {
  const l = urunler.filter(u => u.teker === teker && !u.satildi && !u.yakinda && u.fotograflar.length), k = l.filter(u => u.fotograflar[0].kesim);
  return k.length ? k : l;
};
let yolX = 0;
function sahne(yon) {
  const l = sahneListe(), kutu = $("#arac"), u = l[sira];
  if (!u) { $("#kunye").innerHTML = ""; kutu.innerHTML = ""; return; }
  const f = u.fotograflar[0];
  const alt = [DURUM[u.durum], YAKIT[u.yakit].toLocaleLowerCase("tr"), u.menzil && "menzil " + u.menzil + " km"].filter(Boolean).join(", ");
  $("#kunye").innerHTML = `<h2>${kac(tamAd(u))}<small>${kac(alt)}</small></h2>${u.hiz ? hiz(u) : ""}<button class="dugme ters" type="button" data-ac="${kisa(u)}">İncele ve fiyat sor</button>`;
  kutu.querySelectorAll("img").forEach(i => { i.classList.add("cik"); i.addEventListener("transitionend", () => i.remove(), { once: true }); setTimeout(() => i.remove(), 700); });
  const i = new Image();
  i.alt = tamAd(u); i.src = guvenliUrl(f.url); i.className = (f.kesim ? "" : "duz ") + (yon ? "gir" : "");
  kutu.append(i);
  if (yon) { i.getBoundingClientRect(); requestAnimationFrame(() => i.classList.remove("gir")); yolX = yolX ? 0 : -120; $(".yol span").style.transform = `translateX(${yolX}px)`; }
  let g = $(".gecis", kutu);
  if (l.length > 1 && !g) {
    g = document.createElement("div"); g.className = "gecis";
    g.innerHTML = `<button type="button" data-g="-1" aria-label="Önceki araç"><svg viewBox="0 0 24 24"><path d="M16 3 7 12l9 9"/></svg></button><button type="button" data-g="1" aria-label="Sonraki araç"><svg viewBox="0 0 24 24"><path d="m8 3 9 9-9 9"/></svg></button>`;
    kutu.append(g);
  } else if (l.length < 2 && g) g.remove();
}
$("#arac").addEventListener("click", e => {
  const b = e.target.closest("[data-g]"); if (!b) return;
  const n = sahneListe().length; sira = (sira + +b.dataset.g + n) % n; sahne(1);
});
const hiz = u => `<span class="hiz" role="img" aria-label="Azami hız ${+u.hiz} km/s" title="Azami hız ${+u.hiz} km/s">${+u.hiz}</span>`;

/* ---------- Izgara ---------- */
const SUZ = { hepsi: ["Hepsi", () => true], t2: ["2 teker", u => u.teker === 2], t3: ["3 teker", u => u.teker === 3], t4: ["4 teker", u => u.teker === 4], elektrik: ["Elektrikli", u => u.yakit === "elektrik"], benzin: ["Benzinli", u => u.yakit === "benzin"], yeni: ["0 km", u => u.durum === "0km"], eski: ["2. el", u => u.durum === "ikinciel"] };
function suzgecler() {
  if (!urunler.some(SUZ[suzgec][1])) suzgec = "hepsi";
  $("#suzgec").innerHTML = Object.entries(SUZ).filter(([, [, f]]) => urunler.some(f)).map(([k, [a]]) => `<button type="button" data-s="${k}" aria-pressed="${k === suzgec}">${a}</button>`).join("");
}
$("#suzgec").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; suzgec = b.dataset.s; suzgecler(); izgara(); $(`[data-s=${suzgec}]`).focus(); });
function izgara() {
  const l = urunler.filter(SUZ[suzgec][1]);
  // 12 sütun: baştaki ikili geniş, kalanlar üçlü; satır artığı da geniş karta döner
  const genis = l.length === 1 ? 0 : l.length % 3 === 1 ? 4 : l.length % 3 === 2 ? 2 : 0;
  $("#izgara").innerHTML = l.map((u, i) => {
    const f = u.fotograflar[0], r = u.fotograflar.filter(x => guvenliRenk(x.renk));
    const ikili = genis === 4 ? (i < 2 || i >= l.length - 2) : i < genis;
    const bilgi = [u.yakinda ? "yakında gelecek" : DURUM[u.durum], YAKIT[u.yakit].toLocaleLowerCase("tr"), u.menzil ? "menzil " + u.menzil + " km" : ""].filter(Boolean).join(", ");
    return `<button type="button" class="kart${ikili ? " genis" : ""}" data-ac="${kisa(u)}">
      <span class="kart-foto${f && f.kesim ? " kesim" : ""}${u.yakinda ? " yakinda" : ""}">${!f ? `<b class="tabela-ad">${kac(u.ad)}</b>` : ""}${f ? `<img src="${kac(guvenliUrl(f.url))}" alt="" loading="lazy" decoding="async">` : ""}
      ${u.satildi ? '<span class="levha satildi">Satıldı</span>' : u.yakinda ? '<span class="levha satildi">Yakında</span>' : u.durum === "ikinciel" ? '<span class="levha">2. el</span>' : ""}${u.hiz ? hiz(u) : ""}</span>
      <span class="kart-ad"><span>${kac(tamAd(u))}</span>${r.length > 1 ? `<span class="renkler" aria-label="${r.length} renk">${r.map(x => `<i style="background:${x.renk}"></i>`).join("")}</span>` : ""}</span>
      <span class="kart-bilgi">${kac(bilgi)}</span></button>`;
  }).join("") || '<p class="bos">Şu an listede araç yok. Dükkandakileri öğrenmek için 0553 305 70 79 numarasını ara.</p>';
}

/* ---------- Detay ---------- */
const d = $("#detay");
document.addEventListener("click", e => { const b = e.target.closest("[data-ac]"); if (b) ac(b.dataset.ac); });
function ac(k) {
  const u = urunler.find(x => kisa(x) === k); if (!u) return;
  acik = u; renk = 0; detay();
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  if (location.hash !== "#" + k) history.replaceState(null, "", "#" + k);
}
function detay() {
  const u = acik, f = u.fotograflar[renk], satir = [u.menzil && { ad: "Menzil", deger: u.menzil + " km" }, u.hiz && { ad: "Azami hız", deger: u.hiz + " km/s" }, ...u.ozellikler].filter(Boolean);
  d.innerHTML = `<button class="kapat" type="button" aria-label="Kapat"><svg viewBox="0 0 24 24"><path d="M4 4l16 16M20 4 4 20"/></svg></button><div class="d-ic">
    <div class="d-foto${f && f.kesim ? " kesim" : ""}${u.yakinda ? " yakinda" : ""}">${!f ? `<b class="tabela-ad">${kac(u.ad)}</b>` : ""}${f ? `<img src="${kac(f.url)}" alt="${kac(tamAd(u) + (f.ad ? ", " + f.ad : ""))}">` : ""}</div>
    <div class="d-yazi"><h2 id="d-ad">${kac(tamAd(u))}</h2><p>${kac(u.aciklama)}</p>
    ${u.fotograflar.length > 1 ? `<div class="d-renk" role="group" aria-label="Renk ve fotoğraf">${u.fotograflar.map((x, i) => `<button type="button" data-r="${i}" aria-pressed="${i === renk}">${guvenliRenk(x.renk) ? `<i style="background:${x.renk}"></i>` : ""}${kac(x.ad || "Foto " + (i + 1))}</button>`).join("")}</div>` : ""}
    <table class="d-tablo"><tbody><tr><th scope="row">Durum</th><td>${u.satildi ? "Satıldı" : u.yakinda ? "Yakında gelecek" : DURUM[u.durum]}</td></tr><tr><th scope="row">Tip</th><td>${u.teker} teker, ${YAKIT[u.yakit].toLocaleLowerCase("tr")}</td></tr>${satir.map(s => `<tr><th scope="row">${kac(s.ad)}</th><td>${kac(s.deger)}</td></tr>`).join("")}</tbody></table>
    <a class="dugme" href="${kac(waUrun(u, f))}" target="_blank" rel="noopener">${u.yakinda ? "Gelince haber ver" : "WhatsApp'tan fiyat sor"}</a></div></div>`;
}
d.addEventListener("click", e => {
  if (e.target === d || e.target.closest(".kapat")) return d.close();
  const r = e.target.closest("[data-r]"); if (r) { renk = +r.dataset.r; const y = d.scrollTop; detay(); d.scrollTop = y; $(`[data-r="${renk}"]`, d).focus(); }
});
d.addEventListener("close", () => { if (acik && location.hash === "#" + kisa(acik)) history.replaceState(null, "", location.pathname + location.search); acik = null; });
const hashtenAc = () => { const k = decodeURIComponent(location.hash.slice(1)); if (k && !d.open) ac(k); };
addEventListener("hashchange", hashtenAc);

/* ---------- Menzil ---------- */
const enAz = u => parseInt(u.menzil, 10) || 0;
function menzil() {
  const l = urunler.filter(u => u.yakit === "elektrik" && !u.satildi && !u.yakinda && enAz(u) && u.fotograflar.length).sort((a, b) => enAz(b) - enAz(a));
  $("#menzil").hidden = l.length < 2;
  const ust = Math.max(120, ...l.map(enAz));
  $("#seritler").innerHTML = l.map(u => { const f = u.fotograflar[0]; return `<button type="button" class="serit" data-ac="${kisa(u)}" data-m="${enAz(u)}" style="--w:${enAz(u) / ust * 100}%"><span><b>${kac(tamAd(u))}</b><small>${enAz(u)} km</small></span><span class="serit-yol"><u></u><img src="${kac(f.url)}" class="${f.kesim ? "" : "duz"}" alt="" loading="lazy"></span></button>`; }).join("");
  $("#seritler").dataset.ust = ust; km();
}
function km() {
  const v = +$("#km").value, l = [...document.querySelectorAll(".serit")], yeten = l.filter(s => +s.dataset.m >= v).length;
  $("#km-yazi").textContent = v + " km";
  $("#seritler").style.setProperty("--k", v / $("#seritler").dataset.ust * 100 + "%");
  l.forEach(s => s.classList.toggle("yetmez", +s.dataset.m < v));
  $("#menzil-ozet").textContent = yeten === l.length ? "Hepsi tek şarjla bu yolu yapar." : yeten ? `${yeten} araç tek şarjla bu yolu yapar.` : "Bu yol için arada şarj gerekir. Menzil uzatmayı sor ya da benzinli modellere bak.";
}
$("#km").addEventListener("input", km);

/* ---------- Mesaj ---------- */
function secenekler() {
  const s = $("#m-arac"), v = s.value;
  s.innerHTML = ["Genel bilgi", "Tamir ve servis", "Lityum pil", "Menzil uzatma", "Hibrit motor", ...urunler.filter(u => !u.satildi).map(tamAd)].map(a => `<option>${kac(a)}</option>`).join("");
  if (v) s.value = v; if (!s.value) s.selectedIndex = 0;
}
$("#mesaj").addEventListener("submit", e => {
  e.preventDefault();
  const v = new FormData(e.target), n = (v.get("not") || "").trim();
  const a = document.createElement("a");
  a.href = wa(`Merhaba, ben ${v.get("ad").trim()}.\nKonu: ${v.get("arac")}${n ? "\n" + n : ""}`); a.target = "_blank"; a.rel = "noopener"; document.body.append(a); a.click(); a.remove();
});
})();
