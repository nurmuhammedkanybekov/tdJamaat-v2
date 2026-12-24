try { if (localStorage.getItem('tdjamaat-theme') === 'light') document.documentElement.classList.add('boot-light'); } catch (e) { }
// Ask for the opened page and its language at once, without waiting for the main script to find them.
try {
    var files = JSON.parse(document.querySelector('meta[name="td-files"]').content);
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
