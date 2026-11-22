// Elo V36.11.16 · foco em estabilidade de uso: Temas sempre acessíveis + gravidade orbital/espaguetificação.
const VERSION='36.11.16';
window.ELO_V36_11={...(window.ELO_V36_11||{}),version:VERSION};
window.ELO_FLUIDITY={...(window.ELO_FLUIDITY||{}),version:VERSION,themeStudioV2:true,themeStudioReliable:true};

const THEME_ROWS={
 akai:{name:'Akai Ito',icon:'🧵',price:0},sakura:{name:'Sakura',icon:'🌸',price:1200},midnight:{name:'Midnight',icon:'🌙',price:1700},cozy:{name:'Cozy',icon:'🧸',price:800},celestial:{name:'Galáxia Celestial',icon:'🕳️',price:3200},
 red:{name:'Vermelho',icon:'♦️',price:0},blue:{name:'Azul',icon:'💧',price:0},green:{name:'Verde',icon:'🌿',price:0},museum:{name:'Museu',icon:'🏛️',price:0},cinema:{name:'Cinema Noir',icon:'🎞️',price:0},rustic:{name:'Rústico',icon:'🪵',price:0}
};
const uid=()=>window.currentUser?.uid||'';
const themeKey=()=>`elo_theme_${uid()||'device'}`;
const ownedKey=()=>`elo_theme_owned_${uid()||'device'}`;
const ownedThemes=()=>{try{return new Set(['akai',...JSON.parse(localStorage.getItem(ownedKey())||'[]'),'red','blue','green','museum','cinema','rustic'])}catch(_){return new Set(['akai','red','blue','green','museum','cinema','rustic'])}};

const style=document.createElement('style');
style.textContent=`
#elo-theme-studio-v2{position:fixed;inset:0;z-index:2147483600;background:rgba(2,6,23,.82);backdrop-filter:blur(10px);display:flex;align-items:flex-end;justify-content:center;padding:10px}
#elo-theme-studio-v2 .elo-ts-panel{width:min(100%,460px);max-height:90dvh;overflow:auto;background:#0f172a;border:1px solid rgba(148,163,184,.2);border-radius:26px;padding:16px;color:#e5e7eb;box-shadow:0 28px 90px rgba(0,0,0,.58)}
#elo-theme-studio-v2 .elo-ts-head{position:sticky;top:-16px;z-index:3;margin:-16px -16px 12px;padding:16px;background:rgba(15,23,42,.96);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(148,163,184,.12)}
#elo-theme-studio-v2 .elo-ts-head h3{font-size:18px;font-weight:900;color:#fff}#elo-theme-studio-v2 .elo-ts-head p{font-size:9px;color:#94a3b8;margin-top:2px}
#elo-theme-studio-v2 .elo-ts-close{width:36px;height:36px;border-radius:12px;background:#1e293b;color:#cbd5e1;font-weight:900}
#elo-theme-studio-v2 .elo-ts-grid{display:grid;gap:8px}.elo-ts-row{display:flex;align-items:center;gap:11px;width:100%;padding:12px;border-radius:16px;background:#111827;border:1px solid #263244;text-align:left;color:#fff}.elo-ts-row.is-current{border-color:#ec4899;background:rgba(236,72,153,.09)}.elo-ts-row .ico{font-size:22px;width:32px;text-align:center}.elo-ts-row .txt{min-width:0;flex:1}.elo-ts-row b{display:block;font-size:12px}.elo-ts-row small{display:block;font-size:9px;color:#94a3b8;margin-top:2px}.elo-ts-row em{font-style:normal;font-size:9px;font-weight:900;color:#f9a8d4}.elo-ts-custom{margin-top:10px;width:100%;padding:12px;border-radius:15px;background:#1e293b;border:1px solid #334155;color:#e2e8f0;font-size:11px;font-weight:900}
@media(max-width:520px){#elo-theme-studio-v2{padding:0;align-items:flex-end}#elo-theme-studio-v2 .elo-ts-panel{max-height:94dvh;border-radius:24px 24px 0 0;border-bottom:0}}
`;
document.head.appendChild(style);

function closeThemeStudioV2(){document.getElementById('elo-theme-studio-v2')?.remove()}
window.closeThemeStudioV2=closeThemeStudioV2;
function themeLabel(id,t,current,owned){if(id===current)return'Usando';if(owned.has(id))return'Usar';return t.price?`${t.price} 🪙`:'Grátis'}
function openThemeStudioV2(){
 closeThemeStudioV2();
 const current=localStorage.getItem(themeKey())||'akai',owned=ownedThemes();
 const overlay=document.createElement('div');overlay.id='elo-theme-studio-v2';
 overlay.innerHTML=`<div class="elo-ts-panel"><div class="elo-ts-head"><div><h3>Temas do Elo</h3><p>Troque quantas vezes quiser sem reiniciar o app.</p></div><button class="elo-ts-close" type="button" aria-label="Fechar">✕</button></div><div class="elo-ts-grid">${Object.entries(THEME_ROWS).map(([id,t])=>`<button type="button" class="elo-ts-row ${id===current?'is-current':''}" data-theme-id="${id}"><span class="ico">${t.icon}</span><span class="txt"><b>${t.name}</b><small>${t.price&&!owned.has(id)?'Tema premium':'Tema disponível'}</small></span><em>${themeLabel(id,t,current,owned)}</em></button>`).join('')}</div><button type="button" class="elo-ts-custom">🎨 Criar / editar meu tema</button></div>`;
 overlay.addEventListener('click',async e=>{
   if(e.target===overlay||e.target.closest('.elo-ts-close'))return closeThemeStudioV2();
   const custom=e.target.closest('.elo-ts-custom');if(custom){closeThemeStudioV2();try{window.openCustomThemeCreator?.()}catch(_){}return}
   const row=e.target.closest('[data-theme-id]');if(!row)return;
   const id=row.dataset.themeId;if(!id||id===localStorage.getItem(themeKey()))return;
   row.disabled=true;
   try{await window.selectEloTheme?.(id)}catch(err){console.error('[Elo] selecionar tema',err)}
   setTimeout(()=>{
     row.disabled=false;
     const now=localStorage.getItem(themeKey());
     if(now===id){closeThemeStudioV2();requestAnimationFrame(()=>window.updateUI?.())}
     else{const em=row.querySelector('em');if(em)em.textContent='Não aplicado'}
   },80);
 });
 document.body.appendChild(overlay);
}
window.openThemeStudioV2=openThemeStudioV2;

/* O guard antigo de duplo toque não deve controlar o botão de Temas. Removemos a marca antes do click. */
function stripThemeTapGuard(btn){if(!btn)return;btn.removeAttribute('data-elo-single-tap');btn.dataset.eloLastTap='0';btn.disabled=false}
document.addEventListener('pointerdown',e=>stripThemeTapGuard(e.target.closest?.('#profile-theme-button,#profile-modal .elo-profile-quickbar button:last-child')),true);
document.addEventListener('click',e=>{
 const btn=e.target.closest?.('#profile-theme-button,#profile-modal .elo-profile-quickbar button:last-child');if(!btn)return;
 stripThemeTapGuard(btn);e.preventDefault();e.stopImmediatePropagation();openThemeStudioV2();
},true);

function refresh(){document.querySelectorAll('#profile-theme-button,#profile-modal .elo-profile-quickbar button:last-child').forEach(stripThemeTapGuard)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refresh,{once:true});else refresh();setTimeout(refresh,700);setTimeout(refresh,1800);
console.info('[Elo] V36.11.16 · Tema Studio independente.');
