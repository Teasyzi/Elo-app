// Avisos flutuantes (desligados desde a V36.11.14).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

// V36.11.14: avisos flutuantes dentro do app foram desligados (o push do sistema continua).
// O `#toast-container` também fica oculto no CSS (runtime.css). Para religar, troque a flag.
const ELO_IN_APP_TOASTS = false;
window.showToast = (msg, type = 'info') => {
    if (!ELO_IN_APP_TOASTS) return false;
    const c = document.getElementById('toast-container');
    const t = document.createElement('div');
    const colors = { success: 'bg-green-600', error: 'bg-red-600', info: 'bg-indigo-600', reward: 'bg-pink-600' };
    const icons = { success: 'check-circle', error: 'warning', info: 'info', reward: 'star' };
    
    t.className = `flex items-center gap-3 p-4 rounded-2xl shadow-2xl text-white ${colors[type]} animate-bounce-short border border-white/20`;
    t.innerHTML = `<i class="ph-fill ph-${icons[type]} text-xl"></i><span class="font-bold text-sm">${msg}</span>`;
    c.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(-10px)'; t.style.transition = 'all 0.3s'; setTimeout(() => t.remove(), 300); }, 3000);
};
