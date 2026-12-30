// Ücretsiz sınırın yarısı geçilince görevi bilerek başarısız yapar, GitHub da depo sahibine e-posta atar.
global.window = {};
require("../js/ayar.js");
const A = window.AYAR, SINIR = 50;
(async () => {
  const c = await fetch(A.supabaseUrl + "/rest/v1/rpc/kota", { headers: { apikey: A.supabaseAnahtar } });
  if (!c.ok) throw new Error("Veritabanı yanıtı: " + c.status);
  const k = await c.json();
  console.log(`Fotoğraflar %${k.fotograf}, veritabanı %${k.veritabani}`);
  if (Math.max(k.fotograf, k.veritabani) >= SINIR) { console.log("::error title=Supabase alanı::Ücretsiz sınırın yarısı geçildi. Panelden satılan araçları ve fazla fotoğrafları sil."); process.exit(1); }
})();
