// Entrada única do Vite. Estilos (Tailwind → styles.css → CSS incorporado dos hotfixes →
// ícones Phosphor), depois o app e os serviços de runtime (ADM, aparência, fluidez, login).
// Fonte Inter local (antes vinha do Google Fonts), só o alfabeto latino (cobre o português).
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-900.css';
import './styles/tailwind.css';
import './styles/styles.css';
import './styles/runtime.css';
import './styles/balcoes.css';
import './styles/pesca.css';
import './styles/conversa.css';
import './styles/comeco.css';
import './styles/segredo.css';
import './styles/cozinha.css';
import './styles/criador.css';
import '@phosphor-icons/web/bold';
import '@phosphor-icons/web/fill';

import './app.js';
import './runtime.js';
