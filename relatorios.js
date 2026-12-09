// Relatórios: métricas do período e exportação de dados
import { sb, $, e, tr, toast, erro, money, pad, hhmm, WD, startOfDay, addDays, toMin, iniciais, waLink, IC } from './lib.js?v=202612082353';

const R = { per: '30d', de: null, ate: null };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', credito: 'Crédito', debito: 'Débito', outro: 'Outro', nao: 'Não informado' };
const STATUS = { marcado: 'Marcado', concluido: 'Concluído', falta: 'Faltou', cancelado: 'Cancelado' };
const dataBR = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const dStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const valorAt = (a) => Number(a.valor_pago ?? a.preco ?? 0);
const soma = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
const pct = (v) => (Number.isFinite(v) ? Math.round(v * 100) : 0) + '%';

function faixa() {
  const hoje = startOfDay(new Date()), amanha = addDays(hoje, 1);
  switch (R.per) {
    case '7d': return [addDays(hoje, -6), amanha, 'Últimos 7 dias'];
    case '30d': return [addDays(hoje, -29), amanha, 'Últimos 30 dias'];
    case '90d': return [addDays(hoje, -89), amanha, 'Últimos 90 dias'];
    case 'mes': return [new Date(hoje.getFullYear(), hoje.getMonth(), 1), new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1), 'Este mês'];
    case 'mesant': return [new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1), new Date(hoje.getFullYear(), hoje.getMonth(), 1), 'Mês passado'];
    case 'ano': return [new Date(hoje.getFullYear(), 0, 1), new Date(hoje.getFullYear() + 1, 0, 1), 'Este ano'];
    default: return [R.de || addDays(hoje, -29), R.ate || amanha, 'Personalizado'];
  }
}

