// Service worker de Citto (todos los giros): solo recibe notificaciones (no guarda caché).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let n = {};
  try { n = e.data ? e.data.json() : {}; } catch { n = { titulo: "Nueva notificación", cuerpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(
    self.registration.showNotification(n.titulo || n.app || "Citas", {
      body: n.cuerpo || "",
      icon: n.icono || "/icon-192.png",
      badge: n.icono || "/icon-192.png",
      tag: n.etiqueta || undefined,
      data: { url: n.url || "/panel" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/panel", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
      for (const c of lista) {
        if (c.url.startsWith(self.location.origin) && "focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
