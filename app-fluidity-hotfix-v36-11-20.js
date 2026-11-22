// Elo V36.11.20 · seleção estável de temas no Studio V2.
const VERSION='36.11.20';
window.ELO_V36_11={...(window.ELO_V36_11||{}),version:VERSION};
window.ELO_FLUIDITY={...(window.ELO_FLUIDITY||{}),version:VERSION};


function uid(){return window.currentUser?.uid||''}
function themeKey(){return`elo_theme_${uid()||'device'}`}
function ownedKey(){return`elo_theme_owned_${uid()||'device'}`}
function ownedThemes(){try{return new Set(['akai',...JSON.parse(localStorage.getItem(ownedKey())||'[]'),'red','blue','green','museum','cinema','rustic'])}catch(_){return new Set(['akai','red','blue','green','museum','cinema','rustic'])}}
function closeLegacyThemeModalSoon(){
 const close=()=>{const modal=document.getElementById('generic-modal');if(modal?.querySelector?.('.elo-theme-studio')){try{window.closeGenericModal?.()}catch(_){modal.classList.add('hidden')}}};
 close();setTimeout(close,40);setTimeout(close,140);
}

/*
 O Studio V2 já recebe o click antes do listener original. Interceptamos somente temas que
 podem ser aplicados imediatamente. Isso impede o Celestial de disparar o Studio legado logo
 depois da seleção e evita a sensação de "outra aba de temas".
*/
document.addEventListener('click',async e=>{
 const row=e.target.closest?.('#elo-theme-studio-v2 [data-theme-id]');
 if(!row||e.target.closest?.('[data-preview-theme],[data-buy-theme]'))return;
 const id=row.dataset.themeId;if(!id)return;
 const owned=ownedThemes();
 const free=['akai','red','blue','green','museum','cinema','rustic'].includes(id);
 if(!free&&!owned.has(id))return;
 e.preventDefault();e.stopImmediatePropagation();
 row.disabled=true;
 try{
   window.closeThemeStudioV2?.();
   closeLegacyThemeModalSoon();
   await window.selectEloTheme?.(id);
   closeLegacyThemeModalSoon();
   if(localStorage.getItem(themeKey())===id)requestAnimationFrame(()=>window.updateUI?.());
 }catch(err){console.error('[Elo] aplicar tema',err)}finally{row.disabled=false}
},true);

console.info('[Elo] V36.11.20 · seleção estável de temas.');
