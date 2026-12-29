/** Only on the diagnose-links branch: writes timings to the device log. */
export const trace = (t: string) => console.error(`TRACE ${new Date().toISOString().slice(11, 23)} ${t}`);
let last = Date.now(), n = 0;
setInterval(() => { const now = Date.now(); if (now - last > 700) trace(`js was busy for ${now - last - 250}ms`); else if (n++ % 20 === 0) trace('js is awake'); last = now; }, 250);
trace('js started');
