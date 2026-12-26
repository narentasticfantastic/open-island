// What the game is running on. "?touch" / "?touch=0" in the address forces the phone version on or off (for testing).
const q = new URLSearchParams(location.search).get('touch');
export const TOUCH = q !== null ? q !== '0' : navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;
export const PHONE = TOUCH; // phones and tablets get the lighter pictures and graphics
export const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// vibration: Android phones through the browser, game controllers through their motors; iPhones only allow a light tick on a button press
let sw = null; export const haptic = { on: 1, last: 0,
  buzz(p, strong = .5) { if (!this.on) return; const t = performance.now(), n = Array.isArray(p) ? p[0] : p; if (t-this.last < 45 && n < 40) return; this.last = t; if (TOUCH) try { navigator.vibrate?.(p); } catch {}
    const pad = [...(navigator.getGamepads?.() || [])].find(q => q?.vibrationActuator && performance.now()-q.timestamp < 60000); pad?.vibrationActuator.playEffect?.('dual-rumble', { duration: Math.min(400, n*2.2), strongMagnitude: strong, weakMagnitude: Math.min(1, strong*1.3) }).catch?.(() => {}); },
  tick() { if (!this.on) return; if (IOS && !navigator.vibrate) { if (!sw) { sw = document.createElement('label'); sw.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none'; sw.setAttribute('aria-hidden', 'true'); const i = document.createElement('input'); i.type = 'checkbox'; i.tabIndex = -1; i.setAttribute('switch', ''); sw.append(i); document.body.append(sw); } sw.click(); } else if (TOUCH) try { navigator.vibrate?.(9); } catch {} } };
