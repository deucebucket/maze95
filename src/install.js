// Setup: puts the game on the computer or phone, by the browser's own prompt where it has one.
const $ = (id) => document.getElementById(id)
export function setup(open) {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
  const installed = navigator.standalone || ['standalone', 'fullscreen'].some((m) => matchMedia(`(display-mode: ${m})`).matches)
  const icons = document.querySelectorAll('[data-setup]')
  icons.forEach((b) => { b.hidden = !!installed })
  let ask = null
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e })
  addEventListener('appinstalled', () => { ask = null; icons.forEach((b) => { b.hidden = true }); $('setup').hidden = true })
  const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const how = apple ? 'Tap the Share button, then "Add to Home Screen".'
    : /Android/.test(ua) ? 'Open the browser menu, then tap "Install app" or "Add to Home screen".'
      : /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome/.test(ua) ? 'In the menu bar choose File, then "Add to Dock".'
        : /Firefox/.test(ua) ? 'This browser may not be able to install it. Open this page in Chrome or Edge and run Setup again.'
          : 'Look for the install button at the right of the address bar, or "Install" in the browser menu.'
  icons.forEach((b) => { b.onclick = async () => {
    if (ask) { const e = ask; ask = null; e.prompt(); await e.userChoice.catch(() => {}); return }
    $('setupHow').textContent = how
    open('setup')
  } })
}
