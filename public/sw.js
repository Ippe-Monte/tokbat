// Minimal service worker so the browser can offer "install app".
// It does not cache anything, so sign-in and attendance data always come from the server.
self.addEventListener("install", (event) => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
