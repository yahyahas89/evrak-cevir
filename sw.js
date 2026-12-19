// Evrak Çevir — uygulama gibi kurulabilmesi ve WhatsApp'tan "Paylaş" ile
// doğrudan evrak alabilmesi için küçük servis çalışanı.
const SAYFA = "ec-sayfa-v1";
const PAYLASIM = "ec-paylasim";

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(SAYFA).then((c) => c.addAll(["./", "manifest.webmanifest", "icon-192.png"])).catch(() => {}));
});

self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  const kok = new URL(self.registration.scope);

  // Android: WhatsApp'ta "Paylaş → Evrak Çevir" ile gelen dosyalar
  if (e.request.method === "POST" && u.pathname === kok.pathname + "paylas") {
    e.respondWith(
      (async () => {
        const fd = await e.request.formData();
        const dosyalar = fd.getAll("dosya").filter((f) => f && typeof f !== "string");
        const c = await caches.open(PAYLASIM);
        for (const k of await c.keys()) await c.delete(k);
        let i = 0;
        for (const f of dosyalar) {
          await c.put(
            `/paylasim/${i++}`,
            new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream", "X-Ad": encodeURIComponent(f.name || "evrak") } })
          );
        }
        return Response.redirect(new URL(`?paylasim=${i}`, kok).href, 303);
      })()
    );
    return;
  }

  // Ana sayfa: önce internetten, yoksa kayıtlı kopyadan
  if (e.request.method === "GET" && u.origin === location.origin && (u.pathname === kok.pathname || u.pathname === kok.pathname + "index.html")) {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          const kopya = r.clone();
          caches.open(SAYFA).then((c) => c.put(kok.href, kopya)).catch(() => {});
          return r;
        })
        .catch(() => caches.match(kok.href))
    );
  }
});
