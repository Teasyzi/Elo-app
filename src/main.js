// Entrada única do Vite. Estilos (Tailwind → styles.css → CSS incorporado dos hotfixes →
// ícones Phosphor), depois o app e os serviços de runtime (ADM, aparência, fluidez, login).
import './styles/tailwind.css';
import './styles/styles.css';
import './styles/runtime.css';
import '@phosphor-icons/web/regular';
import '@phosphor-icons/web/bold';
import '@phosphor-icons/web/fill';

import './app.js';
import './runtime.js';
