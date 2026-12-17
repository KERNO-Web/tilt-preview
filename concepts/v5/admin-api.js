/* TILT v5: mock-обработчики админки (/api/admin/*) по docs/API.md, раздел «Админка».
   Состояние лежит в localStorage `tilt:admin:state` (засевается один раз, через сутки пересевается).
   Игрок этого браузера (`tilt:user`, `tilt:kyc`, `tilt:payments`, `tilt:balance*`) читается вживую и идёт первым в очередях;
   решения админа пишутся обратно в те же ключи, экран игрока ловит событие `storage`.
   Отладка состояний: ?fail=matches — GET с этим словом в пути отвечает ошибкой; ?empty=kyc — список пустой.
   Сверх контракта (нужно для экранов, в API.md пока нет): PATCH /providers/:name { enabled }, PATCH /outcomes/:id { manual:false }. */
(function () {
  'use strict';
  const api = window.TILT_API;
  if (!api) return;
  const KEY = 'tilt:admin:state', VER = 7;
  const MIN = 6e4, H = 36e5, D = 864e5;
  const Q = new URLSearchParams(location.search);
  const FAIL = Q.get('fail'), EMPTY = Q.get('empty');
  const ADMIN = 'admin', IP = '185.71.64.12';

  /* ---------- случайность с семенем: данные одинаковые при каждом засеве ---------- */
  let seed = 20261206;
  const R = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = (a) => a[Math.floor(R() * a.length)];
  const chance = (p) => R() < p;
  const iso = (t) => new Date(t).toISOString();
  const ts = (s) => (s ? Date.parse(s) : 0);
  const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', HEX = '0123456789abcdef';
  const rs = (n, abc) => Array.from({ length: n }, () => abc[Math.floor(R() * abc.length)]).join('');

  /* ---------- справочники ---------- */
  const TEAMS = [
    ['navi', 'Natus Vincere', 'NAVI', 'navi', ['CS2'], ['NaVi', 'Natus Vincere']],
    ['vitality', 'Team Vitality', 'Vitality', 'vitality', ['CS2'], ['Vitality']],
    ['spirit', 'Team Spirit', 'Spirit', 'spirit', ['CS2', 'DOTA2'], ['TSpirit', 'Spirit']],
    ['mouz', 'MOUZ', 'MOUZ', 'mouz', ['CS2'], ['mousesports']],
    ['faze', 'FaZe Clan', 'FaZe', 'faze', ['CS2'], ['FaZe']],
    ['g2', 'G2 Esports', 'G2', 'g2', ['CS2', 'LOL'], ['G2']],
    ['furia', 'FURIA', 'FURIA', 'furia', ['CS2'], ['FURIA Esports']],
    ['falcons', 'Team Falcons', 'Falcons', 'falcons', ['CS2', 'DOTA2'], ['Falcons']],
    ['mongolz', 'The MongolZ', 'MongolZ', 'mongolz', ['CS2'], ['The Mongolz']],
    ['astralis', 'Astralis', 'Astralis', 'astralis', ['CS2'], ['AST']],
    ['liquid', 'Team Liquid', 'Liquid', 'liquid', ['CS2', 'DOTA2'], ['TL', 'Liquid']],
    ['heroic', 'HEROIC', 'HEROIC', null, ['CS2'], ['Heroic'], 'HR'],
    ['ef', 'Eternal Fire', 'Eternal Fire', null, ['CS2'], ['EF'], 'EF'],
    ['3dmax', '3DMAX', '3DMAX', null, ['CS2'], ['3D MAX'], '3D'],
    ['aurora', 'Aurora', 'Aurora', 'aurora', ['DOTA2'], ['Aurora Gaming']],
    ['tundra', 'Tundra Esports', 'Tundra', 'tundra', ['DOTA2'], ['Tundra'], 'TU'],
    ['betboom', 'BetBoom Team', 'BetBoom', 'betboom', ['DOTA2'], ['BB Team'], 'BB'],
    ['gg', 'Gaimin Gladiators', 'Gladiators', 'gg', ['DOTA2'], ['GG', 'Gaimin'], 'GG'],
    ['xg', 'Xtreme Gaming', 'Xtreme', 'xg', ['DOTA2'], ['XG'], 'XG'],
    ['pari', 'PARIVISION', 'PARIVISION', 'pari', ['DOTA2'], ['PariVision'], 'PV'],
    ['t1', 'T1', 'T1', 't1', ['LOL'], ['SK Telecom T1']],
    ['geng', 'Gen.G', 'Gen.G', 'geng', ['LOL'], ['GenG']],
    ['hle', 'Hanwha Life Esports', 'HLE', 'hle', ['LOL'], ['Hanwha Life'], 'HL'],
    ['kt', 'KT Rolster', 'KT', 'kt', ['LOL'], ['kt Rolster'], 'KT'],
    ['blg', 'Bilibili Gaming', 'BLG', null, ['LOL'], ['Bilibili'], 'BL'],
    ['fnc', 'Fnatic', 'Fnatic', 'fnc', ['LOL'], ['FNC'], 'FN'],
  ];
  const TOURS = [
    ['t-iem', 'CS2', 'IEM Chengdu 2026'], ['t-pgl', 'CS2', 'PGL Masters Bucharest 2026'], ['t-esl', 'CS2', 'ESL Challenger Doha'], ['t-blast', 'CS2', 'BLAST Premier Fall Final'],
    ['t-dl', 'DOTA2', 'DreamLeague S27'], ['t-wal', 'DOTA2', 'PGL Wallachia S6'], ['t-fis', 'DOTA2', 'FISSURE Universe E7'],
    ['t-kespa', 'LOL', 'KeSPA Cup 2026'], ['t-lckcl', 'LOL', 'LCK CL 2026'], ['t-emea', 'LOL', 'EMEA Masters Winter'],
  ];
  const STAGES = ['группа A', 'группа B', 'плей-офф', 'четвертьфинал', 'полуфинал', 'финал'];
  const STREAMS = { CS2: 'https://twitch.tv/eslcs', DOTA2: 'https://twitch.tv/dreamleague', LOL: 'https://twitch.tv/lck' };
  const NICKS = ['kirill_pro', 'dmitryb', 'shadowfox', 'v1per', 'nastya_k', 'm0nk', 'alex.storm', 'retro_gamer', 'zhenya77', 'b1g_daddy',
    'ilya.ns', 'pashka', 'lera.mid', 'sanya_awp', 'tim0n', 'kotik_carry', 'maks_lol', 'denis.smoke', 'gleb.k', 'arturbet',
    'vlad_ancient', 'yan_rush', 'olegx', 'stas.ct', 'nikita_off', 'sergo_mid', 'roma_t1', 'fedor.b', 'artem_pos5', 'vasya_one',
    'dasha.supp', 'igor.flash', 'misha_entry', 'anton.lurk', 'kostya.h', 'vova_ez', 'liza.jng', 'egor.igl', 'danya_dota', 'rustam.ace'];
  const FEMALE = new Set(['nastya_k', 'lera.mid', 'kotik_carry', 'dasha.supp', 'liza.jng']);
  const M_FIRST = ['Кирилл', 'Дмитрий', 'Артём', 'Илья', 'Павел', 'Александр', 'Евгений', 'Никита', 'Глеб', 'Тимур', 'Максим', 'Денис', 'Роман', 'Олег', 'Станислав'];
  const F_FIRST = ['Анастасия', 'Валерия', 'Дарья', 'Елизавета', 'Ксения'];
  const SUR = ['Смирнов', 'Кузнецов', 'Попов', 'Волков', 'Соколов', 'Лебедев', 'Козлов', 'Новиков', 'Морозов', 'Петров', 'Орлов', 'Белов', 'Захаров', 'Гусев', 'Фролов'];
  const PATR = ['Андреевич', 'Сергеевич', 'Игоревич', 'Олегович', 'Викторович', 'Алексеевич'];
  const COUNTRIES = ['Россия', 'Россия', 'Россия', 'Казахстан', 'Беларусь', 'Армения', 'Узбекистан', 'Грузия', 'Сербия', 'Кыргызстан'];
  const NETS = [   // те же сети и суммы, что в кошельке игрока (api-wallet.js)
    { coin: 'USDT', network: 'TRC20', name: 'Tron (TRC-20)', minDeposit: '1000', minWithdraw: '1000', withdrawFee: '100', confirmations: 20, enabled: true },
    { coin: 'USDT', network: 'ERC20', name: 'Ethereum (ERC-20)', minDeposit: '2000', minWithdraw: '2000', withdrawFee: '500', confirmations: 12, enabled: true },
    { coin: 'USDT', network: 'TON', name: 'TON', minDeposit: '500', minWithdraw: '500', withdrawFee: '50', confirmations: 1, enabled: true },
    { coin: 'USDT', network: 'BEP20', name: 'BNB Chain (BEP-20)', minDeposit: '1000', minWithdraw: '1000', withdrawFee: '80', confirmations: 15, enabled: true },
    { coin: 'BTC', network: 'BTC', name: 'Bitcoin', minDeposit: '2000', minWithdraw: '2000', withdrawFee: '600', confirmations: 2, enabled: true },
    { coin: 'ETH', network: 'ERC20', name: 'Ethereum', minDeposit: '2000', minWithdraw: '2000', withdrawFee: '500', confirmations: 12, enabled: true },
    { coin: 'TON', network: 'TON', name: 'TON', minDeposit: '500', minWithdraw: '500', withdrawFee: '50', confirmations: 1, enabled: true },
    { coin: 'LTC', network: 'LTC', name: 'Litecoin', minDeposit: '1000', minWithdraw: '1000', withdrawFee: '30', confirmations: 6, enabled: true },
  ];
  const RATES = { USDT: '1.00', BTC: '97000.00', ETH: '3600.00', TON: '5.50', LTC: '105.00' };
  const addr = (net) => (net === 'TRC20' ? 'T' + rs(33, B58) : net === 'TON' ? 'UQ' + rs(46, B58 + '-_') : net === 'BTC' ? 'bc1q' + rs(38, '023456789acdefghjklmnpqrstuvwxyz') : '0x' + rs(40, HEX));
  const tx = (net) => (net === 'BTC' || net === 'ERC20' ? rs(64, HEX) : net === 'TON' ? rs(44, B58) : rs(64, HEX));
  const explorer = (net, h) => (net === 'TRC20' ? 'https://tronscan.org/#/transaction/' + h : net === 'TON' ? 'https://tonviewer.com/transaction/' + h : net === 'BTC' ? 'https://mempool.space/tx/' + h : 'https://etherscan.io/tx/' + h);

  const DEFAULT_SETTINGS = () => ({
    margin: { CS2: 6, DOTA2: 6.5, LOL: 7 },
    betLimits: { minDEMO: '1000', maxDEMO: '500000', minUSDT: '100', maxUSDT: '50000', maxPayoutUSDT: '500000', maxLegs: 10, dailyWinUSDT: '0' },
    bonuses: { registrationDEMO: '1000000', firstDepositPercent: 0, firstDepositMaxUSDT: '0' },
    xday: { enabled: true, boostPercent: 10, maxStakeUSDT: '5000', maxPayoutUSDT: '1000000' },
    withdraw: { manualAboveUSDT: '50000', firstAlwaysManual: true, riskAlwaysManual: true, dailyLimitUSDT: '500000' },
    networks: NETS.map((n) => ({ ...n })),
  });

  /* ---------- состояние ---------- */
  let S = null;
  function load() {
    const s = api.store.get(KEY, null);
    if (s && s.v === VER && Date.now() - s.seededAt < D) return s;
    return seedState();
  }
  const save = () => { try { api.store.set(KEY, S); } catch (e) { /* переполнено: живём в памяти */ } };

  function audit(action, entity, entityId, before, after, extra) {
    S.audit.unshift({ id: 'a' + (S.seq++), at: iso(Date.now()), admin: ADMIN, action, entity, entityId: String(entityId), before: before ?? null, after: after ?? null, ip: IP, ...(extra || {}) });
    if (S.audit.length > 600) S.audit.length = 600;
  }

  /* ---------- засев ---------- */
  function seedState() {
    seed = 20261206;
    const now = Date.now();
    const st = { v: VER, seededAt: now, seq: 1, me: null, settings: DEFAULT_SETTINGS() };
    st.teams = TEAMS.map(([id, name, short, logo, games, aliases, mono]) => ({ id, name, short, logo, games, aliases, mono: mono || null }));
    st.tournaments = TOURS.map(([id, game, name]) => ({ id, game, name }));

    /* матчи: 24 сыгранных за 20 дней, 4 в эфире, 18 впереди, 2 отменены */
    const plan = [];
    for (let i = 0; i < 24; i++) plan.push(['FINISHED', -20 * D + (i / 23) * (20 * D - 5 * H) + ri(0, 2) * H]);
    for (let i = 0; i < 4; i++) plan.push(['LIVE', -ri(15, 95) * MIN]);
    for (let i = 0; i < 18; i++) plan.push(['SCHEDULED', ri(30, 60) * MIN + (i / 18) * 70 * H]);
    plan.push(['CANCELLED', -2 * D - 3 * H], ['CANCELLED', 26 * H]);
    const gameOf = (i) => (i % 7 < 3 ? 'CS2' : i % 7 < 5 ? 'DOTA2' : 'LOL');
    st.matches = plan.map(([status, dt], i) => {
      const game = gameOf(i);
      const pool = st.teams.filter((t) => t.games.includes(game));
      const a = pick(pool); let b = pick(pool); while (b === a) b = pick(pool);
      const tours = st.tournaments.filter((t) => t.game === game);
      const bestOf = game === 'LOL' ? (chance(0.15) ? 5 : chance(0.3) ? 1 : 3) : chance(0.28) ? 1 : 3;
      const p = 0.22 + R() * 0.56, mg = st.settings.margin[game] / 100;
      const id = 'm' + (1001 + i);
      const m = {
        id, game, tournamentId: pick(tours).id, stage: pick(STAGES), team1Id: a.id, team2Id: b.id,
        startTime: iso(Math.round((now + dt) / (5 * MIN)) * 5 * MIN), status, bestOf, top: false, visible: true,
        streamUrl: status === 'LIVE' || chance(0.35) ? STREAMS[game] : '', source: chance(0.86) ? 'oddspapi' : 'manual',
        markets: [], score: null, settled: null, cancelled: null, statsId: null,
      };
      m.apiId = m.source === 'manual' ? 'manual:' + id : 'op:' + (44000 + i * 7);
      const mk = (type, map, pp) => {
        const mid = id + (type === 'MATCH_WINNER' ? '-mw' : '-m' + map);
        const o1 = Math.max(1010, Math.round(1000 / (pp * (1 + mg)) / 10) * 10), o2 = Math.max(1010, Math.round(1000 / ((1 - pp) * (1 + mg)) / 10) * 10);
        return { id: mid, type, map, open: status === 'SCHEDULED' || status === 'LIVE', outcomes: [
          { id: mid + '-1', side: 'TEAM1', odds: o1, apiOdds: o1, manual: false, open: true },
          { id: mid + '-2', side: 'TEAM2', odds: o2, apiOdds: o2, manual: false, open: true }] };
      };
      m.markets.push(mk('MATCH_WINNER', null, p));
      if (bestOf > 1) for (let k = 1; k <= Math.min(bestOf, 3); k++) m.markets.push(mk('MAP_WINNER', k, Math.min(0.85, Math.max(0.15, p + (R() - 0.5) * 0.16))));
      if (status === 'FINISHED' || status === 'LIVE') {
        const need = Math.ceil(bestOf / 2); const maps = []; let s1 = 0, s2 = 0;
        while (s1 < need && s2 < need) { const w = R() < p ? 'TEAM1' : 'TEAM2'; maps.push({ map: maps.length + 1, winner: w }); w === 'TEAM1' ? s1++ : s2++; if (status === 'LIVE' && maps.length >= ri(0, bestOf - 1)) break; }
        m.score = { team1: s1, team2: s2 };
        if (status === 'FINISHED') m._maps = maps;
      }
      if (status === 'CANCELLED') m.cancelled = { reason: 'Команда снялась с турнира', at: iso(now + dt - H) };
      return m;
    });
    /* у всех сыгранных, кроме трёх свежих, есть расчёт */
    const fin = st.matches.filter((m) => m.status === 'FINISHED');
    const open3 = [fin.length - 2, fin.length - 4, fin.length - 7];
    fin.forEach((m, i) => {
      if (open3.includes(i)) { delete m._maps; return; }
      m.settled = { winnerSide: m.score.team1 > m.score.team2 ? 'TEAM1' : 'TEAM2', maps: m._maps, comment: '', at: iso(ts(m.startTime) + 3 * H), by: 'worker', n: 1 };
      delete m._maps;
    });
    /* тревоги расчёта: один незавершённый ручной расчёт и один спор провайдера статистики с записанной картой */
    const done2 = fin.filter((m) => m.settled && (m.settled.maps || []).length >= 2);
    if (done2.length >= 2) {
      const a = done2[done2.length - 1], b2 = done2[done2.length - 2];
      a.settleIncomplete = true; Object.assign(a.settled, { by: ADMIN, comment: 'Итога нет у провайдера, сверил с HLTV', at: iso(now - 47 * MIN) });
      const mp = b2.settled.maps[1], tName = (id) => (st.teams.find((t) => t.id === id) || { short: id }).short;
      const ours = mp.winner === 'TEAM1' ? b2.team1Id : b2.team2Id, theirs = mp.winner === 'TEAM1' ? b2.team2Id : b2.team1Id;
      b2.resultAlarm = `PandaScore: карту ${mp.map} выиграла ${tName(theirs)}, у нас записана победа ${tName(ours)}`;
    }
    const sched = st.matches.filter((m) => m.status === 'SCHEDULED');
    sched[0].top = true; sched[2].top = true; st.matches.find((m) => m.status === 'LIVE').top = true;
    sched[5].visible = false; sched[11].visible = false;
    [sched[1], sched[7]].forEach((m) => { const o = m.markets[0].outcomes[0]; o.odds = o.apiOdds + 150; o.manual = true; });

    /* игроки */
    const kycPlan = ['PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'REJECTED', 'RESUBMIT', 'REJECTED', 'RESUBMIT', 'REJECTED'];
    for (let i = 0; i < 14; i++) kycPlan.push('VERIFIED');
    st.users = NICKS.map((login, i) => {
      const fem = FEMALE.has(login);
      const sur = pick(SUR);
      const kyc = { status: kycPlan[i] || 'NONE', level: 0 };
      const created = now - ri(3, 220) * D - ri(0, 23) * H;
      const country = pick(COUNTRIES);
      const u = {
        id: 'u' + (1001 + i), login, email: login.replace(/[._]/g, '') + '@' + pick(['mail.ru', 'gmail.com', 'yandex.ru', 'proton.me']),
        createdAt: iso(created), lastSeenAt: iso(now - ri(1, 60 * 24 * 6) * MIN), country,
        fullName: fem ? sur + 'а ' + pick(F_FIRST) + ' ' + pick(PATR).replace(/ич$/, 'на') : sur + ' ' + pick(M_FIRST) + ' ' + pick(PATR),
        birthDate: iso(Date.UTC(ri(1984, 2005), ri(0, 11), ri(1, 28))).slice(0, 10),
        kyc, riskFlag: false, blocked: false, note: '',
        balances: { DEMO: String(ri(0, 600) * 10000), USDT: '0' },
      };
      if (kyc.status !== 'NONE') {
        kyc.docType = chance(0.7) ? 'PASSPORT' : 'ID_CARD';
        kyc.submittedAt = iso(kyc.status === 'PENDING' ? now - ri(20, 60 * 30) * MIN : created + ri(1, 3) * D);
        if (kyc.status !== 'PENDING') kyc.reviewedAt = iso(ts(kyc.submittedAt) + ri(2, 20) * H);
        if (kyc.status === 'VERIFIED') kyc.level = 2;
        if (kyc.status === 'REJECTED') kyc.reason = pick(['Фото документа нечёткое, не читается номер', 'Данные в заявке не совпадают с документом', 'Документ просрочен']);
        if (kyc.status === 'RESUBMIT') kyc.reason = 'Переснимите селфи: лицо должно быть видно целиком';
        kyc.flaw = null;
      }
      if (kyc.status === 'VERIFIED' || chance(0.25)) u.balances.USDT = String(ri(0, 1600) * 100 + ri(0, 99));
      return u;
    });
    /* особые заявки, чтобы проверка была содержательной */
    const pend = st.users.filter((u) => u.kyc.status === 'PENDING');
    pend[1].birthDate = iso(Date.UTC(new Date(now).getUTCFullYear() - 17, 3, 14)).slice(0, 10);
    pend[2].kyc.flaw = 'blur'; pend[3].kyc.flaw = 'rotate'; pend[3].kyc.docType = 'ID_CARD';
    st.users[14].riskFlag = true; st.users[14].note = 'Три аккаунта с одного IP, ставки только на фаворитов в последние минуты';
    st.users[20].riskFlag = true; st.users[20].note = 'Просил вывести на чужой адрес';
    st.users[33].blocked = true; st.users[33].note = 'Мультиаккаунт, связан с stas.ct';
    st.users[37].blocked = true;
    st.users[15].kyc = { status: 'VERIFIED', level: 2, docType: 'PASSPORT', submittedAt: iso(now - 40 * D), reviewedAt: iso(now - 39 * D) };
    st.users[15].balances.USDT = '184200';

    /* ставки */
    S = st; // recalc читает S
    st.bets = [];
    const users = st.users.filter((u) => !u.blocked || chance(0.5));
    const DEMO_ST = [100, 200, 250, 500, 1000, 1500, 2000, 5000], USDT_ST = [5, 10, 15, 20, 25, 30, 50, 75, 100, 150, 200, 300];
    const betable = st.matches.filter((m) => m.markets.length);
    for (let i = 0; i < 340; i++) {
      const u = pick(users);
      const usdt = u.kyc.status === 'VERIFIED' ? chance(0.7) : Number(u.balances.USDT) > 0 && chance(0.4);
      const first = pick(betable);
      const start = ts(first.startTime);
      const created = Math.min(now - ri(1, 20) * MIN, start > now ? now - ri(2, 60 * 40) * MIN : start - ri(5, 60 * 30) * MIN);
      const legs = [first];
      if (chance(0.28)) { const n = ri(1, 3); const pool = betable.filter((m) => ts(m.startTime) > created && !legs.includes(m)); for (let k = 0; k < n && pool.length; k++) { const j = Math.floor(R() * pool.length); legs.push(pool.splice(j, 1)[0]); } }
      const sels = legs.map((m) => {
        const mk = chance(0.82) || m.markets.length === 1 ? m.markets[0] : pick(m.markets.slice(1));
        const o = pick(mk.outcomes);
        return { matchId: m.id, outcomeId: o.id, market: mk.type, map: mk.map, side: o.side, odds: Math.max(1010, o.apiOdds + ri(-4, 4) * 10), status: 'PENDING' };
      });
      const amount = usdt ? pick(USDT_ST) * 100 : pick(DEMO_ST) * 100;
      const bet = { id: 'b' + (480000 + i * 13), userId: u.id, kind: sels.length > 1 ? 'EXPRESS' : 'SINGLE', stake: { amount: String(amount), currency: usdt ? 'USDT' : 'DEMO' },
        odds: 0, potentialPayout: null, payout: null, status: 'PENDING', createdAt: iso(created), settledAt: null, selections: sels };
      recalcBet(bet, true);
      st.bets.push(bet);
    }
    /* встречные ставки двух связанных аккаунтов на один матч: видно в карточке вывода */
    const mk0 = betable.find((m) => m.status === 'SCHEDULED');
    [[st.users[14], 0], [st.users[33], 1]].forEach(([u, k], j) => {
      const mk = mk0.markets[0], o = mk.outcomes[k];
      const bet = { id: 'b' + (490001 + j * 13), userId: u.id, kind: 'SINGLE', stake: { amount: '20000', currency: 'USDT' }, odds: 0, potentialPayout: null, payout: null, status: 'PENDING',
        createdAt: iso(now - ri(30, 90) * MIN), settledAt: null, selections: [{ matchId: mk0.id, outcomeId: o.id, market: mk.type, map: mk.map, side: o.side, odds: o.apiOdds, status: 'PENDING' }] };
      recalcBet(bet, true); st.bets.push(bet);
    });
    st.bets.sort((a, b) => ts(b.createdAt) - ts(a.createdAt));
    st.adjustments = [];

    /* платежи */
    st.payments = [];
    const payers = st.users.filter((u) => Number(u.balances.USDT) > 0 || u.kyc.status === 'VERIFIED');
    for (let i = 0; i < 34; i++) {
      const u = pick(payers); const n = pick(NETS.filter((x) => (x.coin === 'USDT' && /TRC20|^TON/.test(x.network)) || x.coin === 'BTC' || x.coin === 'ETH')); const created = now - ri(10, 60 * 24 * 28) * MIN;
      const usd = ri(10, 600) * 100;
      const rate = Number(RATES[n.coin]);
      const status = i < 2 ? 'WAITING' : i < 4 ? 'CONFIRMING' : i === 4 ? 'EXPIRED' : 'CREDITED';
      const cAt = i < 5 ? now - ri(4, 50) * MIN : created;
      const d = { id: 'dep_' + rs(10, HEX), type: 'deposit', userId: u.id, coin: n.coin, network: n.network, address: addr(n.network), qr: '', minAmount: { amount: n.minDeposit, currency: 'USDT' },
        status, confirmations: { have: status === 'CREDITED' ? n.confirmations : status === 'CONFIRMING' ? ri(1, n.confirmations - 1 || 1) : 0, need: n.confirmations },
        coinAmount: status === 'WAITING' || status === 'EXPIRED' ? undefined : (usd / 100 / rate).toFixed(n.coin === 'BTC' ? 6 : n.coin === 'ETH' ? 5 : 2),
        expiresAt: iso(cAt + 60 * MIN), createdAt: iso(cAt) };
      d._usd = String(usd);
      if (status === 'CREDITED') d.credited = { amount: String(usd), currency: 'USDT' };
      if (status === 'CREDITED' || status === 'CONFIRMING') { d.txHash = tx(n.network); d.explorerUrl = explorer(n.network, d.txHash); }
      d.qr = `${n.network === 'TRC20' ? 'tron' : n.network === 'BTC' ? 'bitcoin' : n.network === 'TON' ? 'ton' : 'ethereum'}:${d.address}`;
      st.payments.push(d);
    }
    const verified = st.users.filter((u) => u.kyc.status === 'VERIFIED');
    const wdPlan = [
      { u: verified[0], amount: 82000, status: 'REQUESTED', first: true },
      { u: st.users[14], amount: 31000, status: 'REQUESTED' },
      { u: verified[3], amount: 12500, status: 'REQUESTED', first: true },
      { u: verified[5], amount: 64000, status: 'REQUESTED', net: 'BTC' },
      { u: st.users[15], amount: 9000, status: 'REQUESTED' },
    ];
    for (let i = 0; i < 16; i++) wdPlan.push({ u: pick(verified.slice(4)), amount: ri(15, 450) * 100, status: i < 10 ? 'COMPLETED' : i < 12 ? 'REJECTED' : i === 12 ? 'SENDING' : i === 13 ? 'CHECKING' : i === 14 ? 'CANCELLED' : 'FAILED', old: true });
    wdPlan.forEach((w, i) => {
      const nk = w.net || (chance(0.7) ? 'TRC20' : 'TON');
      const n = NETS.find((x) => x.network === nk && x.coin === (nk === 'BTC' ? 'BTC' : 'USDT'));
      const inFlight = w.status === 'SENDING' || w.status === 'CHECKING'; // у провайдера сейчас: заявка свежая
      const created = inFlight ? now - ri(60, 300) * MIN : w.old ? now - ri(60, 60 * 24 * 27) * MIN : now - ri(8, 60 * 9) * MIN;
      const fee = Number(n.withdrawFee);
      const wd = { id: 'wd_' + rs(10, HEX), type: 'withdrawal', userId: w.u.id, coin: n.coin, network: n.network, address: addr(n.network),
        amount: { amount: String(w.amount), currency: 'USDT' }, fee: { amount: String(fee), currency: 'USDT' }, receive: { amount: String(w.amount - fee), currency: 'USDT' },
        status: w.status, createdAt: iso(created), updatedAt: iso(created + (w.old ? ri(10, 300) * MIN : 0)) };
      if (n.coin === 'BTC') wd.coinAmount = ((w.amount - fee) / 100 / Number(RATES.BTC)).toFixed(6);
      if (w.status === 'COMPLETED' || w.status === 'SENDING') { wd.txHash = tx(n.network); wd.explorerUrl = explorer(n.network, wd.txHash); }
      if (w.status === 'REJECTED') wd.reason = pick(['Адрес не прошёл проверку', 'Депозит не отыгран']);
      if (w.status === 'FAILED') { wd.reason = 'Провайдер не принял выплату: недостаточно средств на горячем кошельке'; wd.alarm = 'Провайдер сообщил COMPLETED после того, как деньги вернули игроку'; }
      if (w.status === 'CHECKING') { wd.lastError = 'Таймаут ответа провайдера. Воркер выясняет статус по ключу идемпотентности'; wd.payoutRef = 'po_' + rs(12, HEX); }
      if (inFlight) wd.updatedAt = iso(now - ri(3, 40) * MIN);
      if (w.status === 'REQUESTED' && !w.first) { // у не-первых выводов есть прошлый завершённый
        st.payments.push({ ...wd, id: 'wd_' + rs(10, HEX), status: 'COMPLETED', amount: { amount: '5000', currency: 'USDT' }, fee: { amount: String(fee), currency: 'USDT' }, receive: { amount: String(5000 - fee), currency: 'USDT' }, createdAt: iso(created - ri(5, 20) * D), updatedAt: iso(created - ri(4, 19) * D), txHash: tx(n.network) });
      }
      st.payments.push(wd);
    });
    /* у «первых» выводов не должно быть завершённых до них */
    st.payments = st.payments.filter((p) => !(p.type === 'withdrawal' && p.status !== 'REQUESTED' && [verified[0].id, verified[3].id].includes(p.userId)));
    /* следы для ручной проверки: устройство и IP игрока, адрес, с которого пришёл депозит */
    st.signals = {};
    st.users.forEach((u) => { st.signals[u.id] = [{ kind: 'DEVICE', value: 'dev_' + rs(16, HEX), count: ri(3, 60) }, { kind: 'IP', value: `${ri(31, 212)}.${ri(0, 255)}.${ri(0, 255)}.${ri(2, 250)}`, count: ri(3, 80) }]; });
    const share = (a, b, kind) => { const v = st.signals[a.id].find((x) => x.kind === kind); st.signals[b.id].push({ ...v, count: ri(2, 20) }); };
    share(st.users[14], st.users[33], 'DEVICE'); share(st.users[14], st.users[33], 'IP'); share(st.users[14], st.users[8], 'IP'); share(st.users[14], st.users[27], 'IP');
    const wallets = {};
    st.payments.forEach((p) => { if (p.type === 'deposit' && (p.status === 'CREDITED' || p.status === 'CONFIRMING')) p.fromAddress = (wallets[p.userId + p.network] = wallets[p.userId + p.network] || addr(p.network)); });
    /* у st.users[15] вывод идёт на тот же кошелёк, с которого был депозит */
    const w15 = st.payments.find((p) => p.type === 'withdrawal' && p.userId === st.users[15].id && p.status === 'REQUESTED');
    const dTpl = st.payments.find((p) => p.type === 'deposit' && p.status === 'CREDITED');
    if (w15 && dTpl) st.payments.push({ ...dTpl, id: 'dep_' + rs(10, HEX), userId: st.users[15].id, coin: w15.coin, network: w15.network, fromAddress: w15.address, credited: { amount: '30000', currency: 'USDT' }, _usd: '30000', createdAt: iso(now - 12 * D), expiresAt: iso(now - 12 * D + 60 * MIN) });
    st.payments.sort((a, b) => ts(b.createdAt) - ts(a.createdAt));

    /* источники */
    st.providers = [
      { name: 'oddspapi', title: 'OddsPapi', kind: 'odds', configured: true, enabled: true, lastRunAt: iso(now - 4 * MIN), lastError: null, monthUsed: 18420, monthBudget: 25000, unit: 'запросов', every: 'раз в 5 минут', gives: 'Линия и коэффициенты CS2, Dota 2 и LoL, итоги матчей', env: ['ODDSPAPI_KEY'] },
      { name: 'manual', title: 'Ручные матчи', kind: 'odds', configured: true, enabled: true, builtin: true, lastRunAt: null, lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Матчи и коэффициенты, которые админ добавил сам', env: [] },
      { name: 'dltv', title: 'DLTV', kind: 'stats', configured: true, enabled: true, lastRunAt: iso(now - MIN), lastError: null, monthUsed: 61200, monthBudget: 100000, unit: 'запросов', every: 'раз в 20 секунд во время матча', gives: 'Live Dota 2: золото, вышки, Рошан, итоги карт', env: ['DLTV_TOKEN'] },
      { name: 'pandascore', title: 'PandaScore', kind: 'stats', configured: true, enabled: true, lastRunAt: iso(now - 38 * MIN), lastError: { at: iso(now - 38 * MIN), code: 'RATE_LIMIT', message: '429: лимит запросов в час исчерпан, следующая попытка через 22 минуты' }, monthUsed: 9650, monthBudget: 10000, unit: 'запросов', every: 'раз в 2 минуты', gives: 'Расписание CS2 и LoL, итоги по картам', env: ['PANDASCORE_TOKEN'] },
      { name: 'grid', title: 'GRID', kind: 'stats', configured: false, enabled: false, lastRunAt: null, lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Официальные live-данные CS2 и Dota 2 по раундам', env: ['GRID_API_KEY'], how: 'Ключ выдают после заявки на сайте GRID. Адаптер: src/lib/providers/stats/grid.ts' },
      { name: 'bo3gg', title: 'bo3.gg', kind: 'stats', configured: false, enabled: false, lastRunAt: null, lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Расписание и итоги CS2 с картами и пиками', env: ['BO3GG_API_KEY'], how: 'Ключ по запросу у bo3.gg. Адаптер: src/lib/providers/stats/bo3gg.ts' },
      { name: 'mockpay', title: 'Mock-платежи', kind: 'payments', configured: true, enabled: true, builtin: true, lastRunAt: iso(now - 9 * MIN), lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Тестовые адреса и ручное подтверждение депозитов. Реальные деньги не ходят', env: [] },
      { name: 'nowpayments', title: 'NOWPayments', kind: 'payments', configured: false, enabled: false, lastRunAt: null, lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Адреса депозитов и выплаты в USDT, BTC, ETH', env: ['NOWPAYMENTS_API_KEY', 'NOWPAYMENTS_IPN_SECRET'], how: 'Вебхук в кабинете провайдера: POST /api/payments/webhook/nowpayments' },
      { name: 'cryptocloud', title: 'CryptoCloud', kind: 'payments', configured: false, enabled: false, lastRunAt: null, lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Депозиты в USDT и BTC, выплаты вручную', env: ['CRYPTOCLOUD_API_KEY', 'CRYPTOCLOUD_SHOP_ID', 'CRYPTOCLOUD_SECRET'], how: 'Вебхук: POST /api/payments/webhook/cryptocloud' },
      { name: 'manualkyc', title: 'Ручная проверка', kind: 'kyc', configured: true, enabled: true, builtin: true, lastRunAt: null, lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Документы смотрит админ в разделе «Верификация»', env: [] },
      { name: 'sumsub', title: 'Sumsub', kind: 'kyc', configured: false, enabled: false, lastRunAt: null, lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Автопроверка документа и лица, санкционные списки', env: ['SUMSUB_APP_TOKEN', 'SUMSUB_SECRET_KEY'], how: 'Вебхук: POST /api/kyc/webhook/sumsub. Адаптер: src/lib/providers/kyc/sumsub.ts' },
      { name: 'veriff', title: 'Veriff', kind: 'kyc', configured: false, enabled: false, lastRunAt: null, lastError: null, monthUsed: 0, monthBudget: 0, gives: 'Проверка документа и селфи по видео', env: ['VERIFF_API_KEY', 'VERIFF_SHARED_SECRET'], how: 'Адаптер: src/lib/providers/kyc/veriff.ts' },
    ];
    st.invalidWebhooks = { count: 3, lastAt: iso(now - 26 * H) };
    st.workerErrors = [
      { at: iso(now - 38 * MIN), provider: 'pandascore', code: 'RATE_LIMIT', message: '429 Too Many Requests: лимит в час исчерпан' },
      { at: iso(now - 2 * H - 11 * MIN), provider: 'oddspapi', code: 'PROVIDER_ERROR', message: 'Матч op:44133 пропал из линии, рынки закрыты' },
      { at: iso(now - 5 * H), provider: 'dltv', code: 'PROVIDER_ERROR', message: 'Таймаут 10 с при запросе live-состояния' },
      { at: iso(now - 9 * H), provider: 'oddspapi', code: 'VALIDATION', message: 'Коэффициент 0.98 отброшен: меньше 1.01' },
      { at: iso(now - 26 * H), provider: 'mockpay', code: 'PROVIDER_ERROR', message: 'Вебхук с неверной подписью отклонён' },
      { at: iso(now - 30 * H), provider: 'pandascore', code: 'NOT_FOUND', message: 'Команда «Gaimin» не найдена в справочнике, матч ушёл в несопоставленные' },
    ];
    /* несопоставленные матчи провайдеров статистики */
    const near = st.matches.filter((m) => m.status === 'SCHEDULED' || m.status === 'LIVE');
    const tn = (id) => st.teams.find((t) => t.id === id);
    st.unmatched = near.slice(1, 5).map((m, i) => {
      const a = tn(m.team1Id), b = tn(m.team2Id);
      return { id: 'um' + (i + 1), provider: m.game === 'DOTA2' ? 'dltv' : 'pandascore', game: m.game, team1: a.aliases[0] || a.name, team2: (b.aliases[1] || b.aliases[0] || b.name), tournament: st.tournaments.find((t) => t.id === m.tournamentId).name.replace(/ 2026| S27/, ''), startTime: iso(ts(m.startTime) + (i % 2 ? 1 : -1) * ri(10, 80) * MIN), externalId: (m.game === 'DOTA2' ? 'dltv:' : 'ps:') + ri(700000, 799999) };
    });
    st.unmatched.push({ id: 'um9', provider: 'pandascore', game: 'CS2', team1: 'Team Secret', team2: 'Sashi', tournament: 'CCT Europe', startTime: iso(now + 5 * H), externalId: 'ps:' + ri(700000, 799999) });

    /* журнал */
    st.audit = [];
    const acts = [
      ['kyc.approve', 'kyc'], ['withdrawal.approve', 'withdrawal'], ['outcome.odds', 'outcome'], ['match.top', 'match'], ['match.hide', 'match'], ['kyc.reject', 'kyc'],
      ['user.riskFlag', 'user'], ['user.adjust', 'user'], ['match.settle', 'match'], ['provider.run', 'provider'], ['settings.update', 'settings'], ['withdrawal.reject', 'withdrawal'], ['match.stream', 'match'],
    ];
    for (let i = 0; i < 46; i++) {
      const [action, entity] = acts[i % acts.length];
      const u = pick(st.users), m = pick(st.matches);
      let entityId = entity === 'match' || entity === 'outcome' ? m.id : entity === 'provider' ? pick(['oddspapi', 'dltv', 'pandascore']) : entity === 'settings' ? 'settings' : entity === 'withdrawal' ? 'wd_' + rs(10, HEX) : u.id;
      const ba = {
        'kyc.approve': ['PENDING', 'VERIFIED'], 'kyc.reject': ['PENDING', 'REJECTED: данные не совпадают'], 'withdrawal.approve': ['REQUESTED', 'APPROVED'], 'withdrawal.reject': ['REQUESTED', 'REJECTED'],
        'outcome.odds': ['1.85', '1.95 (вручную)'], 'match.top': ['нет', 'да'], 'match.hide': ['виден', 'скрыт'], 'user.riskFlag': ['нет', 'да'], 'user.adjust': ['120 USDT', '170 USDT'],
        'match.settle': ['—', 'победа П1'], 'provider.run': ['—', 'опрос: 42 матча'], 'settings.update': ['маржа CS2 5.5%', 'маржа CS2 6%'], 'match.stream': ['—', STREAMS[m.game]],
      }[action];
      st.audit.push({ id: 'a' + (st.seq++), at: iso(now - (i + 1) * ri(2, 6) * H - ri(0, 59) * MIN), admin: chance(0.7) ? 'admin' : 'moderator', action, entity, entityId, before: ba[0], after: ba[1], ip: chance(0.7) ? IP : '91.204.18.' + ri(2, 250), label: entity === 'user' || entity === 'kyc' ? u.login : null });
    }
    st.audit.sort((a, b) => ts(b.at) - ts(a.at));
    S = st;
    try { api.store.set(KEY, st); } catch (e) { /* без памяти */ }
    return st;
  }

  /* ---------- расчёт ставки по состоянию матчей ---------- */
  function legStatus(sel) {
    if (sel.voidReason) return 'VOID'; // аннулирован админом: результат матча его не меняет
    const m =S.matches.find((x) => x.id === sel.matchId);
    if (!m) return 'PENDING';
    if (m.status === 'CANCELLED') return 'VOID';
    if (!m.settled) return 'PENDING';
    if (sel.market === 'MATCH_WINNER') return sel.side === m.settled.winnerSide ? 'WON' : 'LOST';
    const mp = (m.settled.maps || []).find((x) => x.map === sel.map);
    if (!mp || !mp.winner) return 'VOID';
    return sel.side === mp.winner ? 'WON' : 'LOST';
  }
  /** пересчёт статуса ставки; возвращает разницу выплаты (для перерасчёта) */
  function recalcBet(bet, quiet) {
    const before = Number(bet.payout || 0), wasSettled = bet.status !== 'PENDING';
    bet.selections.forEach((s) => (s.status = legStatus(s)));
    const live = bet.selections.filter((s) => s.status !== 'VOID');
    const odds = live.reduce((a, s) => a * s.odds / 1000, 1);
    bet.odds = Math.round(odds * 1000);
    const stake = Number(bet.stake.amount);
    bet.potentialPayout = { amount: String(Math.floor(stake * odds)), currency: bet.stake.currency };
    let status = 'PENDING', payout = null;
    if (!live.length) { status = 'REFUNDED'; payout = stake; }
    else if (live.some((s) => s.status === 'LOST')) { status = 'LOST'; payout = 0; }
    else if (live.every((s) => s.status === 'WON')) { status = 'WON'; payout = Math.floor(stake * odds); }
    bet.status = status;
    bet.payout = payout == null ? null : { amount: String(payout), currency: bet.stake.currency };
    if (status !== 'PENDING' && !wasSettled) {
      /* время расчёта: проигрыш — первый проигравший исход, иначе последний рассчитанный */
      const at = (s) => { const m = S.matches.find((x) => x.id === s.matchId); return m ? ts((m.settled && m.settled.at) || (m.cancelled && m.cancelled.at) || m.startTime) : 0; };
      const last = status === 'LOST' ? Math.min(...bet.selections.filter((s) => s.status === 'LOST').map(at)) : Math.max(...bet.selections.filter((s) => s.status !== 'PENDING').map(at));
      bet.settledAt = iso(quiet ? Math.min(Date.now(), last) : Date.now());
    }
    if (status === 'PENDING') bet.settledAt = null;
    return { delta: (payout || 0) - (wasSettled ? before : 0), wasSettled };
  }

  /* ---------- игрок этого браузера ---------- */
  const LS = { user: 'tilt:user', kyc: 'tilt:kyc', pays: 'tilt:payments', demo: 'tilt:balance', usdt: 'tilt:balance:USDT' };
  function me() {
    const u = api.store.get(LS.user, null), kyc = api.store.get(LS.kyc, null), pays = api.store.get(LS.pays, null);
    if (!u && !kyc && !(Array.isArray(pays) && pays.length)) return null;
    if (!S.me) S.me = { riskFlag: false, blocked: false, note: '', createdAt: (u && u.since) || iso(Date.now() - 2 * D) };
    const k = kyc || { status: 'NONE', level: 0, documents: [] };
    return {
      id: 'me', isCurrent: true, login: (u && u.login) || 'player', email: (u && (u.mail || u.email)) || '—', createdAt: S.me.createdAt, lastSeenAt: iso(Date.now()),
      country: k.country || '', fullName: k.fullName || '', birthDate: k.birthDate || '', contact: k.contact || '', riskFlag: S.me.riskFlag, blocked: S.me.blocked, note: S.me.note,
      kyc: { status: k.status || 'NONE', level: k.level || 0, docType: k.docType, submittedAt: k.submittedAt, reviewedAt: k.reviewedAt, reason: k.reason },
      balances: { DEMO: String(Math.round(Number(api.store.get(LS.demo, 10000)) * 100)), USDT: String(Number(api.store.get(LS.usdt, '0')) || 0) },
    };
  }
  const allUsers = () => { const m = me(); return m ? [m, ...S.users] : S.users.slice(); };
  const userById = (id) => (id === 'me' ? me() : S.users.find((u) => u.id === id));
  function setBalance(u, cur, minor) {
    if (u.id === 'me') {
      if (cur === 'DEMO') api.store.set(LS.demo, Math.round(minor / 100));
      else api.store.set(LS.usdt, String(minor));
    } else u.balances[cur] = String(minor);
  }
  const myPays = () => { const p = api.store.get(LS.pays, []); return Array.isArray(p) ? p.map((x) => ({ ...x, userId: 'me' })) : []; };
  const allPays = () => [...myPays(), ...S.payments];
  function updateMyPay(id, patch) {
    const p = api.store.get(LS.pays, []);
    const i = p.findIndex((x) => x.id === id); if (i < 0) return null;
    p[i] = { ...p[i], ...patch, updatedAt: iso(Date.now()) }; api.store.set(LS.pays, p); return p[i];
  }

  /* ---------- выдача наружу ---------- */
  const team = (id) => { const t = S.teams.find((x) => x.id === id); return t ? { id: t.id, name: t.name, short: t.short, logo: t.logo, mono: t.mono } : { id, name: id, short: id }; };
  const tour = (id) => { const t = S.tournaments.find((x) => x.id === id); return t ? { id: t.id, name: t.name } : { id, name: '—' }; };
  function matchOut(m) {
    const bets = S.bets.filter((b) => b.selections.some((s) => s.matchId === m.id));
    const risk = {};
    m.markets.forEach((mk) => mk.outcomes.forEach((o) => (risk[o.id] = { USDT: 0, DEMO: 0, count: 0 })));
    bets.forEach((b) => b.selections.forEach((s) => { if (s.matchId !== m.id || !risk[s.outcomeId]) return; risk[s.outcomeId].count++; if (b.status === 'PENDING') risk[s.outcomeId][b.stake.currency] += Number(b.potentialPayout.amount); }));
    const pending = bets.filter((b) => b.status === 'PENDING').length;
    return {
      id: m.id, game: m.game, tournament: tour(m.tournamentId), stage: m.stage, team1: team(m.team1Id), team2: team(m.team2Id), startTime: m.startTime, status: m.status, bestOf: m.bestOf,
      top: m.top, visible: m.visible, streamUrl: m.streamUrl, score: m.score, source: m.source, apiId: m.apiId, settled: m.settled, cancelled: m.cancelled,
      needsSettle: m.status === 'FINISHED' && !m.settled, settleIncomplete: !!m.settleIncomplete, resultAlarm: m.resultAlarm || null, actualStartTime: m.actualStart || null,
      markets: m.markets.map((mk) => ({ id: mk.id, type: mk.type, map: mk.map, open: mk.open, outcomes: mk.outcomes.map((o) => ({ id: o.id, side: o.side, odds: o.odds, apiOdds: o.apiOdds, manual: o.manual, open: o.open,
        risk: { USDT: String(risk[o.id].USDT), DEMO: String(risk[o.id].DEMO) }, bets: risk[o.id].count })) })),
      betsCount: bets.length, pendingBets: pending,
    };
  }
  function betOut(b) {
    const u = userById(b.userId);
    return { ...b, user: u ? { id: u.id, login: u.login } : { id: b.userId, login: '—' },
      selections: b.selections.map((s, i) => { const m = S.matches.find((x) => x.id === s.matchId) || {}; return { ...s, selectionId: b.id + ':' + i, late: !!(m.actualStart && ts(b.createdAt) >= ts(m.actualStart)), game:m.game, team1: team(m.team1Id).name, team2: team(m.team2Id).name, tournament: tour(m.tournamentId).name }; }) };
  }
  function userStats(u) {
    const bets = S.bets.filter((b) => b.userId === u.id);
    const usdt = bets.filter((b) => b.stake.currency === 'USDT');
    const turn = usdt.reduce((a, b) => a + Number(b.stake.amount), 0);
    const won = usdt.reduce((a, b) => a + Number((b.payout && b.payout.amount) || 0), 0);
    const settledStake = usdt.filter((b) => b.status !== 'PENDING').reduce((a, b) => a + Number(b.stake.amount), 0);
    const pays = allPays().filter((p) => p.userId === u.id);
    const dep = pays.filter((p) => p.type === 'deposit' && p.status === 'CREDITED').reduce((a, p) => a + Number(p.credited.amount), 0);
    const wd = pays.filter((p) => p.type === 'withdrawal' && p.status === 'COMPLETED').reduce((a, p) => a + Number(p.amount.amount), 0);
    return { betsCount: bets.length, turnoverUSDT: String(turn), playerNetUSDT: String(won - settledStake), depositsUSDT: String(dep), withdrawalsUSDT: String(wd), completedWithdrawals: pays.filter((p) => p.type === 'withdrawal' && p.status === 'COMPLETED').length };
  }
  function userOut(u) {
    const s = userStats(u);
    return { id: u.id, login: u.login, email: u.email, createdAt: u.createdAt, lastSeenAt: u.lastSeenAt, country: u.country, isCurrent: !!u.isCurrent,
      kyc: { status: u.kyc.status, level: u.kyc.level }, balances: [{ currency: 'DEMO', amount: u.balances.DEMO }, { currency: 'USDT', amount: u.balances.USDT }],
      riskFlag: u.riskFlag, blocked: u.blocked, betsCount: s.betsCount, turnoverUSDT: s.turnoverUSDT };
  }

  /* ---------- документы KYC: образцы рисуем в SVG ---------- */
  const xe = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const svgUrl = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  function docSvg(kind, u, flaw) {
    const [sur, first, patr] = (u.fullName || 'Иванов Иван Иванович').split(' ');
    const bd = (u.birthDate || '2000-01-01').split('-').reverse().join('.');
    const no = (u.id.replace(/\D/g, '') + '4512').slice(0, 4) + ' ' + String(Number(u.id.replace(/\D/g, '') || 7) * 7919).padStart(6, '0').slice(-6);
    const blur = flaw === 'blur' ? '<filter id="bl"><feGaussianBlur stdDeviation="2.6"/></filter>' : '';
    const F = 'font-family="Arial, Helvetica, sans-serif"';
    const stamp = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})" opacity=".55"><rect x="-190" y="-38" width="380" height="76" fill="none" stroke="#C8312A" stroke-width="6"/><text x="0" y="17" text-anchor="middle" ${F} font-size="50" font-weight="900" fill="#C8312A" letter-spacing="6">ОБРАЗЕЦ</text></g>`;
    let inner = '', w = 680, h = 460;
    const guil = '<pattern id="g" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M0 13c6.5-9 13-9 19.5 0S26 22 26 13" fill="none" stroke="#B9C4C0" stroke-width=".8"/></pattern>';
    if (kind === 'SELFIE') {
      w = 520; h = 640;
      inner = `<rect width="${w}" height="${h}" fill="#4B4F52"/><rect y="420" width="${w}" height="220" fill="#3A3D40"/>
        <circle cx="260" cy="230" r="92" fill="#D9C2A7"/><path d="M168 220c0-70 40-112 92-112s92 42 92 112c-12-38-44-60-92-60s-80 22-92 60z" fill="#2B2420"/>
        <circle cx="228" cy="236" r="7" fill="#2B2420"/><circle cx="292" cy="236" r="7" fill="#2B2420"/><path d="M236 282q24 16 48 0" stroke="#8A5A44" stroke-width="5" fill="none" stroke-linecap="round"/>
        <path d="M80 640c10-150 90-210 180-210s170 60 180 210z" fill="#2F5B7A"/>
        <g transform="translate(300 430) rotate(-8)"><rect width="190" height="130" fill="#E9E4D8" stroke="#8C887F" stroke-width="2"/><rect x="12" y="16" width="52" height="66" fill="#B9B5AD"/><rect x="76" y="20" width="96" height="9" fill="#8C887F"/><rect x="76" y="38" width="80" height="9" fill="#8C887F"/><rect x="76" y="56" width="90" height="9" fill="#8C887F"/><rect x="12" y="98" width="166" height="7" fill="#B9B5AD"/></g>
        <path d="M290 560c20-30 40-60 70-70l40 10c-20 30-50 60-80 80z" fill="#D9C2A7"/>
        <text x="24" y="44" ${F} font-size="20" font-weight="700" fill="#F3F0EA">Селфи с документом</text>
        ${stamp(260, 560, -14)}`;
    } else if (kind === 'ID_BACK') {
      inner = `<rect width="${w}" height="${h}" rx="18" fill="#E4E9E6"/><rect width="${w}" height="${h}" rx="18" fill="url(#g)"/>
        <text x="40" y="66" ${F} font-size="22" font-weight="700" fill="#2B3A36">Место жительства</text>
        <rect x="40" y="90" width="420" height="12" fill="#55625E"/><rect x="40" y="116" width="360" height="12" fill="#55625E"/><rect x="40" y="142" width="300" height="12" fill="#55625E"/>
        <text x="40" y="210" ${F} font-size="18" fill="#2B3A36">Выдан: ${xe(bd.slice(0, 6))}20${String(Number(bd.slice(-2)) + 18).padStart(2, '0').slice(-2)}</text>
        <g fill="#1F2B28">${Array.from({ length: 46 }, (_, i) => `<rect x="${40 + i * 13}" y="250" width="${(i * 7) % 3 + 2}" height="70"/>`).join('')}</g>
        <text x="40" y="380" ${F} font-size="22" font-family="monospace" fill="#1F2B28">IDXXX${xe(no.replace(' ', ''))}&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</text>
        <text x="40" y="414" font-size="22" font-family="monospace" fill="#1F2B28">${xe(bd.replace(/\./g, '').slice(-6))}0M3012316XXX&lt;&lt;&lt;&lt;&lt;&lt;</text>
        ${stamp(440, 240, -16)}`;
    } else {
      const isId = u.kyc && u.kyc.docType === 'ID_CARD';
      inner = `<rect width="${w}" height="${h}" rx="${isId ? 18 : 6}" fill="#EDE6D6"/><rect width="${w}" height="${h}" rx="${isId ? 18 : 6}" fill="url(#g)"/>
        <rect x="0" y="0" width="${w}" height="64" fill="#7B2D2A"/><text x="30" y="42" ${F} font-size="26" font-weight="900" fill="#F3F0EA" letter-spacing="3">${isId ? 'ID-КАРТА' : 'ПАСПОРТ'}, ${isId ? 'IDENTITY CARD' : 'PASSPORT'}</text>
        <rect x="30" y="92" width="170" height="216" fill="#C9C2B4"/><circle cx="115" cy="170" r="44" fill="#9C9486"/><path d="M48 308c6-60 32-86 67-86s61 26 67 86z" fill="#9C9486"/>
        <g ${F} fill="#2B2420"><text x="230" y="110" font-size="15" fill="#6E665A">Фамилия / Surname</text><text x="230" y="136" font-size="26" font-weight="700">${xe((sur || '').toUpperCase())}</text>
        <text x="230" y="170" font-size="15" fill="#6E665A">Имя, отчество / Given names</text><text x="230" y="196" font-size="24" font-weight="700">${xe(((first || '') + ' ' + (patr || '')).toUpperCase())}</text>
        <text x="230" y="230" font-size="15" fill="#6E665A">Дата рождения / Date of birth</text><text x="230" y="254" font-size="22" font-weight="700">${xe(bd)}</text>
        <text x="460" y="230" font-size="15" fill="#6E665A">Гражданство</text><text x="460" y="254" font-size="20" font-weight="700">${xe(u.country || '—')}</text>
        <text x="230" y="288" font-size="15" fill="#6E665A">Номер / No.</text><text x="230" y="312" font-size="22" font-weight="700">${xe(no)}</text></g>
        <path d="M470 300c20-26 40 10 60-8s26-20 50 6" stroke="#22304F" stroke-width="3" fill="none"/>
        <rect x="0" y="352" width="${w}" height="108" fill="#E3DACA"/>
        <text x="30" y="396" font-size="24" font-family="monospace" fill="#2B2420">P&lt;XXX${xe((sur || '').slice(0, 8).toUpperCase())}&lt;&lt;${'&lt;'.repeat(18)}</text>
        <text x="30" y="432" font-size="24" font-family="monospace" fill="#2B2420">${xe(no.replace(' ', ''))}XXX${xe(bd.replace(/\./g, '').slice(-6))}M${'&lt;'.repeat(16)}</text>
        ${stamp(440, 170, -18)}`;
    }
    const rot = flaw === 'rotate' && kind !== 'SELFIE';
    const body = `<g${blur ? ' filter="url(#bl)"' : ''}>${inner}</g>`;
    const svg = rot
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="${h}" height="${w}" viewBox="0 0 ${h} ${w}"><defs>${guil}${blur}</defs><g transform="translate(${h} 0) rotate(90)">${body}</g></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${guil}${blur}</defs>${body}</svg>`;
    return svgUrl(svg);
  }
  function kycDocs(u) {
    if (u.id === 'me') {
      const k = api.store.get(LS.kyc, {}) || {};
      return (k.documents || []).map((d) => ({ id: d.id, kind: d.kind, name: d.name, size: d.size, uploadedAt: d.uploadedAt, previewUrl: d.dataUrl || d.previewUrl || docSvg(d.kind, u, null) }));
    }
    const kinds = u.kyc.docType === 'ID_CARD' ? ['ID_FRONT', 'ID_BACK', 'SELFIE'] : ['ID_FRONT', 'SELFIE'];
    return kinds.map((kind, i) => ({ id: u.id + '-' + kind.toLowerCase(), kind, name: (kind === 'SELFIE' ? 'selfie' : 'document_' + (i + 1)) + '.jpg', size: 380000 + i * 91000 + Number(u.id.replace(/\D/g, '') || 0) * 17, uploadedAt: u.kyc.submittedAt, previewUrl: docSvg(kind, u, u.kyc.flaw) }));
  }
  const age = (bd) => { if (!bd) return null; const b = new Date(bd), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a; };

  /* ---------- маршруты ---------- */
  const P = '/api/admin';
  function reg(method, path, fn) {
    api.route(method, P + path, (ctx) => {
      if (!S) { S = load(); if (!S.settings.xday) S.settings.xday = DEFAULT_SETTINGS().xday; xdayRisk(); }   // xdayRisk заодно пишет настройки витрине: после пересева они не разъедутся
      if (FAIL && method === 'GET' && path.includes(FAIL)) api.fail('INTERNAL', 'Сервер не ответил. Попробуй ещё раз');
      const out = fn(ctx);
      if (method !== 'GET') save();
      if (EMPTY && method === 'GET' && path.includes(EMPTY) && out && Array.isArray(out.items)) return { ...out, items: [] };
      return out;
    });
  }
  const need = (v, field, msg) => { if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) api.fail('VALIDATION', msg, field); };
  const page = (list, q) => { const lim = Math.min(Number(q.limit) || 50, 200), off = Number(q.cursor) || 0; const items = list.slice(off, off + lim); return { items, nextCursor: off + lim < list.length ? String(off + lim) : null, total: list.length }; };
  const low = (s) => String(s || '').toLowerCase();

  /* обзор */
  /* экспресс дня: засеянные ставки других игроков плюс USDT-ставки с витрины в этом браузере (tilt:bets) */
  function xdayRisk() {
    const X = S.settings.xday, boost = 1 + Number(X.boostPercent) / 100;
    let mine = [];
    try { mine = (JSON.parse(localStorage.getItem('tilt:bets') || '[]') || []).filter((b) => b.xd && b.cur === 'USDT'); } catch (e) { /* пусто */ }
    /* засеянные 37 ставок считаем по кэфу 4.16; свои — по кэфу, с которым каждая принята (как в чеке: до сотых, потом надбавка) */
    const kOf = (b) => +(+b.legs.reduce((a, l) => a * l.odds, 1).toFixed(2) * (+b.boost || 1)).toFixed(2);
    const last = mine[0], k = last ? kOf(last) : +(4.16 * boost).toFixed(2);
    const bets = 37 + mine.length, stake = 124050 + mine.reduce((a, b) => a + Math.round(b.amount * 100), 0);
    const payout = Math.round(124050 * 4.16 * boost) + mine.reduce((a, b) => a + Math.round(b.amount * 100 * kOf(b)), 0);
    const full = payout >= Number(X.maxPayoutUSDT);
    try { localStorage.setItem('tilt:xday', JSON.stringify({ ...X, full })); } catch (e) { /* витрина возьмёт значения по умолчанию */ }
    return { enabled: !!X.enabled, full, boostPercent: Number(X.boostPercent), legs: last ? last.legs.map((l) => l.t) : ['Победа FaZe', 'Победа Falcons', 'Победа G2'], odds: k.toFixed(2),
      bets, stake: { amount: String(stake), currency: 'USDT' }, payout: { amount: String(payout), currency: 'USDT' },
      maxStake: { amount: String(X.maxStakeUSDT), currency: 'USDT' }, maxPayout: { amount: String(X.maxPayoutUSDT), currency: 'USDT' } };
  }
  reg('POST', '/xday', ({ body }) => {
    const on = !!(body && body.enabled);
    if (on !== !!S.settings.xday.enabled) audit('settings.update', 'settings', 'settings', 'xday.enabled: ' + S.settings.xday.enabled, String(on));
    S.settings.xday.enabled = on;
    return xdayRisk();
  });
  reg('GET', '/overview', ({ query }) => {
    const period = ['day', 'week', 'month'].includes(query.period) ? query.period : 'day';
    const now = Date.now(), span = period === 'month' ? 30 * D : period === 'week' ? 7 * D : D;
    const win = (a, b) => {
      const inW = (t) => { const x = ts(t); return x >= a && x < b; };
      const bets = S.bets.filter((x) => inW(x.createdAt));
      const usdt = bets.filter((x) => x.stake.currency === 'USDT');
      const settled = S.bets.filter((x) => x.stake.currency === 'USDT' && x.settledAt && inW(x.settledAt));
      const st = settled.reduce((s, x) => s + Number(x.stake.amount), 0), po = settled.reduce((s, x) => s + Number((x.payout && x.payout.amount) || 0), 0);
      const pays = allPays();
      const dep = pays.filter((p) => p.type === 'deposit' && p.status === 'CREDITED' && inW(p.createdAt));
      const wd = pays.filter((p) => p.type === 'withdrawal' && p.status === 'COMPLETED' && inW(p.updatedAt || p.createdAt));
      return {
        turnover: usdt.reduce((s, x) => s + Number(x.stake.amount), 0), demoTurnover: bets.filter((x) => x.stake.currency === 'DEMO').reduce((s, x) => s + Number(x.stake.amount), 0),
        bets: bets.length, ggr: st - po, settledStake: st, active: new Set(bets.map((x) => x.userId)).size,
        deposits: dep.reduce((s, p) => s + Number(p.credited.amount), 0), depositsCount: dep.length,
        withdrawals: wd.reduce((s, p) => s + Number(p.amount.amount), 0), withdrawalsCount: wd.length,
      };
    };
    const cur = win(now - span, now), prev = win(now - 2 * span, now - span);
    const n = period === 'day' ? 24 : period === 'week' ? 7 : 30, step = span / n;
    const series = Array.from({ length: n }, (_, i) => { const a = now - span + i * step, w = win(a, a + step); return { at: iso(a), turnover: String(w.turnover), ggr: String(w.ggr) }; });
    const M = (v) => ({ amount: String(v), currency: 'USDT' });
    const pack = (w) => ({ turnover: M(w.turnover), ggr: M(w.ggr), activePlayers: w.active, deposits: { ...M(w.deposits), count: w.depositsCount }, withdrawals: { ...M(w.withdrawals), count: w.withdrawalsCount }, bets: w.bets });
    const kycQ = allUsers().filter((u) => u.kyc.status === 'PENDING');
    const wdQ = allPays().filter((p) => p.type === 'withdrawal' && p.status === 'REQUESTED');
    return {
      period, from: iso(now - span), to: iso(now), ...pack(cur), demoTurnover: { amount: String(cur.demoTurnover), currency: 'DEMO' },
      marginActual: cur.settledStake ? Math.round((cur.ggr / cur.settledStake) * 1000) / 10 : null, prev: pack(prev), series,
      queues: { kyc: { count: kycQ.length, oldestAt: kycQ.map((u) => u.kyc.submittedAt).sort()[0] || null }, withdrawals: { count: wdQ.length, amount: M(wdQ.reduce((s, p) => s + Number(p.amount.amount), 0)), oldestAt: wdQ.map((p) => p.createdAt).sort()[0] || null } },
      providers: S.providers.filter((p) => p.configured && p.monthBudget).map((p) => ({ name: p.name, title: p.title, kind: p.kind, monthUsed: p.monthUsed, monthBudget: p.monthBudget, unit: p.unit, lastError: p.lastError })),
      workerErrors: S.workerErrors.slice(0, 6),
      matchesNeedSettle: S.matches.filter((m) => m.status === 'FINISHED' && !m.settled).length,
      unmatched: S.unmatched.length,
      invalidWebhooks: S.invalidWebhooks || { count: 0, lastAt: null },
      settleIncomplete: S.matches.filter((m) => m.settleIncomplete).length,
      resultAlarms: S.matches.filter((m) => m.resultAlarm).length,
      withdrawalAlarms: allPays().filter((p) => p.type === 'withdrawal' && p.alarm).length, // сверх контракта: тревоги выводов на обзоре
      xday: xdayRisk(),   // сверх контракта: все ставят один билет, админ видит, сколько отдадим, если он зайдёт
    };
  });

  /* матчи */
  reg('GET', '/matches', ({ query }) => {
    let list = S.matches.slice();
    const facets = { all: list.length, SCHEDULED: 0, LIVE: 0, NEED_SETTLE: 0, ALARM: 0, FINISHED: 0, CANCELLED: 0, HIDDEN: 0 };
    list.forEach((m) => { facets[m.status]++; if (m.status === 'FINISHED' && !m.settled) facets.NEED_SETTLE++; if (m.settleIncomplete || m.resultAlarm) facets.ALARM++; if (!m.visible) facets.HIDDEN++; });
    if (query.game) list = list.filter((m) => m.game === query.game);
    if (query.status === 'NEED_SETTLE') list = list.filter((m) => m.status === 'FINISHED' && !m.settled);
    else if (query.status === 'HIDDEN') list = list.filter((m) => !m.visible);
    else if (query.status === 'ALARM') list = list.filter((m) => m.settleIncomplete || m.resultAlarm);
    else if (query.status) list = list.filter((m) => m.status === query.status);
    if (query.source) list = list.filter((m) => m.source === query.source);
    if (query.q) { const q = low(query.q); list = list.filter((m) => { const a = team(m.team1Id), b = team(m.team2Id); return [a.name, a.short, b.name, b.short, tour(m.tournamentId).name, m.id, m.apiId].some((x) => low(x).includes(q)); }); }
    const rank = { LIVE: 0, SCHEDULED: 1, FINISHED: 2, CANCELLED: 3 };
    list.sort((a, b) => {
      const na = a.status === 'FINISHED' && !a.settled, nb = b.status === 'FINISHED' && !b.settled;
      if (na !== nb) return na ? -1 : 1;
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return a.status === 'SCHEDULED' ? ts(a.startTime) - ts(b.startTime) : ts(b.startTime) - ts(a.startTime);
    });
    return { items: list.map(matchOut), nextCursor: null, facets };
  });
  reg('POST', '/matches', ({ body }) => {
    const b = body || {};
    need(b.game, 'game', 'Выбери игру');
    if (!b.tournamentId && !String(b.tournamentName || '').trim()) api.fail('VALIDATION', 'Выбери турнир или впиши новый', 'tournament');
    const tid = (x, f) => { if (x && x.id) return x.id; const name = String((x && x.name) || '').trim(); if (!name) api.fail('VALIDATION', 'Укажи команду', f);
      let t = S.teams.find((y) => low(y.name) === low(name)); if (!t) { t = { id: 'tm' + (S.seq++), name, short: String(x.short || name).slice(0, 12), logo: null, mono: String(x.short || name).replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 2).toUpperCase(), games: [b.game], aliases: [] }; S.teams.push(t); } return t.id; };
    const t1 = tid(b.team1, 'team1'), t2 = tid(b.team2, 'team2');
    if (t1 === t2) api.fail('VALIDATION', 'Команды должны быть разными', 'team2');
    need(b.startTime, 'startTime', 'Укажи время начала');
    if (ts(b.startTime) < Date.now() - 5 * MIN) api.fail('VALIDATION', 'Время начала уже прошло', 'startTime');
    if (![1, 2, 3, 5].includes(Number(b.bestOf))) api.fail('VALIDATION', 'Формат серии: BO1, BO3 или BO5', 'bestOf');
    const mkts = Array.isArray(b.markets) ? b.markets : [];
    if (!mkts.some((x) => x.type === 'MATCH_WINNER')) api.fail('VALIDATION', 'Нужен рынок «Победа в матче»', 'markets');
    mkts.forEach((x) => { if (!(x.odds1 >= 1010 && x.odds2 >= 1010)) api.fail('VALIDATION', 'Коэффициент от 1.01', 'markets'); });
    let tournamentId = b.tournamentId;
    if (!tournamentId) { const t = { id: 'tr' + (S.seq++), game: b.game, name: String(b.tournamentName).trim() }; S.tournaments.push(t); tournamentId = t.id; }
    const id = 'm' + (2000 + S.seq++);
    const m = { id, game: b.game, tournamentId, stage: b.stage || '', team1Id: t1, team2Id: t2, startTime: iso(ts(b.startTime)), status: 'SCHEDULED', bestOf: Number(b.bestOf), top: !!b.top, visible: true,
      streamUrl: b.streamUrl || '', source: 'manual', apiId: 'manual:' + id, score: null, settled: null, cancelled: null,
      markets: mkts.map((x) => { const mid = id + (x.type === 'MATCH_WINNER' ? '-mw' : '-m' + x.map); return { id: mid, type: x.type, map: x.map || null, open: true, outcomes: [
        { id: mid + '-1', side: 'TEAM1', odds: Number(x.odds1), apiOdds: Number(x.odds1), manual: false, open: true }, { id: mid + '-2', side: 'TEAM2', odds: Number(x.odds2), apiOdds: Number(x.odds2), manual: false, open: true }] }; }) };
    S.matches.push(m);
    audit('match.create', 'match', id, null, `${team(t1).name} — ${team(t2).name}, BO${m.bestOf}`);
    return matchOut(m);
  });
  const findMatch = (id) => S.matches.find((m) => m.id === id) || api.fail('NOT_FOUND', 'Матч не найден');
  reg('PATCH', '/matches/:id', ({ params, body }) => {
    const m = findMatch(params.id), b = body || {};
    if ('visible' in b) { audit('match.hide', 'match', m.id, m.visible ? 'виден' : 'скрыт', b.visible ? 'виден' : 'скрыт'); m.visible = !!b.visible; }
    if ('top' in b) { audit('match.top', 'match', m.id, m.top ? 'да' : 'нет', b.top ? 'да' : 'нет'); m.top = !!b.top; }
    if ('streamUrl' in b) {
      const u = String(b.streamUrl || '').trim();
      if (u && !/^https:\/\/\S+\.\S+/.test(u)) api.fail('VALIDATION', 'Ссылка должна начинаться с https://', 'streamUrl');
      audit('match.stream', 'match', m.id, m.streamUrl || '—', u || '—'); m.streamUrl = u;
    }
    if ('startTime' in b) { audit('match.time', 'match', m.id, m.startTime, b.startTime); m.startTime = iso(ts(b.startTime)); }
    if ('bestOf' in b) m.bestOf = Number(b.bestOf);
    if (b.status === 'LIVE') { audit('match.live', 'match', m.id, m.status, 'LIVE'); m.status = 'LIVE'; }
    return matchOut(m);
  });
  reg('POST', '/matches/:id/settle', ({ params, body }) => {
    const m = findMatch(params.id), b = body || {};
    if (m.status === 'CANCELLED') api.fail('CONFLICT', 'Матч отменён, его нельзя рассчитать');
    if (m.status === 'SCHEDULED') api.fail('CONFLICT', 'Матч ещё не начался');
    if (!['TEAM1', 'TEAM2'].includes(b.winnerSide)) api.fail('VALIDATION', 'Выбери победителя матча', 'winnerSide');
    const maps = (b.maps || []).filter((x) => x && x.winner);
    const w1 = maps.filter((x) => x.winner === 'TEAM1').length, w2 = maps.filter((x) => x.winner === 'TEAM2').length;
    if (maps.length && ((b.winnerSide === 'TEAM1' && w1 <= w2) || (b.winnerSide === 'TEAM2' && w2 <= w1))) api.fail('VALIDATION', 'Победитель по картам не совпадает с победителем матча', 'maps');
    const prev = m.settled;
    const n = prev ? (prev.n || 1) + 1 : 1;
    m.settled = { winnerSide: b.winnerSide, maps, comment: String(b.comment || ''), at: iso(Date.now()), by: ADMIN, n };
    m.status = 'FINISHED'; m.settleIncomplete = false; m.resultAlarm = null; // ручной расчёт снимает обе тревоги
    if (maps.length) m.score = { team1: w1, team2: w2 };
    m.markets.forEach((mk) => (mk.open = false));
    let settled = 0, adjustments = 0, paid = { USDT: 0, DEMO: 0 };
    S.bets.filter((x) => x.selections.some((s) => s.matchId === m.id)).forEach((bet) => {
      const was = bet.status;
      const r = recalcBet(bet);
      if (r.delta) {
        const u = userById(bet.userId);
        if (u) setBalance(u, bet.stake.currency, Math.max(0, Number(u.balances[bet.stake.currency]) + r.delta));
        paid[bet.stake.currency] += r.delta;
        if (prev && r.wasSettled) { adjustments++; S.adjustments.push({ id: 'adj' + (S.seq++), userId: bet.userId, currency: bet.stake.currency, amount: String(r.delta), reason: 'Перерасчёт матча ' + m.id, key: `bet:${bet.id}:resettle:${n}`, at: iso(Date.now()), by: ADMIN }); }
      }
      if (was !== bet.status) settled++;
    });
    audit(prev ? 'match.resettle' : 'match.settle', 'match', m.id, prev ? 'победа ' + (prev.winnerSide === 'TEAM1' ? 'П1' : 'П2') : '—', 'победа ' + (b.winnerSide === 'TEAM1' ? 'П1' : 'П2') + (b.comment ? ` (${b.comment})` : ''));
    return { match: matchOut(m), settled, adjustments, paid: { USDT: String(paid.USDT), DEMO: String(paid.DEMO) }, resettle: !!prev, settleIncomplete: false };
  });
  reg('POST', '/matches/:id/cancel', ({ params, body }) => {
    const m = findMatch(params.id), reason = String((body && body.reason) || '').trim();
    if (!reason) api.fail('VALIDATION', 'Напиши причину отмены', 'reason');
    if (m.status === 'CANCELLED') api.fail('CONFLICT', 'Матч уже отменён');
    if (m.settled) api.fail('CONFLICT', 'Матч уже рассчитан. Сначала перерасчёт, отмена после расчёта не делается');
    const before = m.status;
    m.status = 'CANCELLED'; m.cancelled = { reason, at: iso(Date.now()) }; m.markets.forEach((mk) => (mk.open = false));
    let refunded = 0; const sum = { USDT: 0, DEMO: 0 };
    S.bets.filter((x) => x.selections.some((s) => s.matchId === m.id)).forEach((bet) => {
      const r = recalcBet(bet);
      if (bet.status === 'REFUNDED') { refunded++; sum[bet.stake.currency] += Number(bet.stake.amount); }
      if (r.delta) { const u = userById(bet.userId); if (u) setBalance(u, bet.stake.currency, Number(u.balances[bet.stake.currency]) + r.delta); }
    });
    audit('match.cancel', 'match', m.id, before, 'CANCELLED: ' + reason);
    return { match: matchOut(m), refunded, refundedSum: { USDT: String(sum.USDT), DEMO: String(sum.DEMO) } };
  });
  reg('PATCH', '/outcomes/:id', ({ params, body }) => {
    let o = null, m = null;
    S.matches.some((mm) => mm.markets.some((mk) => mk.outcomes.some((x) => (x.id === params.id ? ((o = x), (m = mm), true) : false))));
    if (!o) api.fail('NOT_FOUND', 'Исход не найден');
    const b = body || {}, before = (o.odds / 1000).toFixed(2) + (o.manual ? ' (вручную)' : '');
    if (b.manual === false) { o.manual = false; o.odds = o.apiOdds; audit('outcome.reset', 'outcome', o.id, before, (o.odds / 1000).toFixed(2) + ' (из API)', { matchId: m.id }); }
    if (b.odds != null) {
      const v = Math.round(Number(b.odds));
      if (!(v >= 1010 && v <= 100000)) api.fail('VALIDATION', 'Коэффициент от 1.01 до 100', 'odds');
      o.odds = v; o.manual = m.source !== 'manual'; if (m.source === 'manual') o.apiOdds = v;
      audit('outcome.odds', 'outcome', o.id, before, (v / 1000).toFixed(2) + (o.manual ? ' (вручную)' : ''), { matchId: m.id });
    }
    if ('open' in b) o.open = !!b.open;
    return { ...o, matchId: m.id };
  });
  reg('GET', '/tournaments', ({ query }) => ({ items: S.tournaments.filter((t) => !query.game || t.game === query.game), nextCursor: null }));
  reg('POST', '/tournaments', ({ body }) => { const name = String((body && body.name) || '').trim(); need(name, 'name', 'Впиши название турнира'); const t = { id: 'tr' + (S.seq++), game: body.game, name }; S.tournaments.push(t); audit('tournament.create', 'tournament', t.id, null, name); return t; });
  reg('GET', '/teams', ({ query }) => {
    const q = low(query.q);
    const items = S.teams.filter((t) => (!query.game || t.games.includes(query.game)) && (!q || [t.name, t.short, ...t.aliases].some((x) => low(x).includes(q))));
    return { items, nextCursor: null };
  });
  reg('POST', '/teams', ({ body }) => { const b = body || {}; const name = String(b.name || '').trim(); need(name, 'name', 'Впиши название команды');
    if (S.teams.some((t) => low(t.name) === low(name))) api.fail('CONFLICT', 'Такая команда уже есть в справочнике', 'name');
    const t = { id: 'tm' + (S.seq++), name, short: String(b.short || name).slice(0, 12), logo: null, mono: String(b.short || name).replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 2).toUpperCase(), games: [b.game].filter(Boolean), aliases: b.aliases || [] };
    S.teams.push(t); audit('team.create', 'team', t.id, null, name); return t; });

  /* источники */
  reg('GET', '/providers', () => ({ items: S.providers.map((p) => ({ ...p })), nextCursor: null }));
  const findProv = (n) => S.providers.find((p) => p.name === n) || api.fail('NOT_FOUND', 'Нет такого провайдера');
  reg('PATCH', '/providers/:name', ({ params, body }) => {
    const p = findProv(params.name);
    if (!p.configured) api.fail('VALIDATION', 'Сначала добавь ключ: без него провайдер не включится');
    if (p.builtin && body && body.enabled === false && p.kind !== 'stats') api.fail('CONFLICT', 'Встроенный источник выключить нельзя: на нём держатся ручные операции');
    audit('provider.toggle', 'provider', p.name, p.enabled ? 'вкл' : 'выкл', body.enabled ? 'вкл' : 'выкл'); p.enabled = !!body.enabled; return { ...p };
  });
  reg('POST', '/providers/:name/run', ({ params }) => {
    const p = findProv(params.name);
    if (!p.configured) api.fail('VALIDATION', 'Ключ не подключён');
    if (!p.enabled) api.fail('CONFLICT', 'Провайдер выключен. Включи его, чтобы опросить');
    const cost = p.kind === 'odds' ? 12 : 6;
    if (p.monthBudget && p.monthUsed + cost > p.monthBudget) api.fail('LIMIT', `Бюджет месяца почти исчерпан: осталось ${p.monthBudget - p.monthUsed} запросов, опрос стоит ${cost}`);
    if (p.name === 'pandascore' && p.lastError && p.lastError.code === 'RATE_LIMIT' && !p._retried) { p._retried = true; p.lastRunAt = iso(Date.now()); p.monthUsed += 1; audit('provider.run', 'provider', p.name, null, 'ошибка RATE_LIMIT'); api.fail('RATE_LIMIT', 'PandaScore снова ответил 429. Лимит в час ещё не обновился'); }
    p.monthUsed += cost; p.lastRunAt = iso(Date.now()); p.lastError = null;
    const fetched = ri(18, 54), updated = ri(2, 14);
    audit('provider.run', 'provider', p.name, null, `опрос: ${fetched} матчей, обновлено ${updated}`);
    return { provider: { ...p }, fetched, updated, cost };
  });
  reg('GET', '/unmatched', () => {
    const items = S.unmatched.map((u) => {
      const cands = S.matches.filter((m) => m.game === u.game && m.status !== 'CANCELLED' && Math.abs(ts(m.startTime) - ts(u.startTime)) < 24 * H).map((m) => {
        const names = [team(m.team1Id), team(m.team2Id)].map((t) => { const full = S.teams.find((x) => x.id === t.id); return [t.name, t.short, ...((full && full.aliases) || [])].map(low); });
        const hit = [u.team1, u.team2].filter((n) => names.some((ns) => ns.some((x) => x.includes(low(n)) || low(n).includes(x)))).length;
        const dt = Math.abs(ts(m.startTime) - ts(u.startTime));
        return { matchId: m.id, title: `${team(m.team1Id).name} — ${team(m.team2Id).name}`, startTime: m.startTime, tournament: tour(m.tournamentId).name, score: hit * 40 + Math.max(0, 20 - Math.round(dt / (9 * MIN))), timeDiffMin: Math.round(dt / MIN) };
      }).sort((a, b) => b.score - a.score).slice(0, 6);
      return { ...u, candidates: cands };
    });
    return { items, nextCursor: null };
  });
  reg('POST', '/unmatched/:id/link', ({ params, body }) => {
    const u = S.unmatched.find((x) => x.id === params.id) || api.fail('NOT_FOUND', 'Запись уже обработана');
    const m = findMatch(body && body.matchId);
    if (m.game !== u.game) api.fail('VALIDATION', 'Игра матча не совпадает');
    m.statsId = u.externalId;
    [[m.team1Id, u.team1], [m.team2Id, u.team2]].forEach(([id, alias]) => { const t = S.teams.find((x) => x.id === id); if (t && !t.aliases.some((a) => low(a) === low(alias)) && low(t.name) !== low(alias)) t.aliases.push(alias); });
    S.unmatched = S.unmatched.filter((x) => x !== u);
    audit('unmatched.link', 'match', m.id, u.externalId, `${team(m.team1Id).name} — ${team(m.team2Id).name}`);
    return { match: matchOut(m), linked: u.externalId };
  });

  /* ставки */
  reg('GET', '/bets', ({ query }) => {
    let list = S.bets.slice();
    if (query.user) list = list.filter((b) => b.userId === query.user);
    if (query.match) list = list.filter((b) => b.selections.some((s) => s.matchId === query.match));
    if (query.status) list = list.filter((b) => b.status === query.status);
    if (query.currency) list = list.filter((b) => b.stake.currency === query.currency);
    if (query.kind) list = list.filter((b) => b.kind === query.kind);
    if (query.game) list = list.filter((b) => b.selections.some((s) => (S.matches.find((m) => m.id === s.matchId) || {}).game === query.game));
    if (query.minStake) { const v = Number(query.minStake) * 100; list = list.filter((b) => Number(b.stake.amount) >= v); }
    if (query.q) { const q = low(query.q).replace(/^№\s*/, ''); list = list.filter((b) => low(b.id).includes(q) || low((userById(b.userId) || {}).login).includes(q)); }
    const pg = page(list, query);
    const sum = list.reduce((a, b) => { a[b.stake.currency] = (a[b.stake.currency] || 0) + Number(b.stake.amount); return a; }, {});
    return { ...pg, items: pg.items.map(betOut), stakeSum: { USDT: String(sum.USDT || 0), DEMO: String(sum.DEMO || 0) } };
  });

  /* игроки */
  reg('GET', '/users', ({ query }) => {
    let list = allUsers();
    if (query.flag === 'risk') list = list.filter((u) => u.riskFlag);
    if (query.flag === 'blocked') list = list.filter((u) => u.blocked);
    if (query.kyc) list = list.filter((u) => u.kyc.status === query.kyc);
    if (query.q) { const q = low(query.q); list = list.filter((u) => [u.login, u.email, u.id, u.fullName].some((x) => low(x).includes(q))); }
    const pg = page(list, query);
    return { ...pg, items: pg.items.map(userOut) };
  });
  const findUser = (id) => userById(id) || api.fail('NOT_FOUND', 'Игрок не найден');
  reg('GET', '/users/:id', ({ params }) => {
    const u = findUser(params.id);
    return {
      ...userOut(u), note: u.note, fullName: u.fullName, birthDate: u.birthDate, stats: userStats(u),
      kyc: { ...u.kyc, fullName: u.fullName, birthDate: u.birthDate, country: u.country, contact: u.contact || '', documents: u.kyc.status === 'NONE' ? [] : kycDocs(u) },
      bets: S.bets.filter((b) => b.userId === u.id).slice(0, 60).map(betOut),
      payments: allPays().filter((p) => p.userId === u.id),
      adjustments: S.adjustments.filter((a) => a.userId === u.id),
      audit: S.audit.filter((a) => a.entityId === u.id || (a.userId === u.id)).slice(0, 40),
      ...riskOf(u), // устройства и IP, связанные аккаунты, оборот x1, выигрыш за сутки
    };
  });
  reg('PATCH', '/users/:id', ({ params, body }) => {
    const u = findUser(params.id), b = body || {};
    const tgt = u.id === 'me' ? S.me : u;
    if ('blocked' in b) { audit('user.block', 'user', u.id, tgt.blocked ? 'заблокирован' : 'активен', b.blocked ? 'заблокирован' : 'активен', { label: u.login }); tgt.blocked = !!b.blocked; }
    if ('riskFlag' in b) { audit('user.riskFlag', 'user', u.id, tgt.riskFlag ? 'да' : 'нет', b.riskFlag ? 'да' : 'нет', { label: u.login }); tgt.riskFlag = !!b.riskFlag; }
    if ('note' in b) { audit('user.note', 'user', u.id, tgt.note || '—', String(b.note || '—').slice(0, 80), { label: u.login }); tgt.note = String(b.note || ''); }
    return userOut(userById(u.id));
  });
  reg('POST', '/users/:id/adjust', ({ params, body }) => {
    const u = findUser(params.id), b = body || {};
    if (u.id === ADMIN) api.fail('FORBIDDEN', 'Свой счёт корректирует другой админ');
    if (!['USDT', 'DEMO'].includes(b.currency)) api.fail('VALIDATION', 'Выбери счёт', 'currency');
    const amt = Number(b.amount);
    if (!amt || !isFinite(amt)) api.fail('VALIDATION', 'Сумма не может быть нулевой', 'amount');
    if (String(b.reason || '').trim().length < 5) api.fail('VALIDATION', 'Опиши причину: от 5 символов', 'reason');
    need(b.idempotencyKey, 'idempotencyKey', 'Нет ключа повтора');
    const dup = S.adjustments.find((a) => a.key === 'adj:' + b.idempotencyKey);
    if (dup) { if (dup.amount !== String(amt) || dup.currency !== b.currency) api.fail('IDEMPOTENCY_MISMATCH', 'Этот запрос уже был с другой суммой'); return { adjustment: dup, balance: { currency: b.currency, amount: u.balances[b.currency] } }; }
    const cur = Number(u.balances[b.currency]);
    if (cur + amt < 0) api.fail('INSUFFICIENT_FUNDS', `На счёте только ${(cur / 100).toFixed(2)} ${b.currency}, списать больше нельзя`, 'amount');
    setBalance(u, b.currency, cur + amt);
    const a = { id: 'adj' + (S.seq++), userId: u.id, currency: b.currency, amount: String(amt), reason: String(b.reason).trim(), key: 'adj:' + b.idempotencyKey, at: iso(Date.now()), by: ADMIN };
    S.adjustments.unshift(a);
    audit('user.adjust', 'user', u.id, `${(cur / 100).toFixed(2)} ${b.currency}`, `${((cur + amt) / 100).toFixed(2)} ${b.currency}: ${a.reason}`, { label: u.login });
    return { adjustment: a, balance: { currency: b.currency, amount: String(cur + amt) } };
  });

  /* верификация */
  reg('GET', '/kyc', ({ query }) => {
    const status = query.status || 'PENDING';
    let list = allUsers().filter((u) => u.kyc.status === status);
    list.sort((a, b) => (a.isCurrent ? -1 : b.isCurrent ? 1 : status === 'PENDING' ? ts(a.kyc.submittedAt) - ts(b.kyc.submittedAt) : ts(b.kyc.reviewedAt) - ts(a.kyc.reviewedAt)));
    const counts = {}; allUsers().forEach((u) => (counts[u.kyc.status] = (counts[u.kyc.status] || 0) + 1));
    return { items: list.map((u) => ({ userId: u.id, login: u.login, fullName: u.fullName, country: u.country, docType: u.kyc.docType, status: u.kyc.status, submittedAt: u.kyc.submittedAt, reviewedAt: u.kyc.reviewedAt, isCurrent: !!u.isCurrent, riskFlag: u.riskFlag })), nextCursor: null, counts };
  });
  reg('GET', '/kyc/:userId', ({ params }) => {
    const u = findUser(params.userId);
    if (u.kyc.status === 'NONE') api.fail('NOT_FOUND', 'Игрок ещё не отправлял документы');
    const s = userStats(u);
    return { userId: u.id, ...u.kyc, fullName: u.fullName, birthDate: u.birthDate, age: age(u.birthDate), country: u.country, contact: u.contact || '', documents: kycDocs(u),
      user: { id: u.id, login: u.login, email: u.email, createdAt: u.createdAt, isCurrent: !!u.isCurrent, riskFlag: u.riskFlag, blocked: u.blocked, betsCount: s.betsCount, depositsUSDT: s.depositsUSDT } };
  });
  reg('POST', '/kyc/:userId/decision', ({ params, body }) => {
    const u = findUser(params.userId), b = body || {};
    if (u.id === ADMIN) api.fail('FORBIDDEN', 'Свою верификацию проверяет другой админ');
    if (!['approve', 'reject', 'resubmit'].includes(b.decision)) api.fail('VALIDATION', 'Неизвестное решение');
    if (u.kyc.status !== 'PENDING') api.fail('CONFLICT', 'Заявку уже проверили');
    if (b.decision !== 'approve' && !String(b.reason || '').trim()) api.fail('VALIDATION', 'Укажи причину: игрок её увидит', 'reason');
    const status = { approve: 'VERIFIED', reject: 'REJECTED', resubmit: 'RESUBMIT' }[b.decision];
    const patch = { status, reviewedAt: iso(Date.now()), reason: b.decision === 'approve' ? undefined : String(b.reason).trim(), level: b.decision === 'approve' ? (b.level || 2) : 0 };
    if (u.id === 'me') { const k = api.store.get(LS.kyc, {}) || {}; const next = { ...k, ...patch }; if (!next.reason) delete next.reason; api.store.set(LS.kyc, next); }
    else { Object.assign(u.kyc, patch); if (!u.kyc.reason) delete u.kyc.reason; }
    audit('kyc.' + b.decision, 'kyc', u.id, 'PENDING', status + (patch.reason ? ': ' + patch.reason : ''), { label: u.login });
    return { userId: u.id, status, reason: patch.reason || null, reviewedAt: patch.reviewedAt };
  });

  /* платежи */
  function payOut(p) {
    const u = userById(p.userId);
    const o = { ...p, user: u ? { id: u.id, login: u.login, isCurrent: !!u.isCurrent } : { id: p.userId, login: '—' } };
    Object.keys(o).forEach((k) => { if (k[0] === '_') delete o[k]; }); // служебные поля mock наружу не отдаём
    if (p.type === 'withdrawal') {
      const prevDone = allPays().filter((x) => x.userId === p.userId && x.type === 'withdrawal' && x.status === 'COMPLETED' && x.id !== p.id).length;
      o.flags = { firstWithdrawal: prevDone === 0, aboveThreshold: Number(p.amount.amount) > Number(S.settings.withdraw.manualAboveUSDT), riskFlag: !!(u && u.riskFlag) };
      if (u && p.status === 'REQUESTED') { const s = userStats(u); o.player = { kyc: u.kyc.status, createdAt: u.createdAt, ...s, balanceUSDT: u.balances.USDT, recent: allPays().filter((x) => x.userId === u.id && x.id !== p.id).slice(0, 5).map((x) => ({ id: x.id, type: x.type, status: x.status, amount: x.type === 'deposit' ? (x.credited || { amount: x._usd || '0', currency: 'USDT' }) : x.amount, createdAt: x.createdAt, network: x.network, coin: x.coin })) }; }
    } else if (!o.credited && p._usd) o.expected = { amount: p._usd, currency: 'USDT' };
    return o;
  }
  reg('GET', '/payments', ({ query }) => {
    let list = allPays();
    if (query.type) list = list.filter((p) => p.type === query.type);
    if (query.status === 'ALARM') list = list.filter((p) => p.alarm);
    else if (query.status) list = list.filter((p) => query.status.split(',').includes(p.status));
    if (query.q) { const q = low(query.q); list = list.filter((p) => [p.id, p.address, p.txHash, (userById(p.userId) || {}).login].some((x) => low(x).includes(q))); }
    list.sort((a, b) => (a.userId === 'me' && b.userId !== 'me' && a.status === 'REQUESTED' ? -1 : b.userId === 'me' && a.userId !== 'me' && b.status === 'REQUESTED' ? 1 : query.status === 'REQUESTED' ? ts(a.createdAt) - ts(b.createdAt) : ts(b.createdAt) - ts(a.createdAt)));
    const pg = page(list, query);
    return { ...pg, items: pg.items.map(payOut), threshold: { amount: S.settings.withdraw.manualAboveUSDT, currency: 'USDT' } };
  });
  function findPay(id) { const p = allPays().find((x) => x.id === id); if (!p) api.fail('NOT_FOUND', 'Платёж не найден'); return p; }
  reg('POST', '/withdrawals/:id/decision', ({ params, body }) => {
    const p = findPay(params.id), b = body || {};
    if (p.type !== 'withdrawal') api.fail('VALIDATION', 'Это не вывод');
    if (p.userId === ADMIN) api.fail('FORBIDDEN', 'Свой вывод одобряет другой админ');
    if (['SENDING', 'CHECKING'].includes(p.status)) api.fail('CONFLICT', 'Вывод уже у провайдера, отказать нельзя');
    if (b.decision === 'approve' ? p.status !== 'REQUESTED' : !['REQUESTED', 'APPROVED'].includes(p.status)) api.fail('CONFLICT', 'Вывод уже обработан: ' + p.status);
    const from = p.status;
    const u = userById(p.userId);
    let patch;
    const mine = p.userId === 'me';
    if (b.decision === 'approve') {
      if (u && u.blocked) api.fail('BLOCKED', 'Игрок заблокирован. Сначала сними блок или отклони вывод');
      if (u && u.kyc.status !== 'VERIFIED') api.fail('KYC_REQUIRED', 'У игрока нет подтверждённой верификации');
      if (mine) patch = { status: 'APPROVED', updatedAt: iso(Date.now()) }; // дальше SENDING → COMPLETED ведёт кошелёк игрока (api-wallet.js)
      else { const h = tx(p.network); patch = { status: 'SENDING', txHash: h, explorerUrl: explorer(p.network, h), updatedAt: iso(Date.now()) }; }
    } else if (b.decision === 'reject') {
      if (!String(b.reason || '').trim()) api.fail('VALIDATION', 'Укажи причину: игрок её увидит', 'reason');
      patch = { status: 'REJECTED', reason: String(b.reason).trim(), updatedAt: iso(Date.now()) };
      /* возврат замороженного (WITHDRAWAL_REVERSAL wd:<id>:release): у игрока этого браузера деньги двигает кошелёк, админка пишет только статус */
      if (u && !mine) setBalance(u, 'USDT', Number(u.balances.USDT) + Number(p.amount.amount));
    } else api.fail('VALIDATION', 'Неизвестное решение');
    let out;
    if (p.userId === 'me') out = updateMyPay(p.id, patch); else { Object.assign(S.payments.find((x) => x.id === p.id), patch); out = S.payments.find((x) => x.id === p.id); }
    audit('withdrawal.' + b.decision, 'withdrawal', p.id, from, patch.status + (patch.reason ? ': ' + patch.reason : ''), { label: u && u.login, userId: p.userId });
    if (patch.status === 'SENDING') setTimeout(() => { // провайдер подтвердил отправку
      { const x = S.payments.find((y) => y.id === p.id); if (x && x.status === 'SENDING') { x.status = 'COMPLETED'; x.updatedAt = iso(Date.now()); save(); } }
    }, 4000);
    return payOut({ ...out, userId: p.userId });
  });
  reg('POST', '/deposits/:id/simulate', ({ params, body }) => {
    if (api.mode !== 'mock') api.fail('FORBIDDEN', 'Только при mock-провайдере');
    const p = findPay(params.id), step = body && body.step;
    if (p.type !== 'deposit') api.fail('VALIDATION', 'Это не депозит');
    if (['CREDITED', 'EXPIRED', 'FAILED'].includes(p.status)) api.fail('CONFLICT', 'Депозит уже в финальном статусе');
    const net = S.settings.networks.find((n) => n.network === p.network && n.coin === p.coin) || { confirmations: 1 };
    const usd = Number(p._usd || (p.expected && p.expected.amount) || p.minAmount.amount * 4 || 5000);
    const rate = Number(RATES[p.coin] || 1);
    let patch;
    if (step === 'confirm') { const h = p.txHash || tx(p.network); patch = { status: 'CONFIRMING', txHash: h, explorerUrl: explorer(p.network, h), coinAmount: p.coinAmount || (usd / 100 / rate).toFixed(p.coin === 'BTC' ? 6 : 2), confirmations: { have: Math.max(1, Math.floor(net.confirmations / 2)), need: net.confirmations } }; }
    else if (step === 'credit') {
      const h = p.txHash || tx(p.network);
      patch = { status: 'CREDITED', txHash: h, explorerUrl: explorer(p.network, h), coinAmount: p.coinAmount || (usd / 100 / rate).toFixed(p.coin === 'BTC' ? 6 : 2), confirmations: { have: net.confirmations, need: net.confirmations }, credited: { amount: String(usd), currency: 'USDT' } };
      const u = userById(p.userId); if (u && p.userId !== 'me') setBalance(u, 'USDT', Number(u.balances.USDT) + usd); // зачисление dep:<provider>:<txId>; игроку этого браузера зачисляет кошелёк
    } else if (step === 'expire') patch = { status: 'EXPIRED' };
    else api.fail('VALIDATION', 'Шаг: confirm, credit или expire');
    let out;
    if (p.userId === 'me') out = updateMyPay(p.id, patch); else { const x = S.payments.find((y) => y.id === p.id); Object.assign(x, patch); out = x; }
    audit('deposit.simulate', 'deposit', p.id, p.status, patch.status, { userId: p.userId });
    return payOut({ ...out, userId: p.userId });
  });

  /* настройки */
  /* ---------- ручная проверка: связи, оборот x1, аннулирование ---------- */
  const money = (n) => ({ amount: String(Math.round(n)), currency: 'USDT' });
  const ADMIN_VOID = 'admin: ';
  /** оборот x1: ставки (кроме возвратов) раскладываются по депозитам по очереди, как на сервере */
  function wageringOf(u) {
    const deps = allPays().filter((p) => p.userId === u.id && p.type === 'deposit' && p.status === 'CREDITED' && p.credited).map((p) => ({ id: p.id, at: ts(p.createdAt), credited: Number(p.credited.amount), wagered: 0 })).sort((a, b) => a.at - b.at);
    const bets = S.bets.filter((b) => b.userId === u.id && b.stake.currency === 'USDT' && b.status !== 'REFUNDED').sort((a, b) => ts(a.createdAt) - ts(b.createdAt));
    bets.forEach((b) => { let rest = Number(b.stake.amount); deps.forEach((d) => { if (!rest || d.at > ts(b.createdAt)) return; const take = Math.min(rest, d.credited - d.wagered); d.wagered += take; rest -= take; }); });
    const sum = (k) => deps.reduce((a, d) => a + d[k], 0);
    const left = sum('credited') - sum('wagered');
    return { done: left <= 0, deposited: money(sum('credited')), wagered: money(sum('wagered')), left: money(Math.max(0, left)),
      pending: money(bets.filter((b) => b.status === 'PENDING').reduce((a, b) => a + Number(b.stake.amount), 0)),
      deposits: deps.map((d) => ({ depositId: d.id, at: iso(d.at), credited: money(d.credited), wagered: money(d.wagered), left: money(d.credited - d.wagered) })) };
  }
  const walletsOf = (uid) => allPays().filter((p) => p.userId === uid).map((p) => (p.type === 'deposit' ? p.fromAddress : p.address)).filter(Boolean);
  /** другие аккаунты с тем же устройством, IP (слабый признак) или кошельком; встречные ставки на один рынок */
  function linksOf(u) {
    const mine = S.signals[u.id] || [], myW = new Set(walletsOf(u.id).map(low));
    const myBets = S.bets.filter((b) => b.userId === u.id).flatMap((b) => b.selections);
    const out = [];
    allUsers().forEach((o) => {
      if (o.id === u.id) return;
      const reasons = [];
      (S.signals[o.id] || []).forEach((x) => { if (mine.some((m) => m.kind === x.kind && m.value === x.value)) reasons.push({ kind: x.kind, value: x.value, weak: x.kind === 'IP' }); });
      [...new Set(walletsOf(o.id))].forEach((a) => { if (myW.has(low(a))) reasons.push({ kind: 'WALLET', value: a, weak: false }); });
      if (!reasons.length) return;
      const theirs = S.bets.filter((b) => b.userId === o.id).flatMap((b) => b.selections);
      const shared = new Set(theirs.filter((t) => myBets.some((m) => m.matchId === t.matchId)).map((t) => t.matchId));
      const opposing = theirs.filter((t) => myBets.some((m) => m.matchId === t.matchId && m.market === t.market && m.map === t.map && m.side !== t.side)).length;
      out.push({ userId: o.id, login: o.login, blocked: !!o.blocked, riskFlag: !!o.riskFlag, kyc: o.kyc.status, reasons, strong: reasons.some((r) => !r.weak), sharedMatches: shared.size, opposingBets: opposing });
    });
    return out.sort((a, b) => Number(b.strong) - Number(a.strong) || b.reasons.length - a.reasons.length);
  }
  function riskOf(u) {
    const since = Date.now() - D;
    const used = S.bets.filter((b) => b.userId === u.id && b.stake.currency === 'USDT' && ts(b.createdAt) > since)
      .reduce((a, b) => a + (b.status === 'WON' ? Math.max(0, Number(b.payout.amount) - Number(b.stake.amount)) : b.status === 'PENDING' ? Number(b.potentialPayout.amount) - Number(b.stake.amount) : 0), 0);
    const lim = Number(S.settings.betLimits.dailyWinUSDT || 0);
    return { signals: (S.signals[u.id] || []).map((x) => ({ ...x, weak: x.kind === 'IP' })), links: linksOf(u), wagering: wageringOf(u), winLimit: { limit: money(lim), enabled: lim > 0, used24h: money(used) } };
  }
  reg('GET', '/withdrawals/:id/review', ({ params }) => {
    const w = findPay(params.id);
    if (w.type !== 'withdrawal') api.fail('NOT_FOUND', 'Это не вывод');
    const u = findUser(w.userId);
    const pays = allPays().filter((p) => p.userId === u.id && p.id !== w.id);
    const from = [...new Set(pays.filter((p) => p.type === 'deposit' && p.status === 'CREDITED' && p.fromAddress).map((p) => p.fromAddress))];
    const bets = S.bets.filter((b) => b.userId === u.id && b.stake.currency === 'USDT').map(betOut);
    const open = ['REQUESTED', 'APPROVED', 'SENDING', 'CHECKING'];
    return {
      withdrawal: payOut(w), user: { id: u.id, login: u.login, createdAt: u.createdAt, blocked: u.blocked, riskFlag: u.riskFlag, note: u.note },
      kyc: { ...u.kyc, fullName: u.fullName, birthDate: u.birthDate, country: u.country },
      address: { sameAsDeposit: from.length ? from.some((a) => low(a) === low(w.address)) : null, depositFrom: from, usedBefore: pays.some((p) => p.type === 'withdrawal' && p.status === 'COMPLETED' && low(p.address) === low(w.address)) },
      openWithdrawals: pays.filter((p) => p.type === 'withdrawal' && open.includes(p.status)).map(payOut),
      ...riskOf(u),
      bets: bets.slice(0, 100),
      lateBets: bets.filter((b) => b.selections.some((s) => s.late && !s.voidReason)).map((b) => b.id),
      bigWins: bets.filter((b) => b.status === 'WON').map((b) => ({ betId: b.id, stake: b.stake, payout: b.payout, profit: money(Number(b.payout.amount) - Number(b.stake.amount)), odds: b.odds, createdAt: b.createdAt }))
        .sort((a, b) => Number(b.profit.amount) - Number(a.profit.amount)).slice(0, 5),
      journal: S.audit.filter((a) => a.entityId === u.id || a.entityId === w.id).slice(0, 30),
    };
  });
  const voidText = (b) => {
    const rule = String((b && b.rule) || '').trim(), reason = String((b && b.reason) || '').trim();
    need(rule, 'rule', 'Укажи пункт правил'); need(reason, 'reason', 'Напиши причину');
    if (rule.length > 32) api.fail('VALIDATION', 'Пункт правил — коротко, например 5.3', 'rule');
    return `${ADMIN_VOID}п. ${rule}: ${reason}`;
  };
  /** аннулировать исходы ставки и вернуть разницу на баланс (как перерасчёт на сервере) */
  function voidLegs(bet, pick, text) {
    const legs = bet.selections.filter((s, i) => pick(s, i) && !s.voidReason);
    if (!legs.length) return false;
    legs.forEach((s) => (s.voidReason = text));
    const r = recalcBet(bet);
    if (r.delta) { const u = userById(bet.userId); if (u) setBalance(u, bet.stake.currency, Number(u.balances[bet.stake.currency]) + r.delta); }
    return true;
  }
  reg('POST', '/bets/:id/void', ({ params, body }) => {
    const bet = S.bets.find((x) => x.id === params.id) || api.fail('NOT_FOUND', 'Ставка не найдена');
    const text = voidText(body), sid = body && body.selectionId;
    if (sid && !bet.selections.some((s, i) => bet.id + ':' + i === sid)) api.fail('NOT_FOUND', 'В этой ставке нет такого события');
    const before = bet.status;
    const changed = voidLegs(bet, (s, i) => !sid || bet.id + ':' + i === sid, text);
    if (changed) audit('bet.void', 'bet', bet.id, before, `${bet.status}: ${text.slice(ADMIN_VOID.length)}`);
    return { betId: bet.id, changed, status: bet.status, payout: bet.payout, selections: betOut(bet).selections.map((s) => ({ id: s.selectionId, status: s.status, voidReason: s.voidReason || null })) };
  });
  reg('POST', '/matches/:id/actual-start', ({ params, body }) => {
    const m = findMatch(params.id), at = Date.parse(body && body.startedAt);
    if (!isFinite(at)) api.fail('VALIDATION', 'Укажи время фактического старта', 'startedAt');
    if (at > Date.now()) api.fail('VALIDATION', 'Время старта ещё не наступило', 'startedAt');
    if (at > ts(m.startTime)) api.fail('VALIDATION', 'Отметка нужна, только если матч начался раньше времени в линии', 'startedAt');
    if (at < ts(m.startTime) - 2 * D) api.fail('VALIDATION', 'Слишком рано: больше двух суток до старта по линии', 'startedAt');
    const text = voidText(body);
    const before = m.actualStart || null;
    m.actualStart = iso(at);
    if (m.status === 'SCHEDULED') m.status = 'LIVE';
    const late = S.bets.filter((b) => ts(b.createdAt) >= at && b.selections.some((s) => s.matchId === m.id));
    let voided = 0;
    late.forEach((b) => { if (voidLegs(b, (s) => s.matchId === m.id, `${text} (матч начался ${iso(at)}, ставка позже)`)) voided++; });
    audit('match.actualStart', 'match', m.id, before || 'по линии ' + m.startTime, m.actualStart + `, вернули ${voided}`);
    return { matchId: m.id, actualStartTime: m.actualStart, lateBets: late.length, voided, match: matchOut(m) };
  });

  reg('GET', '/settings', () => JSON.parse(JSON.stringify(S.settings)));
  reg('PATCH', '/settings', ({ body }) => {
    const b = body || {};
    const next = JSON.parse(JSON.stringify(S.settings));
    const merge = (dst, src) => Object.keys(src).forEach((k) => { if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) merge(dst[k] = dst[k] || {}, src[k]); else dst[k] = src[k]; });
    merge(next, b);
    Object.entries(next.margin).forEach(([g, v]) => { if (!(Number(v) >= 0 && Number(v) <= 25)) api.fail('VALIDATION', `Маржа ${g}: от 0 до 25%`, 'margin.' + g); });
    const L = next.betLimits;
    if (Number(L.minDEMO) > Number(L.maxDEMO)) api.fail('VALIDATION', 'Минимальная ставка DEMO больше максимальной', 'betLimits.minDEMO');
    if (Number(L.minUSDT) > Number(L.maxUSDT)) api.fail('VALIDATION', 'Минимальная ставка USDT больше максимальной', 'betLimits.minUSDT');
    const X = next.xday;
    if (!(Number(X.boostPercent) >= 0 && Number(X.boostPercent) <= 50)) api.fail('VALIDATION', 'Надбавка экспресса дня: от 0 до 50%', 'xday.boostPercent');
    if (!(Number(X.maxStakeUSDT) > 0)) api.fail('VALIDATION', 'Ставка на экспресс дня: больше нуля. Чтобы закрыть приём, сними его с главной', 'xday.maxStakeUSDT');
    if (!(Number(X.maxPayoutUSDT) > 0)) api.fail('VALIDATION', 'Потолок выплаты экспресса дня: больше нуля', 'xday.maxPayoutUSDT');
    if (Number(X.maxStakeUSDT) > Number(L.maxUSDT)) api.fail('VALIDATION', 'Потолок экспресса дня больше общей максимальной ставки', 'xday.maxStakeUSDT');
    if (!next.networks.some((n) => n.enabled)) api.fail('VALIDATION', 'Хотя бы одна сеть должна быть включена', 'networks');
    const changed = [];
    const diff = (a, c, path) => { if (a && typeof a === 'object') { Object.keys({ ...a, ...c }).forEach((k) => diff(a[k], c && c[k], path ? path + '.' + k : k)); } else if (String(a) !== String(c)) changed.push({ path, before: a, after: c }); };
    diff(S.settings, next, '');
    S.settings = next;
    xdayRisk();   // пишет настройки экспресса дня витрине вместе с флагом «потолок выплаты достигнут»
    changed.forEach((c) => audit('settings.update', 'settings', 'settings', c.path + ': ' + c.before, String(c.after)));
    return { settings: next, changed };
  });
  reg('POST', '/reset', () => { S = seedState(); xdayRisk(); return { ok: true }; }); // только mock: пересев данных

  /* журнал */
  reg('GET', '/audit', ({ query }) => {
    let list = S.audit.slice();
    if (query.admin) list = list.filter((a) => a.admin === query.admin);
    if (query.entity) list = list.filter((a) => a.entity === query.entity);
    if (query.q) { const q = low(query.q); list = list.filter((a) => [a.action, a.entityId, a.before, a.after, a.label].some((x) => low(x).includes(q))); }
    const pg = page(list, query);
    return { ...pg, admins: [...new Set(S.audit.map((a) => a.admin))] };
  });
})();
