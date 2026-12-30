// Loaded only by the production web document.
if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("/sw.js").catch((error) => {
    console.warn("Dream-Team offline setup failed", error);
  });
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  window.dreamTeamInstall = event;
  window.dispatchEvent(new Event("installavailable"));
});

window.addEventListener("appinstalled", () => {
  delete window.dreamTeamInstall;
  window.dreamTeamInstalled = true;
});
