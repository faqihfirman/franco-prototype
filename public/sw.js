// Service worker minimal agar aplikasi driver dapat dipasang (PWA). Tanpa cache data: semua data dari server.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
