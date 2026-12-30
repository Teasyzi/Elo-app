// Avisos do Recanto: "O segredo de vocês" e "Colheita pronta". Fica na sala do casal (live-room.js), que tem relógio próprio (alarme).
// As regras (2 por dia, nenhum entre 22h e 8h) estão em shared/recanto-segredo.js. Quem está jogando não recebe: já vê na tela.
//   storage: guarda-volumes da sala · playing(uid) · farm(uid): fazenda guardada · send(aviso): true se algum aparelho recebeu
import { harvestNotice, harvestReady, noticeTime, takeNotice } from '../../shared/recanto-segredo.js';

const QUEUE = 'avisos:fila', logKey = uid => `avisos:${uid}`;

export function createNoticeBoard({ storage, playing, farm, send, now = Date.now }) {
  const queue = async () => (await storage.get(QUEUE)) || [];
  const keep = async list => {
    if (list.length) await storage.put(QUEUE, list); else await storage.delete(QUEUE);
    if (list.length) await storage.setAlarm(Math.min(...list.map(item => item.at))); else await storage.deleteAlarm();
  };
  // Um de cada tipo por pessoa: o mais novo substitui o que estava esperando.
  const others = (list, notice) => list.filter(item => item.to !== notice.to || item.kind !== notice.kind);

  const deliver = async notice => {
    if (playing(notice.to)) return;
    let ready = notice;
    if (notice.kind === 'colheita') {
      const crop = harvestReady(await farm(notice.to), now());
      if (!crop || crop.at > now()) return; // já colheu, ou plantou outra coisa
      ready = { to: notice.to, ...harvestNotice(crop) };
    }
    const log = takeNotice(await storage.get(logKey(notice.to)), now());
    if (log && await send(ready)) await storage.put(logKey(notice.to), log);
  };

  return {
    async add(notice) {
      const at = noticeTime(now());
      if (at <= now()) await deliver(notice);
      else await keep([...others(await queue(), notice), { ...notice, at }]);
    },
    // at: quando a plantação inteira fica pronta. 0: desmarca (a pessoa voltou a jogar, ou não há o que esperar).
    async harvest(uid, at) {
      const notice = { to: uid, kind: 'colheita' }, before = await queue(), rest = others(before, notice);
      if (at) rest.push({ ...notice, at: noticeTime(at) });
      if (at || rest.length !== before.length) await keep(rest);
    },
    async alarm() {
      const list = await queue(), due = list.filter(item => item.at <= now());
      await keep(list.filter(item => item.at > now()));
      for (const notice of due) await deliver(notice).catch(error => console.error('aviso do Recanto', error));
    }
  };
}
