// "Fofoqueiro do Board": converte log de movimentações de card (Jira, Trello...)
// em linha do tempo padronizada "DD/MM - Status", decrescente, só dias úteis.

const COLS = [
  ['code review in progress', 'Code Review em andamento'],
  ['code review to do', 'Pendente Code Review'],
  ['waiting code review', 'Liberado MR para validação'],
  ['waiting for gmud', "Gmud's Criadas"],
  ['update branchs', 'Atualização Branchs'],
  ['update branches', 'Atualização Branchs'],
  ['ready for testing', 'Disponível para testes'],
  ['ready for dev', 'Pronto para desenvolvimento'],
  ['para refinar', 'Pendente refinamento técnico'],
  ['in progress', 'Desenvolvimento em andamento'],
  ['developing', 'Inicio do desenvolvimento'],
  ['validando stg', 'Q.A em andamento'],
  ['proximo deploy', 'Aguardando deploy em PRD'],
  ['próximo deploy', 'Aguardando deploy em PRD'],
  ['deploy prd', 'Deploy em PRD'],
  ['revisado', 'MR validado, aguardando deploy em STG'],
  ['validado', 'Validado em STG'],
  ['staging', 'Deploy em STG'],
  ['testing', 'Q.A em andamento'],
  ['production', 'Card Finalizado'],
  ['done', 'Card Finalizado'],
  ['to-do', 'Card criado'],
  ['to do', 'Card criado'],
  ['todo', 'Card criado'],
];
const DEV = new Set(['Inicio do desenvolvimento', 'Desenvolvimento em andamento']);
const FILL = 'Seguindo com o desenvolvimento';
const BLOCK = 'Card bloqueado';
const UNBLOCK = 'Card desbloqueado';
const isBlock = s => s.startsWith(BLOCK);

const MES = {jan:1,fev:2,feb:2,mar:3,abr:4,apr:4,mai:5,may:5,jun:6,jul:7,ago:8,aug:8,set:9,sep:9,out:10,oct:10,nov:11,dez:12,dec:12};

function mapCol(txt) {
  const t = txt.toLowerCase().replace(/\s+/g, ' ').trim();
  for (const [k, v] of COLS) if (t.startsWith(k) || t === k) return v;
  for (const [k, v] of COLS) if (t.includes(k)) return v;
  return null;
}

function findDate(line, fallbackYear) {
  let m = line.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (m) {
    let y = m[3] ? +m[3] : fallbackYear; if (y < 100) y += 2000;
    return new Date(y, +m[2] - 1, +m[1]);
  }
  m = line.match(/\b(\d{1,2})(?:\/|\s+de\s+|\s+|-)([a-zç]{3})[a-z.]*(?:(?:\/|\s+de\s+|\s+|-)(\d{2,4}))?/i);
  if (m && MES[m[2].toLowerCase()]) {
    let y = m[3] ? +m[3] : fallbackYear; if (y < 100) y += 2000;
    return new Date(y, MES[m[2].toLowerCase()] - 1, +m[1]);
  }
  m = line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  // Formato em inglês: "October 20, 2025" / "Oct 20"
  m = line.match(/\b([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b,?(?:\s+(\d{4}))?/i);
  if (m && MES[m[1].toLowerCase()]) return new Date(m[3] ? +m[3] : fallbackYear, MES[m[1].toLowerCase()] - 1, +m[2]);
  // Relativos do Jira
  const low = line.toLowerCase();
  const now = new Date(); now.setHours(0, 0, 0, 0);
  if (/\b(hoje|today)\b/.test(low)) return now;
  if (/\b(ontem|yesterday)\b/.test(low)) return addDays(now, -1);
  return null;
}

function easter(y) {
  const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),
    h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),
    mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;
  return new Date(y, mo - 1, da);
}
const key = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

function holidays(y, extra) {
  const set = new Set(['1/1','20/1','25/1','21/4','1/5','7/9','12/10','2/11','15/11','20/11','25/12']
    .map(s => { const [d, m] = s.split('/'); return key(new Date(y, m - 1, d)); }));
  const e = easter(y);
  [-48, -47, -2, 60].forEach(n => set.add(key(addDays(e, n))));
  extra.forEach(d => set.add(key(d)));
  return set;
}

export function isBusinessDay(d, extra = []) {
  const wd = d.getDay();
  return wd !== 0 && wd !== 6 && !holidays(d.getFullYear(), extra).has(key(d));
}

const fmt = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

