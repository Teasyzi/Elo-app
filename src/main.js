// Entrada única do Vite. A ordem reproduz a do index.html antigo:
// estilos (Tailwind → styles.css → ícones Phosphor) e depois os três runtimes,
// que antes eram três <script type="module"> separados e executados nessa sequência.
import './styles/tailwind.css';
import './styles/styles.css';
import '@phosphor-icons/web/regular';
import '@phosphor-icons/web/bold';
import '@phosphor-icons/web/fill';

import './app.js';
import './v36-11.js';
import './fluidity/app-fluidity.js';
