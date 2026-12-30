const fs = require("fs");
global.window = {};
require("../js/ayar.js");
const A = window.AYAR;
// WhatsApp'ta çıkan kapak resmi tam adres ister. Depo adından bir kez yazılır.
if (process.env.GITHUB_REPOSITORY) {
  const [sahip, depo] = process.env.GITHUB_REPOSITORY.split("/"), alan = sahip.toLowerCase() + ".github.io";
  const kok = "https://" + alan + "/" + (depo.toLowerCase() === alan ? "" : depo + "/"), y = __dirname + "/../index.html", h = fs.readFileSync(y, "utf8");
  fs.writeFileSync(y, h.replace('property="og:image" content="img/', 'property="og:image" content="' + kok + "img/"));
}
(async () => {
  const c = await fetch(A.supabaseUrl + "/rest/v1/urunler?select=sira,ad,marka,teker,yakit,durum,hiz,menzil,aciklama,ozellikler,fotograflar,satildi,yakinda&yayinda=eq.true&order=sira", { headers: { apikey: A.supabaseAnahtar } });
  if (!c.ok) throw new Error("Veritabanı yanıtı: " + c.status);
  const l = await c.json();
  if (!Array.isArray(l) || !l.length) { console.log("Liste boş, eski yedek korunuyor"); return; }
  fs.writeFileSync(__dirname + "/../js/yedek.js", "// Veritabanına ulaşılamazsa gösterilen son ürün listesi. Haftalık görev bunu kendisi yeniler.\n// Son yedek: " + new Date().toISOString() + "\nwindow.YEDEK_URUNLER = " + JSON.stringify(l, null, 1) + ";\n");
})();
