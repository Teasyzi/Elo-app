// Elo V36.11.22 · reaplica o tema salvo após login/reload.
const VERSION='36.11.22';
window.ELO_V36_11={...(window.ELO_V36_11||{}),version:VERSION};
window.ELO_FLUIDITY={...(window.ELO_FLUIDITY||{}),version:VERSION,themePersistenceFix:true};


function currentThemeKey(){const id=window.currentUser?.uid;if(id)return`elo_theme_${id}`;return''}
function bodyHasTheme(id){if(!id)return false;if(id==='custom')return document.body?.classList.contains('elo-theme-custom');return document.body?.classList.contains(`elo-theme-${id}`)}
function reapplyPersistedTheme(){
 const key=currentThemeKey();if(!key||typeof window.applyEloTheme!=='function')return false;
 const selected=localStorage.getItem(key)||'akai';
 if(!bodyHasTheme(selected)){try{window.applyEloTheme(selected)}catch(err){console.warn('[Elo] reaplicar tema salvo',err)}}
 return true;
}
function startThemeRestore(){
 let tries=0;const timer=setInterval(()=>{tries++;reapplyPersistedTheme();if(tries>=24)clearInterval(timer)},250);
 setTimeout(reapplyPersistedTheme,120);setTimeout(reapplyPersistedTheme,900);setTimeout(reapplyPersistedTheme,2200);
}
window.addEventListener('pageshow',()=>setTimeout(reapplyPersistedTheme,80));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(reapplyPersistedTheme,80)});

function boot(){startThemeRestore()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
setTimeout(reapplyPersistedTheme,3200);
console.info('[Elo] V36.11.22 · persistência de tema corrigida.');
