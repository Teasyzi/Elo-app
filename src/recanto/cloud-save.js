// Recanto do Elo: quando gravar a fazenda na conta e o que fazer se não der (sem Firebase, para testar sozinho).
// Status: 'on' = salvou · 'denied' = a conta recusou (Rules) · 'off' = sem resposta ou outro erro ·
//   'conflict' = a conta tem uma fazenda que este aparelho não conhece (ver farm-sync.js).
// Numa recusa ou erro, tenta de novo em intervalos cada vez maiores, sempre com a fazenda mais nova.
// No conflito não insiste: quem decide é a pessoa.

export const CLOUD_SAVE = {
    delay: 4000,    // espera depois da última mudança
    timeout: 8000,  // sem internet o Firestore não responde nunca: depois disso vale como 'off'
    retry: [15000, 30000, 60000] // a última vale para as seguintes
};

const STATUS = { 'permission-denied': 'denied', conflict: 'conflict' };

// write(): grava a fazenda atual e devolve uma Promise. onStatus(status, error): a cada resposta da gravação mais nova.
export function createCloudSaver({ write, onStatus = () => {}, delay = CLOUD_SAVE.delay, timeout = CLOUD_SAVE.timeout, retry = CLOUD_SAVE.retry }) {
    let timer = 0, retryTimer = 0, fails = 0, last = 0, held = false, stopped = false;
    const clearTimers = () => { clearTimeout(timer); clearTimeout(retryTimer); timer = retryTimer = 0; };

    const settle = (attempt, status, error = null) => {
        if (stopped || attempt !== last) return status; // só a gravação mais nova decide o status
        held = status === 'conflict';
        if (status === 'on') fails = 0;
        // Sem resposta (error = null) o Firestore guarda a gravação e envia quando a internet volta: não repete.
        else if (error && !held) retryTimer = setTimeout(save, retry[Math.min(fails++, retry.length - 1)]);
        onStatus(status, error);
        return status;
    };

    // Grava já e devolve o status.
    function save() {
        clearTimers();
        const attempt = ++last;
        let guard = 0;
        const sent = Promise.resolve().then(write).then(
            () => settle(attempt, 'on'),
            error => settle(attempt, STATUS[error?.code] || 'off', error || new Error('erro desconhecido'))
        ).finally(() => clearTimeout(guard));
        const late = new Promise(resolve => { guard = setTimeout(() => resolve(settle(attempt, 'off')), timeout); });
        return Promise.race([sent, late]);
    }

    return {
        save,
        // Algo mudou: grava daqui a pouco. Com uma nova tentativa marcada, ela já leva a mudança.
        touch() {
            if (stopped || held || retryTimer) return;
            clearTimeout(timer);
            timer = setTimeout(save, delay);
        },
        // A internet voltou: não espera o intervalo da próxima tentativa.
        wake() { if (retryTimer) save(); },
        stop() { stopped = true; clearTimers(); }
    };
}
