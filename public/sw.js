// Service worker for installability. It caches nothing, so sign-in and attendance data always come from the server.
// Page loads go to the network; if the phone is offline it answers with a small notice instead of a browser error.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () => new Response("<meta charset=utf-8><meta name=viewport content='width=device-width'><body style='font-family:sans-serif;text-align:center;padding:48px'>ไม่มีสัญญาณอินเทอร์เน็ต กรุณาลองใหม่อีกครั้ง</body>",
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }),
    ),
  );
});