// Supabase devolve no máximo 1000 linhas por vez: busca em páginas
async function tudo(fazer) {
  const out = [];
  for (let i = 0; i < 50; i++) {
    const { data, error } = await fazer().range(i * 1000, i * 1000 + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function abaRelatorios(ctx) {
  const { P, can } = ctx;
  const [de, ate] = faixa(), dur = ate - de, deAnt = new Date(de.getTime() - dur);
  const cols = 'id,inicio,fim,status,preco,valor_pago,forma_pagamento,profissional_id,servico_id,servico_nome,cliente_id,clientes(nome,telefone)';
  const [ags, ant, lanc] = await Promise.all([
    tudo(() => sb.from('agendamentos').select(cols).eq('barbearia_id', P.barb.id).gte('inicio', de.toISOString()).lt('inicio', ate.toISOString()).order('inicio')),
    tudo(() => sb.from('agendamentos').select('id,status,preco,valor_pago,cliente_id').eq('barbearia_id', P.barb.id).gte('inicio', deAnt.toISOString()).lt('inicio', de.toISOString()).order('inicio')),
    can('caixa') ? tudo(() => sb.from('lancamentos').select('*').eq('barbearia_id', P.barb.id).gte('data', de.toISOString()).lt('data', ate.toISOString()).order('data')) : []
  ]);
  let clientes = [];
  if (can('clientes')) clientes = await tudo(() => sb.from('clientes').select('id,nome,telefone,email,nascimento,criado_em,profissional_favorito').eq('barbearia_id', P.barb.id).order('nome'));
  R.dados = { ags, ant, lanc, clientes };
  desenhar(ctx);
}

function calcular(ctx) {
  const { P } = ctx;
  const [de, ate] = faixa();
  const { ags, ant, lanc, clientes } = R.dados;
  const concl = ags.filter((a) => a.status === 'concluido'), conclAnt = ant.filter((a) => a.status === 'concluido');
  const faltas = ags.filter((a) => a.status === 'falta'), canc = ags.filter((a) => a.status === 'cancelado');
  const fat = soma(concl, valorAt), fatAnt = soma(conclAnt, valorAt);
  const ticket = concl.length ? fat / concl.length : 0, ticketAnt = conclAnt.length ? fatAnt / conclAnt.length : 0;
  const unicos = new Set(concl.map((a) => a.cliente_id)), unicosAnt = new Set(conclAnt.map((a) => a.cliente_id));
  const novos = clientes.filter((c) => new Date(c.criado_em) >= de && new Date(c.criado_em) < ate).length;
  const voltaram = [...unicos].filter((id) => unicosAnt.has(id)).length;
  const taxaFalta = faltas.length / Math.max(1, concl.length + faltas.length);
  const outrasEnt = soma(lanc.filter((l) => l.tipo === 'entrada'), (l) => Number(l.valor));
  const saidas = soma(lanc.filter((l) => l.tipo === 'saida'), (l) => Number(l.valor));

  // ocupação: minutos marcados / minutos disponíveis (horário de cada profissional, menos a pausa)
  const pros = P.membros.filter((m) => m.atende && m.ativo);
  let disp = 0;
  for (let d = new Date(de); d < ate; d = addDays(d, 1)) {
    pros.forEach((m) => {
      const h = (m.horarios || P.barb.horarios)?.[String(d.getDay())]; if (!h) return;
      let min = toMin(h[1]) - toMin(h[0]);
      const pz = P.barb.pausa; if (pz) min -= Math.max(0, Math.min(toMin(h[1]), toMin(pz.fim)) - Math.max(toMin(h[0]), toMin(pz.inicio)));
      disp += Math.max(0, min);
    });
  }
  const usados = soma(ags.filter((a) => a.status !== 'cancelado'), (a) => (new Date(a.fim) - new Date(a.inicio)) / 60000);
  const ocup = disp ? usados / disp : 0;

  // por dia
  const porDia = new Map();
  for (let d = new Date(de); d < ate; d = addDays(d, 1)) porDia.set(dStr(d), { d: new Date(d), v: 0, n: 0 });
  concl.forEach((a) => { const k = dStr(new Date(a.inicio)); const x = porDia.get(k); if (x) { x.v += valorAt(a); x.n++; } });
  let serie = [...porDia.values()];
  if (serie.length > 62) { // agrupa por mês quando o período é longo
    const m = new Map();
    serie.forEach((x) => { const k = x.d.getFullYear() + '-' + x.d.getMonth(); if (!m.has(k)) m.set(k, { d: new Date(x.d.getFullYear(), x.d.getMonth(), 1), v: 0, n: 0, mes: true }); const y = m.get(k); y.v += x.v; y.n += x.n; });
    serie = [...m.values()];
  }

  // serviços
  const sv = new Map();
  concl.forEach((a) => { const k = a.servico_nome || 'Serviço'; const x = sv.get(k) || { nome: k, n: 0, v: 0 }; x.n++; x.v += valorAt(a); sv.set(k, x); });
  const servicos = [...sv.values()].sort((a, b) => b.v - a.v || b.n - a.n);

  // profissionais
  const profs = pros.map((m) => {
    const c = concl.filter((a) => a.profissional_id === m.id), f = faltas.filter((a) => a.profissional_id === m.id);
    const v = soma(c, valorAt);
    return { m, n: c.length, v, ticket: c.length ? v / c.length : 0, faltas: f.length, clientes: new Set(c.map((a) => a.cliente_id)).size };
  }).filter((x) => x.n || x.faltas).sort((a, b) => b.v - a.v);

  // horários de pico (agendamentos não cancelados)
  const mapa = {}; let hMin = 24, hMax = 0, picoMax = 0;
  ags.filter((a) => a.status !== 'cancelado').forEach((a) => {
    const d = new Date(a.inicio), k = d.getDay() + '-' + d.getHours();
    mapa[k] = (mapa[k] || 0) + 1; picoMax = Math.max(picoMax, mapa[k]);
    hMin = Math.min(hMin, d.getHours()); hMax = Math.max(hMax, d.getHours());
  });

  // formas de pagamento
  const formas = {};
  concl.forEach((a) => { const k = a.forma_pagamento || 'nao'; formas[k] = (formas[k] || 0) + valorAt(a); });

  return { de, ate, concl, conclAnt, faltas, canc, fat, fatAnt, ticket, ticketAnt, unicos, unicosAnt, novos, voltaram, taxaFalta, outrasEnt, saidas, ocup, serie, servicos, profs, mapa, hMin, hMax, picoMax, formas, clientes };
}

// clientes: histórico completo para ranking, sumidos e exportação
async function historicoClientes(P) {
  const todos = await tudo(() => sb.from('agendamentos').select('cliente_id,inicio,status,preco,valor_pago,profissional_id').eq('barbearia_id', P.barb.id).eq('status', 'concluido').order('inicio'));
  const h = new Map();
  todos.forEach((a) => {
    const x = h.get(a.cliente_id) || { visitas: 0, gasto: 0, primeira: null, ultima: null, pros: {} };
    x.visitas++; x.gasto += valorAt(a);
    const d = new Date(a.inicio); if (!x.primeira || d < x.primeira) x.primeira = d; if (!x.ultima || d > x.ultima) x.ultima = d;
    x.pros[a.profissional_id] = (x.pros[a.profissional_id] || 0) + 1;
    h.set(a.cliente_id, x);
  });
  return h;
}

function delta(atual, antes, dinheiro) {
  if (!antes && !atual) return '<span class="small muted">sem dados no período anterior</span>';
  if (!antes) return '<span class="small" style="color:var(--ok)">novo</span>';
  const v = (atual - antes) / antes, cor = v >= 0 ? 'var(--ok)' : 'var(--err)';
  return `<span class="small" style="color:${cor}">${v >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(v * 100))}%</span> <span class="small muted">vs ${dinheiro ? money(antes) : antes} antes</span>`;
}

function grafico(serie) {
  const max = Math.max(1, ...serie.map((x) => x.v)), W = 100 / serie.length;
  const rot = (x) => (x.mes ? MESES[x.d.getMonth()] : `${x.d.getDate()}/${pad(x.d.getMonth() + 1)}`);
  const passo = Math.ceil(serie.length / 10);
  return `<div class="chart" role="img" aria-label="Faturamento por ${serie[0]?.mes ? 'mês' : 'dia'}">
    <div class="chart-bars">${serie.map((x) => `<div class="cb" style="width:${W}%" title="${rot(x)}: ${money(x.v)} · ${x.n} atendimento${x.n === 1 ? '' : 's'}"><div style="height:${Math.max(x.v ? 3 : 0, (x.v / max) * 100)}%"></div></div>`).join('')}</div>
    <div class="chart-x">${serie.map((x, i) => `<span style="width:${W}%">${i % passo === 0 ? rot(x) : ''}</span>`).join('')}</div>
  </div>`;
}

function calor(c) {
  if (!c.picoMax) return '<p class="muted small" style="margin:0">Sem agendamentos no período.</p>';
  const horas = []; for (let h = c.hMin; h <= c.hMax; h++) horas.push(h);
  const dias = [1, 2, 3, 4, 5, 6, 0];
  return `<div class="heat" style="grid-template-columns:44px repeat(${horas.length},1fr)">
    <span></span>${horas.map((h) => `<span class="hx">${h}h</span>`).join('')}
    ${dias.map((d) => `<span class="hy">${WD[d]}</span>${horas.map((h) => { const n = c.mapa[d + '-' + h] || 0; return `<span class="hc" title="${WD[d]} ${h}h: ${n} agendamento${n === 1 ? '' : 's'}" style="background:color-mix(in srgb, var(--gold) ${n ? Math.round(15 + (n / c.picoMax) * 85) : 0}%, var(--card2))"></span>`; }).join('')}`).join('')}
  </div>`;
}

function desenhar(ctx) {
  const { P, can } = ctx;
  const c = calcular(ctx), [, , rotulo] = faixa(), din = can('caixa');
  const kpi = (l, v, sub) => `<div class="kpi tilt"><div class="small muted">${l}</div><div class="v">${v}</div><div style="margin-top:6px">${sub || ''}</div></div>`;
  const sMax = Math.max(1, ...c.servicos.map((s) => s.v || s.n));
  const fList = Object.entries(c.formas).sort((a, b) => b[1] - a[1]), fMax = Math.max(1, ...fList.map((x) => x[1]));
  $('#tab').innerHTML = `<div class="step stack rel" style="gap:18px">
    <div class="row no-print" style="justify-content:space-between">
      <div class="chips">${[['7d', '7 dias'], ['30d', '30 dias'], ['90d', '90 dias'], ['mes', 'Este mês'], ['mesant', 'Mês passado'], ['ano', 'Este ano'], ['custom', 'Escolher datas']].map(([k, l]) => `<button class="chip ${R.per === k ? 'on' : ''}" data-per="${k}">${l}</button>`).join('')}</div>
      <div class="row" style="gap:8px">
        <button class="btn btn-sm" data-exp="agendamentos">Exportar agendamentos</button>
        ${can('clientes') ? '<button class="btn btn-sm" data-exp="clientes">Exportar clientes</button>' : ''}
        ${din ? '<button class="btn btn-sm" data-exp="caixa">Exportar caixa</button>' : ''}
        <button class="btn btn-sm btn-gold" data-exp="pdf">Imprimir / PDF</button>
      </div>
    </div>
    ${R.per === 'custom' ? `<div class="row no-print" style="gap:10px"><label class="small" for="rde">De</label><input class="inp" type="date" id="rde" value="${dStr(c.de)}" style="width:auto;height:40px"><label class="small" for="rate">até</label><input class="inp" type="date" id="rate" value="${dStr(addDays(c.ate, -1))}" style="width:auto;height:40px"><button class="btn btn-sm btn-gold" data-a="aplicar">Aplicar</button></div>` : ''}
    <div class="print-only"><h2 style="font-size:20px">${e(P.barb.nome)} · Relatório</h2></div>
    <div class="small muted">${e(rotulo)} · ${dataBR(c.de)} a ${dataBR(addDays(c.ate, -1))} · comparado com os ${Math.round((c.ate - c.de) / 86400000)} dias anteriores</div>

    <div class="kpis stagger">
      ${din ? kpi('Faturamento', money(c.fat), delta(c.fat, c.fatAnt, true)) : ''}
      ${kpi('Atendimentos concluídos', c.concl.length, delta(c.concl.length, c.conclAnt.length))}
      ${din ? kpi('Ticket médio', money(c.ticket), delta(c.ticket, c.ticketAnt, true)) : ''}
      ${kpi('Clientes atendidos', c.unicos.size, delta(c.unicos.size, c.unicosAnt.size))}
      ${can('clientes') ? kpi('Novos cadastros', c.novos, '<span class="small muted">clientes que se cadastraram no período</span>') : ''}
      ${kpi('Voltaram', c.unicos.size ? pct(c.voltaram / c.unicos.size) : '—', `<span class="small muted">${c.voltaram} já tinham vindo no período anterior</span>`)}
      ${kpi('Ocupação da agenda', pct(c.ocup), '<span class="small muted">tempo marcado ÷ tempo disponível</span>')}
      ${kpi('Faltas', pct(c.taxaFalta), `<span class="small muted">${c.faltas.length} falta${c.faltas.length === 1 ? '' : 's'} · ${c.canc.length} cancelamento${c.canc.length === 1 ? '' : 's'}</span>`)}
      ${din ? kpi('Lucro estimado', `<span style="color:${c.fat + c.outrasEnt - c.saidas < 0 ? 'var(--err)' : 'var(--gold)'}">${money(c.fat + c.outrasEnt - c.saidas)}</span>`, `<span class="small muted">entradas ${money(c.fat + c.outrasEnt)} − saídas ${money(c.saidas)}</span>`) : ''}
    </div>

    <div class="card stack" style="gap:12px"><div class="row" style="justify-content:space-between"><div style="font-weight:600">${din ? 'Faturamento' : 'Atendimentos'} por ${c.serie[0]?.mes ? 'mês' : 'dia'}</div><span class="small muted no-print">passe o mouse nas barras</span></div>
      ${din ? grafico(c.serie) : grafico(c.serie.map((x) => ({ ...x, v: x.n })))}</div>

    <div class="row" style="align-items:flex-start;gap:18px">
      <div class="card stack" style="flex:1 1 340px;min-width:0;gap:12px">
        <div style="font-weight:600">Serviços mais feitos</div>
        ${c.servicos.length ? c.servicos.slice(0, 10).map((s) => `<div class="stack" style="gap:6px"><div class="row small" style="justify-content:space-between;flex-wrap:nowrap"><span>${e(s.nome)} <span class="muted">· ${s.n}×</span></span><span class="gold">${din ? money(s.v) : ''}</span></div><div class="bar"><div style="width:${Math.round(((din ? s.v : s.n) / sMax) * 100)}%"></div></div></div>`).join('') : '<p class="muted small" style="margin:0">Nenhum atendimento concluído no período.</p>'}
      </div>
      <div class="card stack" style="flex:1 1 340px;min-width:0;gap:12px">
        <div style="font-weight:600">Horários de pico</div>
        ${calor(c)}
        <div class="small muted">Quanto mais forte a cor, mais agendamentos naquele dia e hora. Bom para decidir folgas e promoções.</div>
      </div>
    </div>

    <div class="row" style="align-items:flex-start;gap:18px">
      <div class="card stack" style="flex:2 1 460px;min-width:0;gap:4px">
        <div style="font-weight:600;padding-bottom:6px">Desempenho por profissional</div>
        ${c.profs.length ? `<div class="tbl"><div class="tr th"><span>Profissional</span><span>Atend.</span><span>Clientes</span>${din ? '<span>Faturamento</span><span>Ticket</span>' : ''}<span>Faltas</span></div>
          ${c.profs.map((x) => `<div class="tr"><span class="row" style="gap:8px;flex-wrap:nowrap"><span class="avatar" style="width:30px;height:30px;font-size:11px">${x.m.foto_url ? `<img src="${e(x.m.foto_url)}" alt="">` : e(iniciais(x.m.nome))}</span>${e(x.m.nome)}</span><span>${x.n}</span><span>${x.clientes}</span>${din ? `<span class="gold">${money(x.v)}</span><span>${money(x.ticket)}</span>` : ''}<span>${x.faltas}</span></div>`).join('')}</div>` : '<p class="muted small">Sem atendimentos no período.</p>'}
      </div>
      ${din ? `<div class="card stack" style="flex:1 1 280px;min-width:0;gap:12px">
        <div style="font-weight:600">Formas de pagamento</div>
        ${fList.length ? fList.map(([k, v]) => `<div class="stack" style="gap:6px"><div class="row small" style="justify-content:space-between"><span>${FORMAS[k] || k}</span><span class="gold">${money(v)} · ${pct(v / Math.max(1, c.fat))}</span></div><div class="bar"><div style="width:${Math.round((v / fMax) * 100)}%"></div></div></div>`).join('') : '<p class="muted small" style="margin:0">Sem pagamentos registrados.</p>'}
      </div>` : ''}
    </div>

    ${can('clientes') ? '<div id="relCli"><div class="loading" style="min-height:120px"><div class="spin"></div></div></div>' : ''}
  </div>`;
  if (can('clientes')) blocoClientes(ctx).catch(erro);
  ligar(ctx, c);
}

async function blocoClientes(ctx) {
  const { P, can } = ctx;
  R.hist = await historicoClientes(P);
  const box = $('#relCli'); if (!box) return;
  const din = can('caixa'), agora = new Date(), DIAS_SUMIDO = R.sumido || 45;
  const cl = R.dados.clientes.map((c) => ({ c, h: R.hist.get(c.id) })).filter((x) => x.h);
  const top = [...cl].sort((a, b) => (din ? b.h.gasto - a.h.gasto : 0) || b.h.visitas - a.h.visitas).slice(0, 8);
  const sumidos = cl.filter((x) => (agora - x.h.ultima) / 86400000 > DIAS_SUMIDO).sort((a, b) => b.h.ultima - a.h.ultima).slice(0, 30);
  const mesQueVem = (agora.getMonth() + 1) % 12;
  const niver = R.dados.clientes.filter((c) => c.nascimento && [agora.getMonth(), mesQueVem].includes(Number(c.nascimento.slice(5, 7)) - 1))
    .sort((a, b) => { const k = (c) => ((Number(c.nascimento.slice(5, 7)) - 1 - agora.getMonth() + 12) % 12) * 100 + Number(c.nascimento.slice(8, 10)); return k(a) - k(b); });
  const frequencia = cl.length ? soma(cl, (x) => x.h.visitas) / cl.length : 0;
  const wa = (c, msg) => (can('whatsapp') && c.telefone ? `<a class="btn btn-sm btn-wa" target="_blank" rel="noopener" href="${e(waLink(c.telefone, msg))}" aria-label="WhatsApp de ${e(c.nome)}">${IC.wa}</a>` : '');
  const ult = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
  box.innerHTML = `<div class="stack" style="gap:18px">
    <div class="row" style="align-items:flex-start;gap:18px">
      <div class="card stack" style="flex:1 1 380px;min-width:0;gap:4px">
        <div class="row" style="justify-content:space-between;padding-bottom:6px"><div style="font-weight:600">Melhores clientes</div><span class="small muted">desde o início · média de ${frequencia.toFixed(1).replace('.', ',')} visitas por cliente</span></div>
        ${top.length ? top.map((x, i) => `<div class="list-row"><span class="gold" style="width:18px;font-weight:700">${i + 1}</span>
          <div style="flex:1;min-width:0"><div style="font-weight:600">${e(x.c.nome)}</div><div class="small muted">${x.h.visitas} visita${x.h.visitas === 1 ? '' : 's'}${din ? ' · ' + money(x.h.gasto) : ''} · última ${ult(x.h.ultima)}</div></div>${wa(x.c, `Olá, ${x.c.nome.split(' ')[0]}! Aqui é da ${P.barb.nome}. Obrigado por ser nosso cliente!`)}</div>`).join('') : '<p class="muted small">Ainda sem atendimentos concluídos.</p>'}
      </div>
      <div class="card stack" style="flex:1 1 380px;min-width:0;gap:4px">
        <div class="row" style="justify-content:space-between;padding-bottom:6px"><div style="font-weight:600">Clientes sumidos <span class="small muted">(${sumidos.length})</span></div>
          <label class="small row no-print" style="gap:6px">sem vir há mais de <select class="inp" id="sumido" style="width:auto;height:34px">${[30, 45, 60, 90].map((d) => `<option ${d === DIAS_SUMIDO ? 'selected' : ''}>${d}</option>`).join('')}</select> dias</label></div>
        ${sumidos.length ? sumidos.map((x) => `<div class="list-row"><div class="avatar" style="width:34px;height:34px;font-size:11px">${e(iniciais(x.c.nome))}</div>
          <div style="flex:1;min-width:0"><div style="font-weight:600">${e(x.c.nome)}</div><div class="small muted">última visita ${ult(x.h.ultima)} · ${Math.floor((agora - x.h.ultima) / 86400000)} dias</div></div>${wa(x.c, `Olá, ${x.c.nome.split(' ')[0]}! Sentimos sua falta aqui na ${P.barb.nome}. Que tal agendar seu horário? ${location.origin}${location.pathname}#/b/${P.barb.slug}`)}</div>`).join('') : '<p class="muted small">Ninguém sumido. Ótimo sinal!</p>'}
      </div>
    </div>
    <div class="card stack" style="gap:4px">
      <div style="font-weight:600;padding-bottom:6px">Aniversariantes deste mês e do próximo <span class="small muted">(${niver.length})</span></div>
      ${niver.length ? `<div class="chips">${niver.map((c) => `<span class="chip" style="display:inline-flex;align-items:center;gap:8px">${e(c.nome.split(' ').slice(0, 2).join(' '))} · ${c.nascimento.slice(8, 10)}/${c.nascimento.slice(5, 7)}${wa(c, `Feliz aniversário, ${c.nome.split(' ')[0]}! 🎉 A ${P.barb.nome} preparou um presente para você. Agende seu horário: ${location.origin}${location.pathname}#/b/${P.barb.slug}`)}</span>`).join('')}</div>` : '<p class="muted small">Nenhum aniversário cadastrado neste período.</p>'}
    </div>
  </div>`;
  const s = $('#sumido'); if (s) s.onchange = () => { R.sumido = Number(s.value); blocoClientes(ctx).catch(erro); };
}

function ligar(ctx, c) {
  const tab = $('#tab');
  tab.onclick = async (ev) => {
    const p = ev.target.closest('[data-per]');
    try {
      if (p) { R.per = p.dataset.per; if (R.per !== 'custom') { R.de = R.ate = null; } await abaRelatorios(ctx); return; }
      if (ev.target.closest('[data-a="aplicar"]')) {
        const [y1, m1, d1] = $('#rde').value.split('-').map(Number), [y2, m2, d2] = $('#rate').value.split('-').map(Number);
        const de = new Date(y1, m1 - 1, d1), ate = new Date(y2, m2 - 1, d2 + 1);
        if (!(ate > de)) throw new Error('A data final precisa ser depois da inicial.');
        if ((ate - de) / 86400000 > 731) throw new Error('Escolha um período de até 2 anos.');
        R.de = de; R.ate = ate; await abaRelatorios(ctx); return;
      }
      const x = ev.target.closest('[data-exp]')?.dataset.exp; if (!x) return;
      if (x === 'pdf') {
        const r = document.documentElement, antes = r.dataset.theme;
        r.dataset.theme = 'light';
        window.addEventListener('afterprint', () => { r.dataset.theme = antes; }, { once: true });
        setTimeout(() => window.print(), 450); return;
      }
      if (x === 'agendamentos') return exportarAgendamentos(ctx, c);
      if (x === 'caixa') return exportarCaixa(ctx, c);
      if (x === 'clientes') return exportarClientes(ctx);
    } catch (err) { erro(err); }
  };
}

// ---------- exportação (CSV que abre direto no Excel e no Google Planilhas) ----------
function baixarCsv(nome, linhas) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const num = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')) : v);
  if (linhas[0]) linhas[0] = linhas[0].map((h) => (h === 'Hora' && tr('Hoje') !== 'Hoje' ? 'Time' : tr(h)));
  const txt = '﻿' + linhas.map((l) => l.map((v) => esc(num(v))).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`Arquivo ${nome} baixado (${linhas.length - 1} linha${linhas.length === 2 ? '' : 's'}).`);
}
const sufixo = (c) => `${dStr(c.de)}_a_${dStr(addDays(c.ate, -1))}`;
const slug = (P) => P.barb.slug || 'barbearia';

function exportarAgendamentos({ P, can }, c) {
  const din = can('caixa'), nomePro = (id) => P.membros.find((m) => m.id === id)?.nome || '';
  const linhas = [['Data', 'Hora', 'Cliente', 'Telefone', 'Serviço', 'Profissional', 'Status', 'Duração (min)', ...(din ? ['Preço', 'Valor pago', 'Forma de pagamento'] : [])]];
  R.dados.ags.forEach((a) => {
    const d = new Date(a.inicio);
    linhas.push([dataBR(d), hhmm(d), a.clientes?.nome || '', a.clientes?.telefone || '', a.servico_nome, nomePro(a.profissional_id), STATUS[a.status] || a.status,
      Math.round((new Date(a.fim) - d) / 60000), ...(din ? [Number(a.preco || 0), a.valor_pago != null ? Number(a.valor_pago) : '', a.forma_pagamento ? FORMAS[a.forma_pagamento] : ''] : [])]);
  });
  baixarCsv(`agendamentos_${slug(P)}_${sufixo(c)}.csv`, linhas);
}

function exportarCaixa({ P }, c) {
  const linhas = [['Data', 'Tipo', 'Categoria', 'Descrição', 'Forma de pagamento', 'Valor']];
  const movs = [
    ...c.concl.map((a) => ({ d: new Date(a.inicio), t: 'Entrada', cat: 'Atendimento', desc: `${a.servico_nome}${a.clientes?.nome ? ' · ' + a.clientes.nome : ''}`, f: a.forma_pagamento, v: valorAt(a) })),
    ...R.dados.lanc.map((l) => ({ d: new Date(l.data), t: { entrada: 'Entrada', saida: 'Saída', retirada: 'Retirada' }[l.tipo], cat: l.categoria, desc: l.descricao || '', f: l.forma_pagamento, v: (l.tipo === 'entrada' ? 1 : -1) * Number(l.valor) }))
  ].sort((a, b) => a.d - b.d);
  movs.forEach((m) => linhas.push([`${dataBR(m.d)} ${hhmm(m.d)}`, m.t, m.cat, m.desc, m.f ? FORMAS[m.f] : '', m.v]));
  linhas.push([], ['', '', '', '', 'Saldo do período', soma(movs, (m) => m.v)]);
  baixarCsv(`caixa_${slug(P)}_${sufixo(c)}.csv`, linhas);
}

async function exportarClientes({ P, can }) {
  if (!R.hist) R.hist = await historicoClientes(P);
  const din = can('caixa'), nomePro = (id) => P.membros.find((m) => m.id === id)?.nome || '';
  const linhas = [['Nome', 'Telefone', 'E-mail', 'Nascimento', 'Cadastro', 'Visitas', ...(din ? ['Total gasto', 'Ticket médio'] : []), 'Primeira visita', 'Última visita', 'Dias desde a última', 'Profissional mais frequente', 'Favorito']];
  const agora = new Date();
  R.dados.clientes.forEach((c) => {
    const h = R.hist.get(c.id);
    const mais = h ? Object.entries(h.pros).sort((a, b) => b[1] - a[1])[0]?.[0] : null;
    const nasc = c.nascimento ? c.nascimento.split('-').reverse().join('/') : '';
    linhas.push([c.nome, c.telefone || '', c.email || '', nasc, c.criado_em ? dataBR(new Date(c.criado_em)) : '', h?.visitas || 0,
      ...(din ? [h ? h.gasto : 0, h ? h.gasto / h.visitas : 0] : []),
      h ? dataBR(h.primeira) : '', h ? dataBR(h.ultima) : '', h ? Math.floor((agora - h.ultima) / 86400000) : '', mais ? nomePro(mais) : '', nomePro(c.profissional_favorito)]);
  });
  baixarCsv(`clientes_${slug(P)}_${dStr(agora)}.csv`, linhas);
}
