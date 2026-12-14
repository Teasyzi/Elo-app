// Serviços que rodam depois do app.js, na mesma posição em que antes carregavam o v36-11.js e o
// agregador app-fluidity.js (com os 11 hotfixes). Agora são módulos do código-fonte, sem
// monkey-patch em window.*.
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './core/firebase.js';
import { startFluidityUi } from './ui/fluidity.js';
import { startAppearanceSync, onAppearanceUser } from './themes/appearance-sync.js';
import { onAdminUser } from './admin/admin.js';
import { startSessionRestore } from './core/auth-recovery.js';
import { startAndroidSidecars } from './android/index.js';
import { androidEntryReady } from './android/update-gate.js';
import { updateUI } from './ui/render.js';

startFluidityUi();
startAppearanceSync();
// Aparência primeiro, depois a verificação de ADM (mesma sequência do v36-11.js).
onAuthStateChanged(auth, async user => {
    await onAppearanceUser(user);
    await onAdminUser(user);
    // Cards só de ADM (ex.: Recanto do Elo) dependem dessa verificação: redesenha a aba atual.
    if (user && window.coupleData) updateUI();
});
void androidEntryReady.then(startSessionRestore);
startAndroidSidecars();

console.info('[Elo] Runtime V37 · hotfixes V36.11–V36.12 incorporados ao código-fonte.');
