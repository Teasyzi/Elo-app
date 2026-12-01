// Utilitários gerais (serialização estável, comparação de versões Android).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

// Firestore pode devolver mapas com ordem interna de chaves diferente após um update parcial.
// JSON.stringify simples interpretava isso como mudança real e recriava a HOME, causando
// a piscada dos avatares quando o parceiro apenas atualizava typing/lastSeen.
export const stableSerialize = value => {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableSerialize(value[key])}`).join(',')}}`;
};
// A verificação de atualização Android é responsabilidade do módulo
// android-distribution-v36-12.js. Mantemos apenas a API antiga para
// compatibilidade sem uma segunda fonte de versão dentro do app.js.
const compareAndroidVersion = async () => null;
window.compareAndroidVersion = compareAndroidVersion;
