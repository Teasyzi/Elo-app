// Elo V36.11.19 · contraste forte da HOME no tema Museu.
const VERSION='36.11.19';
window.ELO_V36_11={...(window.ELO_V36_11||{}),version:VERSION};
window.ELO_FLUIDITY={...(window.ELO_FLUIDITY||{}),version:VERSION,museumHomeContrast:true};

const style=document.createElement('style');
style.textContent=`
/* Museu V3: a HOME é clara, então a tipografia precisa ser explicitamente escura. */
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]),
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(h1,h2,h3,h4,h5,h6,p,span,small,strong,b,em,label,div,a,button){color:#3a281d!important}
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(.text-slate-300,.text-slate-400,.text-slate-500,.text-slate-600){color:#6b5542!important}
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(.text-pink-300,.text-pink-400,.text-pink-500){color:#9f365f!important}
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(.text-amber-300,.text-amber-400,.text-yellow-300,.text-yellow-400){color:#8a5a18!important}
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(.text-emerald-300,.text-emerald-400,.text-green-300,.text-green-400){color:#356447!important}
/* Botões e badges realmente escuros/coloridos preservam texto claro. */
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-pink-"],
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-purple-"],
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-red-"],
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-emerald-"],
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-slate-9"],
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-slate-8"]{color:#fff!important}
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-pink-"] *,
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-purple-"] *,
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-red-"] *,
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-emerald-"] *,
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-slate-9"] *,
body.elo-theme-museum #main-content:not([data-elo-fluid-tab="chat"]) :is(button,a,[role="button"])[class*="bg-slate-8"] *{color:#fff!important}
`;
document.head.appendChild(style);

console.info('[Elo] V36.11.19 · contraste forte da HOME Museu.');
