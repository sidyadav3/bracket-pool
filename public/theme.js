// Light by day, dark by night. Loaded in <head> before anything is drawn, so the page never flashes.
// Sunrise and sunset are estimated from the device's time zone, which avoids asking for a location.
// Choosing a mode by hand lasts until the next sunrise or sunset, then this takes over again.
(function () {
  var KEY = "pm-theme-2";
  var LATITUDE = 38; // middle of the US; a time zone only tells us longitude
  var rad = Math.PI / 180;

  function sun(date, lon) {
    var day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5);
    var tilt = -23.44 * Math.cos((2 * Math.PI / 365) * (day + 10)) * rad;
    var b = (2 * Math.PI / 364) * (day - 81);
    var drift = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
    var half = Math.acos((Math.sin(-0.833 * rad) - Math.sin(LATITUDE * rad) * Math.sin(tilt)) / (Math.cos(LATITUDE * rad) * Math.cos(tilt))) / rad / 15;
    var noon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + (12 - lon / 15 - drift / 60) * 36e5;
    return { rise: noon - half * 36e5, set: noon + half * 36e5 };
  }

  function now(at) {
    var year = at.getFullYear();
    // The larger offset is standard time, whichever half of the year daylight saving falls in.
    var lon = -Math.max(new Date(year, 0, 1).getTimezoneOffset(), new Date(year, 6, 1).getTimezoneOffset()) / 4;
    var changes = [];
    for (var d = -1; d <= 1; d++) {
      var s = sun(new Date(year, at.getMonth(), at.getDate() + d), lon);
      changes.push({ at: s.rise, to: "light" }, { at: s.set, to: "dark" });
    }
    var next = changes.filter(function (c) { return c.at > at.getTime(); })[0];
    return { theme: next.to === "dark" ? "light" : "dark", until: next.at };
  }

  var listeners = [];
  function apply() {
    var auto = now(new Date());
    var theme = auto.theme;
    try {
      var picked = JSON.parse(localStorage.getItem(KEY));
      if (picked && picked.until > Date.now()) theme = picked.theme;
    } catch (e) { /* nothing saved, or storage blocked */ }
    set(theme);
  }
  function set(theme) {
    if (document.documentElement.dataset.theme === theme) return;
    document.documentElement.dataset.theme = theme;
    listeners.forEach(function (fn) { fn(); });
  }

  window.pmTheme = {
    now: now,
    get: function () { return document.documentElement.dataset.theme; },
    toggle: function () {
      var theme = this.get() === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, JSON.stringify({ theme: theme, until: now(new Date()).until })); } catch (e) { /* lasts until reload */ }
      set(theme);
    },
    subscribe: function (fn) {
      listeners.push(fn);
      return function () { listeners = listeners.filter(function (x) { return x !== fn; }); };
    },
  };
  apply();
  setInterval(apply, 60000);
  document.addEventListener("visibilitychange", apply);
})();