/** @returns {{text:string, events:number}} */
export function parseBoardLog(raw, { year = new Date().getFullYear(), extraHolidays = [] } = {}) {
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const events = []; // {date, status, seq}
  let cur = null, seq = 0;
  const dates = lines.map(l => findDate(l, year));
  const isAction = l => /→|->|=>|⟶|\b(criou|created|alterou|changed|adicionou|added|removeu|removed|moveu|moved|sinaliz|flagged)\b/i.test(l);
  const statuses = lines.map(lineStatus);
  // Formato "data depois": a movimentação vem primeiro e a data fecha o bloco (ex.: Kanbanize/Trello)
  const firstDate = dates.findIndex(Boolean);
  const firstEv = statuses.findIndex(Boolean);
  const dateAfter = firstEv >= 0 && firstDate > firstEv;
  const nextDateIdx = new Array(lines.length).fill(-1);
  for (let k = lines.length - 1, nx = -1; k >= 0; k--) { if (dates[k]) nx = k; nextDateIdx[k] = nx; }
  let curIdx = -1;
  const seenInGroup = new Map();
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const d = dates[li];
    if (d) { cur = d; curIdx = li; }
    let evDate = d, group = d ? li : curIdx;
    if (!d && dateAfter && nextDateIdx[li] >= 0) { group = nextDateIdx[li]; evDate = dates[group]; }
    // Jira: "Fulano criou o item" vem antes da linha com a data — usa a data seguinte
    else if (!d && !/→|->|=>|⟶/.test(line) && isAction(line)) {
      for (let k = li + 1; k <= li + 2 && k < lines.length; k++) {
        if (dates[k]) { evDate = dates[k]; group = k; break; }
        if (isAction(lines[k])) break;
      }
    }
    if (!evDate) evDate = cur;
    if (!evDate) continue;
    const status = statuses[li];
    if (!status) continue;
    // A mesma movimentação descrita em mais de uma linha conta uma vez só
    const seen = seenInGroup.get(group) || new Set();
    if (seen.has(status)) continue;
    seen.add(status); seenInGroup.set(group, seen);
    // Mesmo bloqueio descrito em duas linhas (sinalizador + motivo): mantém um, com o motivo
    const prev = events[events.length - 1];
    if (prev && isBlock(status) && isBlock(prev.status) && key(prev.date) === key(evDate)) { if (status.length > prev.status.length) prev.status = status; continue; }
    events.push({ date: new Date(evDate), status, seq: seq++, group });
  }
  if (!events.length) return { text: '', events: 0 };
  return finish(events, extraHolidays);
}

function lineStatus(line) {
    const low = line.toLowerCase();
    let status = null;
    if (/^card criado\b/.test(low)) return 'Card criado';
    const cols = [...line.matchAll(/coluna\s+['"‘’“”]([^'"‘’“”]+)['"‘’“”]/gi)];
    const arrow = line.split(/→|->|=>|⟶/);
    if (cols.length) status = mapCol(cols[cols.length - 1][1]);
    else if (arrow.length > 1) status = mapCol(arrow[arrow.length - 1]);
    else {
      const mv = line.match(/\b(?:para a coluna|para|to)\s+(?!do\b)(.+)$/i);
      if (mv) status = mapCol(mv[1]);
      if (!status) {
        const rest = line.replace(/\d{1,2}[\/\-][\w.]+(?:[\/\-]\d{2,4})?|\d{1,2}:\d{2}(\s*[AP]M)?/gi, '').trim().toLowerCase();
        const hit = COLS.find(([k]) => rest === k);
        if (hit) status = hit[1];
      }
    }
    if (!status && /\b(criou|created)\b.*\b(item|card|issue|tarefa|hist[óo]ria|work item)\b/.test(low)) status = 'Card criado';
    else if (!status && (/desbloque|unblock|\bremov(eu|ed|ido)\b.*(sinaliza|flag|impedi|bloque)|(flag|sinaliza\w*|impedimento)\s+(removid|removed)/.test(low))) status = UNBLOCK;
    else if (!status && /bloque|blocked|impediment|impedimento|sinaliza|flagged|\bflag\b/.test(low)) {
      const why = line.match(/(?:bloquead[oa]|blocked|impedimento|impediment|motivo|reason)\s*[:\-–(]\s*([^)]+)\)?/i);
      status = BLOCK + (why && why[1].trim() ? ` (${why[1].trim()})` : '');
    }
    else if (!status && /corre[çc][ãa]o/.test(low)) status = 'Correção';
    else if (!status && /folga/.test(low)) status = 'Folga';
    else if (!status && /feriado/.test(low)) status = 'Feriado';
    return status;
}

function finish(events, extraHolidays) {
  // Detecta se o log veio do mais recente para o mais antigo (blocos invertidos; dentro do bloco, ordem natural)
  const desc = events.length > 1 && events[0].date > events[events.length - 1].date;
  const chrono = [...events].sort((a, b) => (a.date - b.date) || (a.group !== b.group ? (desc ? b.group - a.group : a.group - b.group) : a.seq - b.seq));
  chrono.forEach((e, i) => { e.ord = i; });
  const extra = [...extraHolidays, ...chrono.filter(e => e.status === 'Feriado').map(e => e.date)];

  const out = [...chrono];
  let started = false, blocked = false;
  for (let i = 0; i < chrono.length; i++) {
    const e = chrono[i];
    if (DEV.has(e.status)) started = true;
    if (isBlock(e.status)) blocked = true;
    if (e.status === UNBLOCK) blocked = false;
    const next = chrono[i + 1];
    if (!next || !started || blocked) continue;
    if (!(DEV.has(e.status) || e.status === UNBLOCK || e.status === 'Correção')) continue;
    for (let d = addDays(e.date, 1); d < next.date; d = addDays(d, 1)) {
      if (isBusinessDay(d, extra)) out.push({ date: new Date(d), status: FILL, ord: e.ord + 0.5 });
    }
  }
  // Bloqueio: apenas início e fim
  let inBlock = false;
  const finalList = out.sort((a, b) => (a.date - b.date) || (a.ord - b.ord)).filter(e => {
    if (isBlock(e.status)) { if (inBlock) return false; inBlock = true; return true; }
    if (e.status === UNBLOCK) { if (!inBlock) return false; inBlock = false; return true; }
    return !inBlock;
  });
  // Remove duplicados consecutivos idênticos no mesmo dia
  const dedup = finalList.filter((e, i, a) => !(i && key(a[i - 1].date) === key(e.date) && a[i - 1].status === e.status));
  const text = dedup.reverse().map(e => `${fmt(e.date)} - ${e.status}`).join('\n');
  return { text, events: events.length };
}
