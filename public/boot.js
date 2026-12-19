// Before anything else: the opening splash in the theme the person chose.
try { if (localStorage.getItem('tdjamaat-theme') === 'light') document.documentElement.classList.add('boot-light'); } catch (e) { /* storage blocked: the dark splash */ }
