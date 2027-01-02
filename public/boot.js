// The wall as it was painted last (theme.ts). Whoever opens the app for the first time gets sand by day and blue by night.
try {
    var day = new Date().getHours(), wall = localStorage.getItem('tdjamaat-wall') || (day > 7 && day < 17 ? 'rgb(238,225,203)|rgb(225,208,180)|rgb(200,178,146)|rgb(44,33,28)' : 'rgb(61,68,112)|rgb(42,47,82)|rgb(27,32,59)|rgb(244,241,238)');
    wall.split('|').forEach(function (c, i) { document.documentElement.style.setProperty('--boot-' + i, c); });
    document.querySelector('meta[name="theme-color"]').content = wall.split('|')[0];
} catch (e) { }
// Ask for the opened page and its language at once, without waiting for the main script to find them.
try {
    var files = JSON.parse(document.querySelector('meta[name="td-files"]').content);
    // The styles are asked for from here, so the splash is painted without waiting for them. The app waits for tdCss (main.tsx).
    if (files.css) window.tdCss = Promise.all(files.css.map(function (f) {
        return new Promise(function (ready) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.crossOrigin = ''; l.href = f; l.onload = ready; document.head.appendChild(l); });
    }));
    var way = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
    var page = way[0] === 'challenges' && way[1] === 'camp' ? 'camp' : way[0] || 'today';
    var lang = localStorage.getItem('tdjamaat-lang');
    (files[lang === 'ky' ? '' : 'lang-' + (lang === 'ru' ? 'ru' : 'en')] || []).concat(files[page] || []).forEach(function (f) {
        var l = document.createElement('link');
        l.rel = 'modulepreload'; l.href = '/' + f; document.head.appendChild(l);
    });
    if (page === 'quran') [['/fonts/UthmanicHafs1Ver18.woff2', 'font'], ['/quran/index.json', 'fetch']].concat(way[1] ? [['/quran/pages.json', 'fetch']] : []).forEach(function (f) {
        var l = document.createElement('link');
        l.rel = 'preload'; l.as = f[1]; l.crossOrigin = 'anonymous'; l.href = f[0]; document.head.appendChild(l);
    });
} catch (e) {}
// The app itself did not arrive (weak internet, or the server refused it for a moment): say so and ask again, three times at most.
try {
    addEventListener('error', function (e) {
        var el = e.target;
        if (!el || (el.tagName !== 'SCRIPT' && !(el.tagName === 'LINK' && el.rel === 'stylesheet')) || window.tdStarted || window.tdWaits) return;
        window.tdWaits = true;
        var n = Number(sessionStorage.getItem('tdjamaat-boot')) || 0, l = localStorage.getItem('tdjamaat-lang');
        var say = { ky: ['Кайра аракет кылып жатабыз…', 'Ачылган жок. Интернетти текшерип, баракты жаңыртыңыз.'], ru: ['Пробуем ещё раз…', 'Не открылось. Проверьте интернет и обновите страницу.'], en: ['Trying again…', 'It did not open. Check the internet and refresh the page.'] }[l === 'ky' || l === 'ru' ? l : 'en'];
        var show = function () { var b = document.querySelector('.boot-name'); if (b) { b.textContent = say[n < 3 ? 0 : 1]; b.style.fontSize = '16px'; b.style.padding = '0 24px'; b.style.textAlign = 'center'; } };
        show(); addEventListener('DOMContentLoaded', show);
        var again = function () { sessionStorage.setItem('tdjamaat-boot', String(n + 1)); location.reload(); };
        if (navigator.onLine === false) addEventListener('online', again);
        else if (n < 3) setTimeout(again, [1500, 8000, 32000][n]);
    }, true);
} catch (e) {}
