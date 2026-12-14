import {
  nomePapel, funcaoDe, linkBarbearia, sb, $, $$, e, app, mount, loading, toast, erro, money, pad, hhmm, WD, MO, dataLonga, startOfDay, addDays, sameDay, toMin,
  iniciais, mascaraTel, soDigitos, waLink, IC, PERMS, PAPEIS, PLANOS, PRECOS, linkPagar, ehPro, LIMITE_PROFS, usuario, sair, ICONES, CATEGORIAS, CATALOGO, botaoTema, contar, aplicarMarca, CORES_MARCA, definirPais, SIM, dm, telPlaceholder, FUSOS, REG, msgPais, tr
} from './lib.js?v=202612141311';
import { BARB_KEY } from './negocio.js?v=202612141311';
import { abaRelatorios } from './relatorios.js?v=202612141311';

const P = { tab: 'agenda', dia: startOfDay(new Date()), sel: null, busca: '' };
const ROW = 34; // px por meia hora

export async function painel() {
  document.title = 'HoraH · Painel';
  loading('Abrindo o painel…');
  const u = await usuario();
  if (!u) { location.hash = '#/entrar'; return; }
  let id = null; try { id = localStorage.getItem(BARB_KEY); } catch (_) {}
  const { data: barbs } = await sb.rpc('minhas_barbearias');
  const minha = (barbs || []).find((b) => b.id === id) || (barbs || [])[0];
  if (!minha) { location.hash = '#/entrar'; return; }
  P.user = u;
  await recarregarBase(minha.id);
  aplicarMarca(P.barb.cor);
  if (!podeTab(P.tab)) P.tab = 'agenda';
  desenhar();
}

async function recarregarBase(id) {
  const [b, m, s] = await Promise.all([
    sb.from('barbearias').select('*').eq('id', id).single(),
    sb.from('membros').select('*').eq('barbearia_id', id).order('nome'),
    sb.from('servicos').select('*').eq('barbearia_id', id).order('ordem').order('nome')
  ]);
  if (b.error) throw b.error; if (m.error) throw m.error; if (s.error) throw s.error;
  P.barb = b.data; P.membros = m.data; P.servicos = s.data;
  definirPais(P.barb.pais);
  P.me = P.membros.find((x) => x.user_id === P.user.id);
  P.papel = P.me?.papel;
}

const can = (k) => P.papel === 'dono' || !!P.barb.permissoes?.[P.papel]?.[k];
const TABS = [
  ['agenda', 'Agenda', () => true],
  ['clientes', 'Clientes', () => can('clientes')],
  ['caixa', 'Caixa', () => can('caixa')],
  ['relatorios', 'Relatórios', () => can('relatorios')],
  ['equipe', 'Equipe e permissões', () => can('equipe')],
  ['personalizar', 'Personalização', () => can('personalizar') || can('servicos')]
];
const podeTab = (t) => TABS.find((x) => x[0] === t)?.[2]();
const pro = () => ehPro(P.barb);
const selo = '';
// tela de "recurso do plano Profissional" com o caminho para mudar de plano
function bloqueioPro(titulo, texto) {
  const link = linkPagar('profissional'), pago = !!P.barb.assinatura_ativa, dono = P.papel === 'dono';
  return `<div class="step card stack pro-lock" style="gap:12px;align-items:flex-start">
    ${selo}<div style="font-family:var(--disp);font-size:22px;font-weight:700">${titulo}</div>
    <p class="muted" style="margin:0;max-width:560px">${texto}</p>
    ${dono ? (pago && link ? `<a class="btn btn-gold" href="${e(link)}" target="_blank" rel="noopener">Mudar para o Profissional</a><span class="small muted">Use no pagamento o mesmo e-mail do seu login no HoraH.</span>` : `<button class="btn btn-gold" data-irplano>Mudar para o Profissional</button>`) : '<span class="small muted">Fale com o dono da barbearia para mudar de plano.</span>'}
  </div>`;
}
const profissionais = () => P.membros.filter((m) => m.atende && m.ativo && (can('agenda_todos') || m.id === P.me?.id));
const linkCliente = () => linkBarbearia(P.barb.slug);

// Mostra o app do cliente num celular, sem login e sem salvar nada
function verComoCliente() {
  const url = '/#/b/' + P.barb.slug + '?ver=1';
  const dlg = document.createElement('dialog');
  dlg.className = 'preview-dlg';
  dlg.innerHTML = `<div class="preview-wrap">
    <div class="phone-frame"><iframe src="${e(url)}" title="App do cliente"></iframe></div>
    <div class="row" style="gap:8px;justify-content:center">
      <button class="btn btn-sm" data-p="recarregar">Recarregar</button>
      <a class="btn btn-sm" href="${e(url)}" target="_blank" rel="noopener">Abrir em nova aba</a>
      <button class="btn btn-sm btn-gold" data-p="fechar">Fechar</button>
    </div></div>`;
  document.body.appendChild(dlg); dlg.showModal();
  const fr = dlg.querySelector('iframe');
  dlg.onclick = (ev) => {
    const b = ev.target.closest('[data-p]')?.dataset.p;
    if (b === 'recarregar') fr.contentWindow.location.reload();
    if (b === 'fechar' || ev.target === dlg) dlg.close();
  };
  dlg.addEventListener('close', () => dlg.remove());
}

function avisoPlano() {
  const b = P.barb, pl = PLANOS[b.plano] || PLANOS.essencial, agora = new Date(), link = linkPagar(b.plano);
  const US = b.pais === 'US', item = US ? 'Seu plano' : 'Sua assinatura';
  const tri = linkPagar(null, 'tri');
  const pagar = (txt) => (link ? `<div class="banner-acoes"><a class="btn btn-gold" href="${e(link)}" target="_blank" rel="noopener">${txt}</a>${tri ? `<a class="btn" href="${e(tri)}" target="_blank" rel="noopener">3 meses por ${money(PRECOS[US ? 'US' : 'BR'].tri)}</a>` : ''}<span class="small">Use no pagamento o mesmo e-mail do seu login no HoraH.</span></div>` : '');
  const caixa = (erro, msg, txt) => `<div class="banner"${erro ? ' style="background:var(--errbg);color:var(--err2)"' : ''}><div>${msg}</div>${pagar(txt)}</div>`;
  if (b.assinatura_ativa) {
    if (!b.pago_ate) return '';
    const v = new Date(b.pago_ate), dv = Math.ceil((v - agora) / 86400000);
    if (dv > 5) return '';
    if (dv > 0) return caixa(false, `${item} vence em ${dv} ${dv === 1 ? 'dia' : 'dias'} (${dm(v)}). Renove para a agenda online não pausar.`, 'Renovar agora');
    return caixa(true, `${item} venceu e a agenda online está pausada para os clientes. Renove o plano ${e(pl.nome)} (${money(pl.preco)}/mês) para reativar.`, 'Renovar agora');
  }
  const fim = new Date(b.teste_ate); const dias = Math.ceil((fim - agora) / 86400000);
  if (dias <= 0) return caixa(true, `Seu teste grátis terminou. A agenda online está pausada para os clientes. Para ativar o plano ${e(pl.nome)} (${money(pl.preco)}/mês), ${link ? 'faça o pagamento.' : 'fale com a HoraH.'}`, 'Ativar meu plano');
  return caixa(false, `Teste grátis: ${dias} ${dias === 1 ? 'dia restante' : 'dias restantes'} (até ${dm(fim)}) · plano ${e(pl.nome)}, ${money(pl.preco)}/mês depois.`, 'Ativar meu plano');
}

function desenhar() {
  definirPais(P.barb.pais);
  const navX = document.querySelector('.dash .side')?.scrollLeft || 0;
  const titulos = {
    agenda: ['Agenda', can('agenda_todos') ? 'Arraste um horário para remarcar' : 'Você está vendo só a sua agenda'],
    clientes: ['Clientes', 'Quem vem e quem faz aniversário este mês'],
    caixa: ['Caixa', 'Entradas, saídas, retiradas e comissões'],
    relatorios: ['Relatórios', 'Métricas do negócio e exportação de dados'],
    equipe: ['Equipe e permissões', 'Convide pessoas e defina o que cada papel pode fazer'],
    personalizar: ['Personalização', 'Capa, serviços, preços e horários da sua barbearia']
  }[P.tab];
  mount(`<div class="dash">
    <nav class="side" aria-label="Menu do painel">
      <div class="brand" style="padding:0 10px 18px"><a class="wordmark" href="#/painel">Hora<span>H</span></a><div class="small muted" style="margin-top:4px">${e(P.barb.nome)}</div><div class="small gold" style="margin-top:2px">${e(funcaoDe(P.me || { papel: P.papel }, P.barb.cena))}</div></div>
      ${TABS.filter((t) => t[2]()).map(([id, nome]) => `<button class="nav ${P.tab === id ? 'on' : ''}" data-tab="${id}" aria-current="${P.tab === id ? 'page' : 'false'}"><i></i>${nome}</button>`).join('')}
      <div class="linkbox card" style="margin-top:auto;padding:14px">
        <div class="small muted">Link dos clientes</div>
        <div class="small gold" style="word-break:break-all;margin:4px 0 10px">${e(linkCliente().replace(/^https?:\/\//, ''))}</div>
        <button class="btn btn-sm btn-gold" data-a="vercliente" style="width:100%;margin-bottom:8px">Ver como cliente</button>
        <div class="row" style="gap:8px"><button class="btn btn-sm" data-a="copiar">Copiar</button><a class="btn btn-sm btn-ghost" href="${e(linkCliente())}" target="_blank" rel="noopener">Abrir</a></div>
      </div>
      <a class="nav" href="ajuda.html" target="_blank" rel="noopener"><i></i>Ajuda</a>
      <div class="row" style="gap:8px;flex-wrap:nowrap">${botaoTema()}<button class="nav" data-a="sair" style="flex:1"><i style="background:transparent"></i>Sair</button></div>
    </nav>
    <main class="main">
      <div><h1 style="font-size:26px;font-weight:700">${titulos[0]}</h1><div class="muted" style="margin-top:4px;font-size:14px">${titulos[1]}</div></div>
      ${avisoPlano()}
      <div id="tab"><div class="loading" style="min-height:200px"><div class="spin"></div></div></div>
    </main>
  </div>`);
  const side = $('.dash .side');
  if (side) { side.scrollLeft = navX; const on = side.querySelector('.nav.on'); if (on && (on.offsetLeft < side.scrollLeft || on.offsetLeft + on.offsetWidth > side.scrollLeft + side.clientWidth)) side.scrollTo({ left: on.offsetLeft - 12, behavior: 'smooth' }); }
  animarTab();
  app().onclick = async (ev) => {
    const t = ev.target.closest('[data-tab]'); if (t) { if (t.dataset.tab === P.tab) return; P.tab = t.dataset.tab; P.sel = null; desenhar(); return; }
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (a === 'sair') { try { localStorage.removeItem(BARB_KEY); } catch (_) {} await sair(); }
    if (ev.target.closest('[data-irplano]')) { P.tab = 'personalizar'; P.sub = 'identidade'; desenhar(); return; }
    if (a === 'vercliente') return verComoCliente();
    const ch = ev.target.closest('[data-chamei]');
    if (ch) { ch.closest('.list-row')?.classList.add('foi'); try { const v = JSON.parse(localStorage.getItem(CHAMADOS_KEY) || '{}'); v[ch.dataset.chamei] = Date.now(); localStorage.setItem(CHAMADOS_KEY, JSON.stringify(v)); } catch (_) {} setTimeout(() => { P.chamar = (P.chamar || []).filter((c) => c.id !== ch.dataset.chamei); if (P.tab === 'agenda') desenharAgenda(); }, 400); }
    if (a === 'copiar') { try { await navigator.clipboard.writeText(linkCliente()); toast('Link copiado!'); } catch (_) { prompt('Copie o link:', linkCliente()); } }
  };
  ({ agenda: abaAgenda, clientes: abaClientes, caixa: abaCaixa, relatorios: async () => { if (pro()) return abaRelatorios({ P, can }); $('#tab').innerHTML = bloqueioPro('Relatórios completos', 'Faturamento com comparação de períodos, ticket médio, horários de pico, desempenho de cada profissional, melhores clientes, quem sumiu, aniversariantes e exportação para planilha. O resumo do dia continua na Agenda e no Caixa.'); }, equipe: abaEquipe, personalizar: abaPersonalizar })[P.tab]().then(fimAnim, (er) => { fimAnim(); erro(er); });
}

// A animação de entrada roda quando a aba abre. Cliques dentro da aba redesenham sem repetir o efeito.
let animT;
function animarTab() { clearTimeout(animT); $('#tab')?.classList.add('anim'); }
function fimAnim() { clearTimeout(animT); animT = setTimeout(() => $('#tab')?.classList.remove('anim'), 1100); }

// =====================================================================
// AGENDA
// =====================================================================
function faixaDoDia(d) {
  const h = P.barb.horarios?.[String(d.getDay())];
  if (h) return [Math.floor(toMin(h[0]) / 60) * 60, Math.ceil(toMin(h[1]) / 60) * 60];
  return [8 * 60, 20 * 60];
}

function minutosNoDia(t, dia) {
  const diff = (t - dia) / 60000;
  return Math.max(0, Math.min(24 * 60, diff));
}

async function abaAgenda() {
  const d = P.dia, de = d.toISOString(), ate = addDays(d, 1).toISOString();
  const { data, error } = await sb.from('agendamentos')
    .select('id,inicio,fim,status,servico_nome,servico_id,preco,valor_pago,forma_pagamento,profissional_id,cliente_id,clientes(nome,telefone)')
    .eq('barbearia_id', P.barb.id).gte('inicio', de).lt('inicio', ate).neq('status', 'cancelado').order('inicio');
  if (error) throw error;
  P.ags = data || [];
  const { data: bl } = await sb.from('bloqueios').select('id,profissional_id,inicio,fim,motivo').eq('barbearia_id', P.barb.id).lt('inicio', ate).gt('fim', de);
  P.bloqs = bl || [];
  P.chamar = null;
  if (pro() && can('whatsapp')) P.chamar = await clientesParaChamar().catch(() => null);
  desenharAgenda();
}

// Profissional: clientes que não voltam há X dias (padrão 13) e não têm horário marcado
const CHAMADOS_KEY = 'horah_chamados';
async function clientesParaChamar() {
  const dias = Number(P.barb.regras?.alerta_dias || 13);
  const de = addDays(new Date(), -120).toISOString();
  const { data, error } = await sb.from('agendamentos').select('cliente_id,inicio,status,profissional_id,clientes(nome,telefone)')
    .eq('barbearia_id', P.barb.id).gte('inicio', de).neq('status', 'cancelado').order('inicio', { ascending: false });
  if (error) throw error;
  const agora = Date.now(), por = new Map();
  for (const a of data || []) {
    const t = new Date(a.inicio).getTime(), c = por.get(a.cliente_id) || { ult: null, fut: false, pro: null, cli: a.clientes };
    if (t > agora && a.status === 'marcado') c.fut = true;
    else if (t <= agora && a.status !== 'falta' && !c.ult) { c.ult = t; c.pro = a.profissional_id; }
    por.set(a.cliente_id, c);
  }
  let vistos = {}; try { vistos = JSON.parse(localStorage.getItem(CHAMADOS_KEY) || '{}'); } catch (_) {}
  const meu = !can('agenda_todos') && P.me ? P.me.id : null;
  return [...por.entries()].map(([id, c]) => ({ id, ...c, dias: c.ult ? Math.floor((agora - c.ult) / 86400000) : 0 }))
    .filter((c) => c.ult && !c.fut && c.dias >= dias && c.cli?.telefone && (!meu || c.pro === meu) && !(vistos[c.id] && agora - vistos[c.id] < 7 * 86400000))
    .sort((a, b) => a.dias - b.dias).slice(0, 12);
}
function blocoChamar() {
  const l = P.chamar; if (!l || !l.length) return '';
  const dias = Number(P.barb.regras?.alerta_dias || 13);
  return `<details class="card chamar" ${l.length <= 3 ? 'open' : ''}><summary class="row" style="justify-content:space-between;cursor:pointer;list-style:none">
      <span style="font-weight:600">Clientes para chamar <span class="pill">${l.length}</span> ${selo}</span><span class="small muted">sem agendar há ${dias}+ dias</span></summary>
    <div class="stack" style="gap:2px;margin-top:10px">${l.map((c) => `<div class="list-row">
      <div class="avatar" style="width:36px;height:36px;font-size:12px">${e(iniciais(c.cli.nome))}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:600">${e(c.cli.nome)}</div><div class="small muted">Última visita há ${c.dias} dias</div></div>
      <a class="btn btn-sm btn-wa" target="_blank" rel="noopener" data-chamei="${c.id}" href="${e(waLink(c.cli.telefone, (REG.pais === 'US' ? `Hi ${c.cli.nome.split(' ')[0]}! It's ${P.barb.nome}. It's been a while since your last visit. Want to book your next one? ${linkCliente()}` : `Oi, ${c.cli.nome.split(' ')[0]}! Tudo bem? Aqui é da ${P.barb.nome}. Faz um tempinho que você não aparece. Quer agendar? ${linkCliente()}`)))}">${IC.wa} Chamar</a>
    </div>`).join('')}</div></details>`;
}

function desenharAgenda() {
  const d = P.dia, pros = profissionais(), [ini, fim] = faixaDoDia(d);
  const visiveis = P.ags.filter((a) => pros.some((p) => p.id === a.profissional_id));
  const slots = (fim - ini) / 30, alt = slots * ROW;
  const ocupadas = visiveis.reduce((s, a) => s + Math.ceil((new Date(a.fim) - new Date(a.inicio)) / 1800000), 0);
  const aberto = !!P.barb.horarios?.[String(d.getDay())];
  const proximo = visiveis.find((a) => new Date(a.inicio) > new Date());
  const kpis = [
    ['Agendamentos', String(visiveis.length)],
    ['Horários livres', aberto ? String(Math.max(0, pros.length * slots - ocupadas)) : 'Fechado'],
    can('caixa') ? ['Previsto no dia', money(visiveis.reduce((s, a) => s + Number(a.preco || 0), 0))] : ['Próximo', proximo ? hhmm(new Date(proximo.inicio)) : '—']
  ];
  const agora = new Date(), nowMin = agora.getHours() * 60 + agora.getMinutes();
  const sel = P.ags.find((a) => a.id === P.sel);
  const edit = can('editar_agenda');
  const podeNovo = edit && can('clientes');
  $('#tab').innerHTML = `<div class="step stack" style="gap:18px">
    <div class="row" style="justify-content:space-between">
      <div class="row" style="gap:8px">
        <button class="btn btn-sm" data-a="dia" data-n="-1" aria-label="Dia anterior">‹</button>
        <button class="btn btn-sm" data-a="hoje">Hoje</button>
        <button class="btn btn-sm" data-a="dia" data-n="1" aria-label="Próximo dia">›</button>
        <input type="date" class="inp" id="diaPick" style="height:40px;width:auto" value="${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}" aria-label="Escolher dia">
        <span style="font-weight:600">${e(dataLonga(d).replace(/^./, (c) => c.toUpperCase()))}</span>
      </div>
      <div class="row" style="gap:8px">${edit ? '<button class="btn btn-sm" data-a="bloquear">Bloquear período</button>' : ''}${podeNovo ? '<button class="btn btn-gold btn-sm" data-a="novo">+ Novo horário</button>' : ''}</div>
    </div>
    <div class="kpis stagger">${kpis.map(([l, v], i) => `<div class="kpi tilt"><div class="small muted">${l}</div><div class="v" data-contar ${i === 2 ? 'style="color:var(--gold)"' : ''}>${v}</div></div>`).join('')}</div>
    ${blocoChamar()}
    ${sel ? detalhe(sel) : ''}
    ${pros.length === 0 ? `<div class="card muted">Nenhum profissional atende na agenda ainda. ${can('equipe') ? 'Vá em <b>Equipe e permissões</b> e marque quem atende.' : ''}</div>` : `
    <div class="cal"><div class="cal-in">
      <div class="hours">${[...Array(slots / 2)].map((_, i) => `<div style="height:${ROW * 2}px">${pad((ini / 60) + i)}:00</div>`).join('')}</div>
      ${pros.map((p) => `<div class="col">
        <div class="col-h"><span class="mini">${e(iniciais(p.nome))}</span>${e(p.nome.split(' ')[0])}</div>
        <div class="col-b" data-pro="${p.id}" style="height:${alt}px">
          ${visiveis.filter((a) => a.profissional_id === p.id).map((a) => {
            const ai = new Date(a.inicio), af = new Date(a.fim);
            const top = ((ai.getHours() * 60 + ai.getMinutes() - ini) / 30) * ROW;
            const h = ((af - ai) / 1800000) * ROW;
            return `<div class="ap ${a.status}${P.movido === a.id ? ' assenta' : ''}" role="button" tabindex="0" data-ap="${a.id}" draggable="${edit}" style="top:${top + 2}px;height:${Math.max(h - 4, 26)}px">
              ${h < 46 ? `<b class="one">${hhmm(ai)} · ${e(a.clientes?.nome || 'Cliente')} · ${e(a.servico_nome)}</b>` : `<b>${hhmm(ai)} · ${e(a.clientes?.nome || 'Cliente')}</b><span>${e(a.servico_nome)}${a.status !== 'marcado' ? ' · ' + e(a.status) : ''}</span>`}</div>`;
          }).join('')}
          ${P.barb.pausa ? (() => { const a = Math.max(ini, toMin(P.barb.pausa.inicio)), b = Math.min(fim, toMin(P.barb.pausa.fim)); return b > a ? `<div class="pausa-band" style="top:${((a - ini) / 30) * ROW}px;height:${((b - a) / 30) * ROW}px" title="Pausa"></div>` : ''; })() : ''}
          ${(P.bloqs || []).filter((k) => !k.profissional_id || k.profissional_id === p.id).map((k) => {
            const bi = Math.max(ini, minutosNoDia(new Date(k.inicio), d)), bf = Math.min(fim, minutosNoDia(new Date(k.fim), d));
            return bf > bi ? `<div class="bloq" style="top:${((bi - ini) / 30) * ROW + 2}px;height:${Math.max(((bf - bi) / 30) * ROW - 4, 22)}px">${IC.lock} ${e(k.motivo || 'Bloqueado')}</div>` : '';
          }).join('')}
          ${sameDay(d, agora) && nowMin >= ini && nowMin <= fim ? `<div class="nowline" style="top:${((nowMin - ini) / 30) * ROW}px"></div>` : ''}
        </div></div>`).join('')}
    </div></div>`}
  </div>`;

  contar($('#tab'));
  const tab = $('#tab');
  tab.onkeydown = (ev) => { const ap = ev.target.closest('[data-ap]'); if (ap && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); ap.click(); } };
  $('#diaPick').onchange = (ev) => { const [y, m, dd] = ev.target.value.split('-').map(Number); if (y) { P.dia = new Date(y, m - 1, dd); P.sel = null; abaAgenda().catch(erro); } };
  tab.onclick = async (ev) => {
    const ap = ev.target.closest('[data-ap]');
    if (ap) { P.sel = ap.dataset.ap; desenharAgenda(); const dt = $('#tab .detail'); if (dt) { dt.classList.add('surge'); const r = dt.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight - 160) dt.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
    const b = ev.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    try {
      if (a === 'dia') { P.dia = addDays(P.dia, Number(b.dataset.n)); P.sel = null; await abaAgenda(); }
      if (a === 'hoje') { P.dia = startOfDay(new Date()); P.sel = null; await abaAgenda(); }
      if (a === 'fechar') { P.sel = null; desenharAgenda(); }
      if (a === 'status') { if (b.dataset.s === 'concluido') abrirPagamento(P.ags.find((x) => x.id === b.dataset.id)); else await mudarStatus(b.dataset.id, b.dataset.s); }
      if (a === 'wa') { const msg = $('#wamsg').value; window.open(waLink(b.dataset.tel, msg), '_blank', 'noopener'); }
      if (a === 'novo') novoHorario();
      if (a === 'bloquear') novoBloqueio(() => abaAgenda().catch(erro), P.dia);
    } catch (err) { erro(err); }
  };
  if (!edit) return;
  let arrastando = null;
  P.movido = null;
  $$('.ap', tab).forEach((el) => { el.addEventListener('dragstart', (ev) => { arrastando = el.dataset.ap; ev.dataTransfer.setData('text/plain', arrastando); requestAnimationFrame(() => el.classList.add('lev')); }); el.addEventListener('dragend', () => el.classList.remove('lev')); });
  $$('.col-b', tab).forEach((col) => {
    col.addEventListener('dragover', (ev) => { ev.preventDefault(); col.classList.add('drop'); });
    col.addEventListener('dragleave', () => col.classList.remove('drop'));
    col.addEventListener('drop', async (ev) => {
      ev.preventDefault(); col.classList.remove('drop');
      const id = arrastando || ev.dataTransfer.getData('text/plain'); if (!id) return;
      const ag = P.ags.find((x) => x.id === id); if (!ag) return;
      const r = col.getBoundingClientRect();
      const slot = Math.max(0, Math.min(slots - 1, Math.floor((ev.clientY - r.top) / ROW)));
      const novoIni = new Date(P.dia); novoIni.setHours(0, ini + slot * 30, 0, 0);
      const dur = new Date(ag.fim) - new Date(ag.inicio);
      const { error } = await sb.from('agendamentos').update({ inicio: novoIni.toISOString(), fim: new Date(novoIni.getTime() + dur).toISOString(), profissional_id: col.dataset.pro }).eq('id', id);
      if (error) { erro(/conflito|exclu/i.test(error.message) ? new Error('Já existe um horário nesse período para esse profissional.') : error); return; }
      P.movido = id;
      toast('Horário remarcado para ' + hhmm(novoIni) + '.');
      await abaAgenda();
    });
  });
}

function detalhe(a) {
  const ai = new Date(a.inicio), pro = P.membros.find((m) => m.id === a.profissional_id);
  const tel = a.clientes?.telefone;
  const msg = `Olá, ${(a.clientes?.nome || '').split(' ')[0]}! Aqui é da ${P.barb.nome}, sobre seu horário de ${sameDay(ai, new Date()) ? 'hoje' : dataLonga(ai)} às ${hhmm(ai)} (${a.servico_nome}).`;
  const edit = can('editar_agenda');
  return `<div class="detail step">
    <div class="avatar" style="width:48px;height:48px">${e(iniciais(a.clientes?.nome))}</div>
    <div style="flex:1 1 220px;min-width:0">
      <div style="font-size:16px;font-weight:600">${e(a.clientes?.nome || 'Cliente')}</div>
      <div class="small" style="color:var(--tx2);margin-top:3px">${e(a.servico_nome)} · ${hhmm(ai)} com ${e(pro?.nome || '')}${can('caixa') ? ' · ' + money(a.preco) : ''}</div>
      ${tel ? `<div class="small muted" style="margin-top:3px">WhatsApp ${e(tel)}</div>` : ''}
    </div>
    ${can('whatsapp') && tel ? `<div style="flex:2 1 280px;min-width:0" class="field"><label for="wamsg">Mensagem (edite antes de enviar)</label><input id="wamsg" class="inp" value="${e(msgPais(msg))}"></div>
      <button class="btn btn-wa" data-a="wa" data-tel="${e(tel)}">${IC.wa} Enviar no WhatsApp</button>` : ''}
    ${edit ? `<div class="row" style="gap:8px;flex-basis:100%">
      <button class="btn btn-sm" data-a="status" data-id="${a.id}" data-s="concluido">Concluído</button>
      <button class="btn btn-sm" data-a="status" data-id="${a.id}" data-s="falta">Faltou</button>
      <button class="btn btn-sm btn-ghost" data-a="status" data-id="${a.id}" data-s="cancelado">Cancelar horário</button>
      ${a.status !== 'marcado' ? `<button class="btn btn-sm btn-ghost" data-a="status" data-id="${a.id}" data-s="marcado">Voltar para marcado</button>` : ''}
    </div>` : ''}
    <button class="btn btn-sm btn-ghost" data-a="fechar" aria-label="Fechar" style="position:relative">✕</button>
  </div>`;
}

async function mudarStatus(id, s) {
  if (s === 'cancelado' && !confirm('Cancelar este horário? Ele some da agenda.')) return;
  const mud = { status: s }; if (s === 'marcado') Object.assign(mud, { valor_pago: null, forma_pagamento: null, pago_em: null });
  const { error } = await sb.from('agendamentos').update(mud).eq('id', id);
  if (error) throw error;
  if (s === 'cancelado') P.sel = null;
  toast({ concluido: 'Marcado como concluído.', falta: 'Marcado como falta.', cancelado: 'Horário cancelado.', marcado: 'Voltou para marcado.' }[s]);
  await abaAgenda();
}

async function novoHorario() {
  let clientes = [];
  if (can('clientes')) { const { data } = await sb.from('clientes').select('id,nome,telefone').eq('barbearia_id', P.barb.id).order('nome'); clientes = data || []; }
  const pros = profissionais(), svcs = P.servicos.filter((s) => s.ativo);
  if (!svcs.length) return toast('Cadastre um serviço em Personalização primeiro.', true);
  const d = P.dia;
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `<form method="dialog" id="fNovo" class="stack" style="gap:14px">
    <h2 style="font-size:20px">Novo horário</h2>
    ${can('clientes') ? `<div class="field"><label for="nc">Cliente</label><select class="inp" id="nc"><option value="">+ Cliente novo</option>${clientes.map((c) => `<option value="${c.id}">${e(c.nome)}${c.telefone ? ' · ' + e(c.telefone) : ''}</option>`).join('')}</select></div>
    <div class="grid2" id="novoCli"><div class="field"><label for="ncn">Nome</label><input class="inp" id="ncn"></div><div class="field"><label for="nct">Celular</label><input class="inp" id="nct" type="tel" inputmode="tel"></div></div>`
    : '<p class="small muted" style="margin:0">Seu papel não pode cadastrar clientes. Peça a quem pode.</p>'}
    <div class="field"><label for="ns">Serviço</label><select class="inp" id="ns">${svcs.map((s) => `<option value="${s.id}">${e(s.nome)} · ${s.duracao_min} min</option>`).join('')}</select></div>
    <div class="field"><label for="np">Profissional</label><select class="inp" id="np">${pros.map((p) => `<option value="${p.id}">${e(p.nome)}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label for="nd">Dia</label><input class="inp" id="nd" type="date" required value="${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}"></div>
    <div class="field"><label for="nh">Hora</label><input class="inp" id="nh" type="time" required step="300" value="09:00"></div></div>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn btn-gold" value="ok" ${can('clientes') ? '' : 'disabled'}>Salvar</button></div>
  </form>`;
  document.body.appendChild(dlg); dlg.showModal();
  const nc = $('#nc', dlg); if (nc) nc.onchange = () => $('#novoCli', dlg).classList.toggle('hidden', !!nc.value);
  const nct = $('#nct', dlg); if (nct) nct.oninput = () => (nct.value = mascaraTel(nct.value));
  dlg.addEventListener('close', async () => {
    const ok = dlg.returnValue === 'ok';
    const v = (s) => $(s, dlg)?.value;
    dlg.remove();
    if (!ok) return;
    try {
      let cid = v('#nc');
      if (!cid) {
        if (!v('#ncn')?.trim()) return toast('Informe o nome do cliente.', true);
        const { data, error } = await sb.from('clientes').insert({ barbearia_id: P.barb.id, nome: v('#ncn').trim(), telefone: v('#nct') ? mascaraTel(v('#nct')) : null }).select('id').single();
        if (error) throw error; cid = data.id;
      }
      const s = svcs.find((x) => x.id === v('#ns'));
      const [y, m, dd] = v('#nd').split('-').map(Number), [hh, mi] = v('#nh').split(':').map(Number);
      const inicio = new Date(y, m - 1, dd, hh, mi);
      const { error } = await sb.from('agendamentos').insert({
        barbearia_id: P.barb.id, cliente_id: cid, profissional_id: v('#np'), servico_id: s.id, servico_nome: s.nome, preco: s.preco,
        inicio: inicio.toISOString(), fim: new Date(inicio.getTime() + s.duracao_min * 60000).toISOString()
      });
      if (error) throw (/exclu|conflito/i.test(error.message) ? new Error('Já existe um horário nesse período para esse profissional.') : error);
      toast('Horário criado.');
      P.dia = startOfDay(inicio); await abaAgenda();
    } catch (err) { erro(err); }
  });
}

// =====================================================================
// CLIENTES
// =====================================================================
async function abaClientes() {
  const cl = await sb.from('clientes').select('id,nome,telefone,nascimento,email,criado_em').eq('barbearia_id', P.barb.id).order('nome');
  if (cl.error) throw cl.error;
  P.clientes = cl.data || [];
  P.fid = {};
  if (pro() && P.barb.regras?.fid_ativo) { const { data } = await sb.rpc('fidelidade_painel', { p_barb: P.barb.id }); (data || []).forEach((x) => { P.fid[x.cliente_id] = x; }); }
  desenharClientes();
}

function cartaoMini(c) {
  const f = P.fid?.[c.id]; if (!f) return '';
  const meta = Number(P.barb.regras?.fid_meta || 10), n = Math.min(f.cortes, meta);
  if (f.cortes >= meta) return `<button class="btn btn-sm btn-gold" data-resgatar="${c.id}" title="Cartão completo" aria-label="Entregar prêmio do cartão fidelidade">🎁 Prêmio</button>`;
  return `<span class="pill fid-pill" title="Cartão fidelidade">${n}/${meta}</span>`;
}
function desenharClientes() {
  const q = P.busca.trim().toLowerCase(), mesAtual = new Date().getMonth();
  const lista = P.clientes.filter((c) => !q || c.nome.toLowerCase().includes(q) || (c.telefone || '').includes(q));
  const niver = (c) => c.nascimento && Number(c.nascimento.slice(5, 7)) - 1 === mesAtual;
  $('#tab').innerHTML = `<div class="step card stack" style="gap:10px">
      <div class="row" style="justify-content:space-between"><label for="busca" style="font-weight:600">Clientes <span class="muted small">(${P.clientes.length})</span></label>
        <input id="busca" class="inp busca" type="search" placeholder="Buscar por nome ou telefone" style="height:42px" value="${e(P.busca)}"></div>
      ${P.clientes.some(niver) ? `<div class="banner">Aniversariantes do mês: ${P.clientes.filter(niver).map((c) => e(c.nome.split(' ')[0]) + ' (' + dm(new Date(c.nascimento + 'T12:00')) + ')').join(', ')}</div>` : ''}
      <div class="stagger">${lista.length ? lista.map((c) => `<div class="list-row cli-row">
        <div class="avatar" style="width:38px;height:38px;font-size:12px">${e(iniciais(c.nome))}</div>
        <div class="cli-info"><div class="cli-nome">${e(c.nome)}</div><div class="small muted cli-contato">${e(c.telefone || 'sem telefone')}${c.email ? `<span class="cli-mail"> · ${e(c.email)}</span>` : ''}</div>
          ${niver(c) ? `<span class="pill" style="margin-top:6px">Aniversário ${dm(new Date(c.nascimento + 'T12:00'))}</span>` : ''}</div>
        <div class="cli-acoes">${cartaoMini(c)}
        ${can('whatsapp') && c.telefone ? `<a class="btn btn-sm btn-wa" target="_blank" rel="noopener" href="${e(waLink(c.telefone, `Olá, ${c.nome.split(' ')[0]}! Aqui é da ${P.barb.nome}.`))}" aria-label="WhatsApp de ${e(c.nome)}">${IC.wa}</a></div>` : ''}
      </div>`).join('') : '<p class="muted">Nenhum cliente ainda. Eles aparecem aqui quando agendam pelo link.</p>'}</div>
  </div>`;
  $('#tab').querySelectorAll('[data-resgatar]').forEach((x) => (x.onclick = async () => {
    const c = P.clientes.find((k) => k.id === x.dataset.resgatar);
    if (!confirm(`Entregar o prêmio do cartão fidelidade para ${c.nome}? (${P.barb.regras?.fid_premio || (REG.pais === 'US' ? '1 free haircut' : '1 corte grátis')}) O cartão volta para zero.`)) return;
    try { const { error } = await sb.rpc('fidelidade_resgatar', { p_barb: P.barb.id, p_cliente: c.id }); if (error) throw error; toast('Prêmio entregue. Cartão zerado.'); await abaClientes(); } catch (err) { erro(err); }
  }));
  const b = $('#busca');
  if (b) b.oninput = () => { P.busca = b.value; const pos = b.selectionStart; desenharClientes(); const nb = $('#busca'); nb.focus(); nb.setSelectionRange(pos, pos); };
}

// =====================================================================
// CAIXA
// =====================================================================
const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', credito: 'Crédito', debito: 'Débito', outro: 'Outro', anotar: 'Anotado' };
// Pix só existe no Brasil: nos EUA a forma de pagamento não aparece para escolher
const formasPais = () => Object.entries(FORMAS).filter(([k]) => k !== 'anotar' && !(k === 'pix' && REG.pais === 'US'));
const dataPg = (a) => new Date(a.pago_em || a.inicio);
const CATS = {
  entrada: ['Venda de produto', 'Serviço avulso', 'Gorjeta', 'Outros'],
  saida: ['Aluguel', 'Produtos e materiais', 'Contas (luz, água, internet)', 'Comissão', 'Salários', 'Marketing', 'Impostos e taxas', 'Manutenção', 'Outros'],
  retirada: ['Retirada do dono', 'Sangria do caixa', 'Outros']
};
const TIPO_TXT = { entrada: 'Entrada', saida: 'Saída', retirada: 'Retirada' };
const CX = { periodo: 'mes', ref: startOfDay(new Date()) };

function faixaCaixa() {
  const r = CX.ref;
  if (CX.periodo === 'hoje') return [startOfDay(r), addDays(startOfDay(r), 1), dataLonga(r).replace(/^./, (c) => c.toUpperCase())];
  if (CX.periodo === 'semana') { const seg = addDays(startOfDay(r), -((r.getDay() + 6) % 7)); const dom = addDays(seg, 6); return [seg, addDays(seg, 7), `${dm(seg)} a ${dm(dom)}`]; }
  const ini = new Date(r.getFullYear(), r.getMonth(), 1);
  return [ini, new Date(r.getFullYear(), r.getMonth() + 1, 1), ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][r.getMonth()] + ' de ' + r.getFullYear()];
}

async function abaCaixa() {
  const [de, ate] = faixaCaixa();
  const cols = 'id,inicio,status,servico_nome,preco,valor_pago,forma_pagamento,pago_em,profissional_id,clientes(nome,telefone)';
  const [ag, rc, an, lc] = await Promise.all([
    sb.from('agendamentos').select(cols)
      .eq('barbearia_id', P.barb.id).gte('inicio', de.toISOString()).lt('inicio', ate.toISOString()).in('status', ['marcado', 'concluido']),
    // anotados de períodos anteriores que foram pagos neste período
    sb.from('agendamentos').select(cols).eq('barbearia_id', P.barb.id).eq('status', 'concluido')
      .gte('pago_em', de.toISOString()).lt('pago_em', ate.toISOString()).lt('inicio', de.toISOString()),
    // tudo o que está anotado e ainda não foi pago, de qualquer data
    sb.from('agendamentos').select(cols).eq('barbearia_id', P.barb.id).eq('status', 'concluido').eq('forma_pagamento', 'anotar').order('inicio', { ascending: true }),
    sb.from('lancamentos').select('*').eq('barbearia_id', P.barb.id).gte('data', de.toISOString()).lt('data', ate.toISOString()).order('data', { ascending: false })
  ]);
  for (const r of [ag, rc, an, lc]) if (r.error) throw r.error;
  CX.ags = ag.data || []; CX.receb = rc.data || []; CX.anot = an.data || []; CX.lanc = lc.data || [];
  desenharCaixa();
}

function desenharCaixa() {
  const [de, ate, rotulo] = faixaCaixa();
  const valorAt = (a) => Number(a.valor_pago ?? a.preco ?? 0);
  const concl = CX.ags.filter((a) => a.status === 'concluido');
  // entra no caixa quando o dinheiro entra: pelo dia do pagamento (anotados só depois de recebidos)
  const pagos = [...concl, ...CX.receb].filter((a) => a.forma_pagamento !== 'anotar' && dataPg(a) >= de && dataPg(a) < ate);
  const anotPer = concl.filter((a) => a.forma_pagamento === 'anotar');
  const aReceber = CX.anot.reduce((s, a) => s + valorAt(a), 0);
  const marc = CX.ags.filter((a) => a.status === 'marcado');
  const soma = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
  const lE = CX.lanc.filter((l) => l.tipo === 'entrada'), lS = CX.lanc.filter((l) => l.tipo === 'saida'), lR = CX.lanc.filter((l) => l.tipo === 'retirada');
  const entradas = soma(pagos, valorAt) + soma(lE, (l) => Number(l.valor));
  const saidas = soma(lS, (l) => Number(l.valor)), retiradas = soma(lR, (l) => Number(l.valor));
  const saldo = entradas - saidas - retiradas, previsto = soma(marc, (a) => Number(a.preco || 0));
  // por forma de pagamento
  const formas = {};
  pagos.forEach((a) => { const k = a.forma_pagamento || 'nao'; formas[k] = (formas[k] || 0) + valorAt(a); });
  lE.forEach((l) => { const k = l.forma_pagamento || 'nao'; formas[k] = (formas[k] || 0) + Number(l.valor); });
  const fList = Object.entries(formas).sort((a, b) => b[1] - a[1]);
  const fMax = Math.max(1, ...fList.map((x) => x[1]));
  // comissões
  const com = P.membros.filter((m) => m.atende).map((m) => {
    const fat = soma(concl.filter((a) => a.profissional_id === m.id), valorAt);
    const pct = Number(m.comissao_pct || 0), devido = Math.round(fat * pct) / 100;
    const pago = soma(lS.filter((l) => l.categoria === 'Comissão' && l.profissional_id === m.id), (l) => Number(l.valor));
    return { m, n: concl.filter((a) => a.profissional_id === m.id).length, fat, pct, devido, pago, falta: Math.max(0, Math.round((devido - pago) * 100) / 100) };
  });
  // movimentações
  const movs = [
    ...pagos.map((a) => ({ data: dataPg(a), tipo: 'entrada', titulo: a.servico_nome + (a.clientes?.nome ? ' · ' + a.clientes.nome : ''), sub: new Date(a.inicio) < de ? `Anotado em ${dm(new Date(a.inicio))}, recebido` : 'Atendimento', valor: valorAt(a), forma: a.forma_pagamento })),
    ...anotPer.map((a) => ({ data: new Date(a.inicio), tipo: 'anotado', titulo: a.servico_nome + (a.clientes?.nome ? ' · ' + a.clientes.nome : ''), sub: 'Anotado · a receber', valor: valorAt(a) })),
    ...CX.lanc.map((l) => ({ id: l.id, data: new Date(l.data), tipo: l.tipo, titulo: l.descricao || l.categoria, sub: TIPO_TXT[l.tipo] + ' · ' + l.categoria, valor: Number(l.valor), forma: l.forma_pagamento }))
  ].sort((a, b) => b.data - a.data);
  const kp = (l, v, cor, sub) => `<div class="kpi tilt"><div class="small muted">${l}</div><div class="v" data-contar style="color:${cor}">${money(v)}</div>${sub ? `<div class="small muted" style="margin-top:4px">${sub}</div>` : ''}</div>`;
  $('#tab').innerHTML = `<div class="step stack" style="gap:18px">
    <div class="row" style="justify-content:space-between">
      <div class="row" style="gap:8px">
        ${[['hoje', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, l]) => `<button class="btn btn-sm ${CX.periodo === k ? 'btn-gold' : ''}" data-per="${k}">${l}</button>`).join('')}
      </div>
      <div class="row" style="gap:8px;flex-wrap:nowrap">
        <button class="btn btn-sm" data-nav="-1" aria-label="Período anterior">‹</button>
        <span style="font-weight:600;min-width:150px;text-align:center;white-space:nowrap">${e(rotulo)}</span>
        <button class="btn btn-sm" data-nav="1" aria-label="Próximo período">›</button>
      </div>
      <div class="row" style="gap:8px">
        <button class="btn btn-sm btn-gold" data-novo="entrada">+ Entrada</button>
        <button class="btn btn-sm" data-novo="saida">+ Saída</button>
        <button class="btn btn-sm" data-novo="retirada">+ Retirada</button>
      </div>
    </div>
    <div class="kpis stagger">
      ${kp('Entradas', entradas, 'var(--ok)', `${pagos.length} atendimento${pagos.length === 1 ? '' : 's'} pago${pagos.length === 1 ? '' : 's'}`)}
      ${kp('Saídas', saidas, 'var(--err)', 'Despesas e comissões')}
      ${kp('Retiradas', retiradas, 'var(--tx2)', 'Saques do caixa')}
      ${kp('Saldo', saldo, saldo < 0 ? 'var(--err)' : 'var(--gold)', previsto > 0 ? `+ ${money(previsto)} a receber de agendados` : 'Entradas − saídas − retiradas')}
    </div>
    ${CX.anot.length ? `<div class="card stack anotados" style="gap:4px">
      <div class="row" style="justify-content:space-between;padding-bottom:6px"><div style="font-weight:600">Anotados · a receber <span class="small muted">(${CX.anot.length})</span></div><div class="gold" style="font-weight:600">${money(aReceber)}</div></div>
      ${CX.anot.map((a) => { const tel = a.clientes?.telefone, nome = a.clientes?.nome || 'Cliente';
        const msg = REG.pais === 'US' ? `Hi ${nome.split(' ')[0]}! It's ${P.barb.nome}. Just a reminder about the ${money(valorAt(a))} from your ${a.servico_nome} on ${dm(new Date(a.inicio))}. Thanks!` : `Olá, ${nome.split(' ')[0]}! Aqui é da ${P.barb.nome}. Passando para lembrar dos ${money(valorAt(a))} do ${a.servico_nome} de ${dm(new Date(a.inicio))}. Obrigado!`;
        return `<div class="list-row" style="flex-wrap:wrap">
        <div style="width:54px;text-align:center" class="small muted">${dm(new Date(a.inicio))}</div>
        <div style="flex:1 1 160px;min-width:0"><div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e(nome)}</div><div class="small muted">${e(a.servico_nome)}</div></div>
        <div style="font-weight:600" class="gold">${money(valorAt(a))}</div>
        <div class="row" style="gap:6px;flex-wrap:nowrap">${tel ? `<a class="btn btn-sm btn-wa" target="_blank" rel="noopener" href="${e(waLink(tel, msg))}" aria-label="Lembrar pelo WhatsApp">${IC.wa || 'WhatsApp'}</a>` : ''}<button class="btn btn-sm btn-gold" data-receber="${a.id}">Recebi</button></div>
      </div>`; }).join('')}
    </div>` : ''}
    <div class="row" style="align-items:flex-start;gap:18px">
      <div class="card stack" style="flex:1 1 300px;min-width:0;gap:14px">
        <div style="font-weight:600">Entradas por forma de pagamento</div>
        ${fList.length ? fList.map(([k, v]) => `<div class="stack" style="gap:6px"><div class="row small" style="justify-content:space-between"><span>${k === 'nao' ? 'Não informado' : FORMAS[k]}</span><span class="gold">${money(v)}</span></div><div class="bar"><div style="width:${Math.round((v / fMax) * 100)}%"></div></div></div>`).join('') : '<p class="muted small" style="margin:0">Nenhuma entrada neste período.</p>'}
      </div>
      <div class="card stack" style="flex:2 1 460px;min-width:0;gap:4px">
        <div style="font-weight:600;padding-bottom:6px">Comissões</div>
        ${com.length ? com.map((c) => `<div class="list-row" style="flex-wrap:wrap">
          <div class="avatar" style="width:38px;height:38px;font-size:12px">${e(iniciais(c.m.nome))}</div>
          <div style="flex:1 1 160px;min-width:0"><div style="font-weight:600">${e(c.m.nome)}</div><div class="small muted">${c.n} atend. · ${money(c.fat)} · ${c.pct}%${c.pct ? '' : ' (defina em Equipe)'}</div></div>
          <div class="small" style="text-align:right"><div>Comissão ${money(c.devido)}</div><div class="muted">Pago ${money(c.pago)}</div></div>
          ${c.falta > 0 ? `<button class="btn btn-sm btn-gold" data-pagar="${c.m.id}" data-valor="${c.falta}">Pagar ${money(c.falta)}</button>` : (c.devido > 0 ? '<span class="pill">Quitado</span>' : '')}
        </div>`).join('') : '<p class="muted small">Nenhum profissional atende na agenda.</p>'}
      </div>
    </div>
    <div class="card stack" style="gap:4px">
      <div style="font-weight:600;padding-bottom:6px">Movimentações <span class="small muted">(${movs.length})</span></div>
      ${movs.length ? movs.map((x) => `<div class="list-row">
        <div style="width:54px;text-align:center" class="small muted">${dm(x.data)}<br>${hhmm(x.data)}</div>
        <div style="flex:1;min-width:0"><div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e(x.titulo)}</div><div class="small muted">${e(x.sub)}${x.forma ? ' · ' + FORMAS[x.forma] : ''}</div></div>
        <div style="font-weight:600;color:${x.tipo === 'entrada' ? 'var(--ok)' : x.tipo === 'saida' ? 'var(--err)' : 'var(--tx2)'}">${x.tipo === 'entrada' ? '+ ' : x.tipo === 'anotado' ? '' : '− '}${money(x.valor)}</div>
        ${x.id ? `<button class="btn btn-sm btn-ghost" data-del="${x.id}" aria-label="Excluir lançamento">✕</button>` : '<span style="width:44px"></span>'}
      </div>`).join('') : '<p class="muted small" style="margin:0">Nada neste período. Atendimentos concluídos e lançamentos aparecem aqui.</p>'}
    </div>
  </div>`;
  contar($('#tab'));
  $('#tab').onclick = async (ev) => {
    const t = ev.target.closest('[data-per],[data-nav],[data-novo],[data-pagar],[data-del],[data-receber]'); if (!t) return;
    try {
      if (t.dataset.per) { CX.periodo = t.dataset.per; CX.ref = startOfDay(new Date()); await abaCaixa(); }
      if (t.dataset.nav) {
        const n = Number(t.dataset.nav), r = CX.ref;
        CX.ref = CX.periodo === 'hoje' ? addDays(r, n) : CX.periodo === 'semana' ? addDays(r, 7 * n) : new Date(r.getFullYear(), r.getMonth() + n, 1);
        await abaCaixa();
      }
      if (t.dataset.novo) novoLancamento(t.dataset.novo);
      if (t.dataset.receber) abrirPagamento(CX.anot.find((x) => x.id === t.dataset.receber), true);
      if (t.dataset.pagar) {
        const m = P.membros.find((x) => x.id === t.dataset.pagar), v = Number(t.dataset.valor);
        if (!confirm(`Registrar o pagamento de ${money(v)} de comissão para ${m.nome}?`)) return;
        const { error } = await sb.from('lancamentos').insert({ barbearia_id: P.barb.id, tipo: 'saida', categoria: 'Comissão', descricao: `Comissão de ${m.nome} · ${faixaCaixa()[2]}`, valor: v, profissional_id: m.id, data: new Date().toISOString() });
        if (error) throw error; toast('Comissão registrada como paga.'); await abaCaixa();
      }
      if (t.dataset.del) {
        if (!confirm('Excluir este lançamento?')) return;
        const { error } = await sb.from('lancamentos').delete().eq('id', t.dataset.del);
        if (error) throw error; toast('Lançamento excluído.'); await abaCaixa();
      }
    } catch (err) { erro(err); }
  };
}

function novoLancamento(tipo) {
  const hoje = new Date();
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `<form method="dialog" class="stack" style="gap:14px">
    <h2 style="font-size:20px">Nova ${TIPO_TXT[tipo].toLowerCase()}</h2>
    <div class="grid2">
      <div class="field"><label for="lv">Valor (${SIM()})</label><input class="inp" id="lv" type="number" min="0.01" step="0.01" required inputmode="decimal"></div>
      <div class="field"><label for="ld">Data</label><input class="inp" id="ld" type="date" required value="${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}"></div>
    </div>
    <div class="field"><label for="lc">Categoria</label><select class="inp" id="lc">${CATS[tipo].map((c) => `<option>${c}</option>`).join('')}</select></div>
    <div class="field"><label for="ls">Descrição (opcional)</label><input class="inp" id="ls" maxlength="120" placeholder="${tipo === 'saida' ? 'Ex.: conta de luz de novembro' : tipo === 'entrada' ? 'Ex.: pomada modeladora' : 'Ex.: retirada para o fornecedor'}"></div>
    <div class="grid2">
      <div class="field"><label for="lf">Forma de pagamento</label><select class="inp" id="lf"><option value="">Não informar</option>${formasPais().map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="field"><label for="lp">Profissional (opcional)</label><select class="inp" id="lp"><option value="">Nenhum</option>${P.membros.map((m) => `<option value="${m.id}">${e(m.nome)}</option>`).join('')}</select></div>
    </div>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn btn-gold" value="ok">Salvar</button></div>
  </form>`;
  document.body.appendChild(dlg); dlg.showModal();
  dlg.addEventListener('close', async () => {
    const ok = dlg.returnValue === 'ok', v = (s) => $(s, dlg)?.value;
    const dados = { valor: Number(v('#lv')), data: v('#ld'), categoria: v('#lc'), descricao: v('#ls').trim() || null, forma: v('#lf') || null, pro: v('#lp') || null };
    dlg.remove();
    if (!ok) return;
    try {
      if (!(dados.valor > 0)) return toast('Informe um valor maior que zero.', true);
      const [y, m, d] = dados.data.split('-').map(Number), agora = new Date();
      const quando = new Date(y, m - 1, d, agora.getHours(), agora.getMinutes());
      const { error } = await sb.from('lancamentos').insert({ barbearia_id: P.barb.id, tipo, categoria: dados.categoria, descricao: dados.descricao, valor: dados.valor, forma_pagamento: dados.forma, profissional_id: dados.pro, data: quando.toISOString() });
      if (error) throw error;
      toast(TIPO_TXT[tipo] + ' registrada.');
      await abaCaixa();
    } catch (err) { erro(err); }
  });
}

// receber = true: cliente pagando um atendimento que foi anotado
function abrirPagamento(a, receber = false) {
  if (!a) return;
  const dlg = document.createElement('dialog');
  const opcoes = [...formasPais(), ...(receber ? [] : [['anotar', 'Anotar (pagar depois)']])];
  dlg.innerHTML = `<form method="dialog" class="stack" style="gap:14px">
    <h2 style="font-size:20px">${receber ? 'Receber pagamento' : 'Concluir atendimento'}</h2>
    <p class="small muted" style="margin:0">${e(a.servico_nome)} · ${e(a.clientes?.nome || 'Cliente')}${receber ? ` · anotado em ${dm(new Date(a.inicio))}` : ''}</p>
    <div class="field"><label for="pv" id="pvL">Valor recebido (${SIM()})</label><input class="inp" id="pv" type="number" min="0" step="0.01" required value="${Number(a.valor_pago ?? a.preco ?? 0)}" inputmode="decimal"></div>
    <div class="field"><span class="small" style="color:var(--tx2)">Forma de pagamento</span>
      <div class="row" style="gap:8px">${opcoes.map(([k, v], i) => `<label class="btn btn-sm" style="cursor:pointer"><input type="radio" name="pf" value="${k}" ${i === 0 ? 'checked' : ''} style="accent-color:var(--gold)">${v}</label>`).join('')}</div>
      <div class="small muted" id="pfNota" hidden>O atendimento fica concluído e o valor aparece no Caixa em "Anotados · a receber" até o cliente pagar.</div></div>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn btn-gold" value="ok" id="pvOk">${receber ? 'Registrar recebimento' : 'Concluir e registrar'}</button></div>
  </form>`;
  document.body.appendChild(dlg); dlg.showModal();
  dlg.querySelectorAll('input[name=pf]').forEach((r) => (r.onchange = () => {
    const an = dlg.querySelector('input[name=pf]:checked')?.value === 'anotar';
    $('#pfNota', dlg).hidden = !an; $('#pvL', dlg).textContent = tr(an ? `Valor a receber (${SIM()})` : `Valor recebido (${SIM()})`);
  }));
  dlg.addEventListener('close', async () => {
    const ok = dlg.returnValue === 'ok', valor = Math.max(0, Number($('#pv', dlg).value) || 0), forma = dlg.querySelector('input[name=pf]:checked')?.value;
    dlg.remove();
    if (!ok) return;
    try {
      const anotar = forma === 'anotar';
      const { error } = await sb.from('agendamentos').update({ status: 'concluido', valor_pago: valor, forma_pagamento: forma, pago_em: anotar ? null : new Date().toISOString() }).eq('id', a.id);
      if (error) throw error;
      toast(receber ? `Recebido · ${money(valor)} no ${FORMAS[forma]}.` : anotar ? `Concluído · ${money(valor)} anotado para pagar depois.` : `Concluído · ${money(valor)} no ${FORMAS[forma]}.`);
      if (receber) await abaCaixa(); else await abaAgenda();
    } catch (err) { erro(err); }
  });
}

// =====================================================================
// EQUIPE E PERMISSÕES
// =====================================================================
async function abaEquipe() {
  const dono = P.papel === 'dono';
  const ativos = P.membros.filter((m) => m.atende && m.ativo).length;
  const limite = LIMITE_PROFS + Number(P.barb.extras || 0);
  $('#tab').innerHTML = `<div class="step stack" style="gap:18px">
    <div class="card stack" style="gap:4px">
      ${P.membros.map((m) => `<div class="list-row" style="flex-wrap:wrap">
        <div class="avatar" style="width:42px;height:42px;font-size:12px">${m.foto_url ? `<img src="${e(m.foto_url)}" alt="">` : e(iniciais(m.nome))}</div>
        <div style="flex:1 1 180px;min-width:0"><div style="font-weight:600">${e(m.nome)} ${m.user_id ? '' : '<span class="pill" style="background:rgba(244,239,230,.08);color:var(--tx3)">convite pendente</span>'}</div><div class="small muted">${e(m.email)}</div></div>
        ${m.papel === 'dono' ? '<span class="pill">Dono</span>' : `<select class="inp" data-papel="${m.id}" style="width:auto;height:40px" aria-label="Função de ${e(m.nome)}">${['barbeiro', 'recepcao', 'admin'].map((p) => `<option value="${p}" ${m.papel === p && !m.funcao ? 'selected' : ''}>${e(nomePapel(p, P.barb.cena))}</option>`).join('')}${m.funcao ? `<option value="=" selected>${e(m.funcao)}</option>` : ''}<option value="outra">Outra função…</option></select>`}
        <input class="inp" data-esp="${m.id}" value="${e(m.especialidade || '')}" placeholder="Especialidade" style="width:180px;height:40px" aria-label="Especialidade de ${e(m.nome)}">
        ${can('caixa') && m.atende ? `<label class="row small" style="gap:6px;flex-wrap:nowrap">Comissão <input class="inp" data-com="${m.id}" type="number" min="0" max="100" step="1" value="${Number(m.comissao_pct || 0)}" style="width:76px;height:40px" aria-label="Comissão de ${e(m.nome)} em porcentagem">%</label>` : ''}
        <label class="row small" style="gap:6px;flex-wrap:nowrap"><button type="button" class="sw" role="switch" aria-checked="${m.atende}" data-atende="${m.id}" aria-label="${e(m.nome)} atende na agenda"><span></span></button>Atende</label>
        ${m.atende ? `<button class="btn btn-sm" data-perfil="${m.id}">Perfil e agenda</button>` : ''}
        ${m.papel !== 'dono' ? `<button class="btn btn-sm btn-ghost" data-remover="${m.id}">Remover</button>` : ''}
      </div>`).join('')}
      <div class="small muted" style="padding-top:8px">Profissionais na agenda: ${ativos} de ${limite} incluídos no plano. Cada profissional adicional custa ${money(PRECOS[P.barb.pais === 'US' ? 'US' : 'BR'].extra)} por mês.</div>
    </div>
    <form id="fConv" class="card stack" style="gap:12px">
      <div style="font-weight:600">Convidar pessoa</div>
      <div class="row" style="align-items:flex-end">
        <div class="field" style="flex:1 1 160px"><label for="cvn">Nome</label><input class="inp" id="cvn" required></div>
        <div class="field" style="flex:1 1 200px"><label for="cve">E-mail (o mesmo do Google dela)</label><input class="inp" id="cve" type="email" required></div>
        <div class="field" style="flex:0 1 180px"><label for="cvp">Função</label><select class="inp" id="cvp">${['barbeiro', 'recepcao', 'admin'].map((p) => `<option value="${p}">${e(nomePapel(p, P.barb.cena))}</option>`).join('')}<option value="outra">Outra função…</option></select></div>
        <div class="field" id="cvOutra" style="flex:1 1 160px;display:none"><label for="cvf">Nome da função</label><input class="inp" id="cvf" maxlength="40" placeholder="Ex.: Esteticista, Maquiadora"></div>
        <div class="field" id="cvOutraP" style="flex:0 1 180px;display:none"><label for="cvb">Mesmas permissões de</label><select class="inp" id="cvb">${['barbeiro', 'recepcao', 'admin'].map((p) => `<option value="${p}">${e(nomePapel(p, P.barb.cena))}</option>`).join('')}</select></div>
        <label class="row small" style="gap:6px;height:48px"><input type="checkbox" id="cva" checked style="width:20px;height:20px;accent-color:var(--gold)">Atende na agenda</label>
        <button class="btn btn-gold">Convidar</button>
      </div>
      <div class="small muted">A pessoa entra em <b style="color:var(--tx)">${e(location.host)}/#/entrar</b> com esse e-mail e já cai no painel com a função escolhida. Uma função personalizada segue as permissões que você escolher.</div>
    </form>
    <div class="row" style="justify-content:space-between"><h2 style="font-size:18px;font-weight:500">O que cada papel pode fazer</h2>${dono ? '' : '<span class="small muted">Só o Dono altera as permissões.</span>'}</div>
    <div class="mx">
      <div class="mx-row h"><span>Permissão</span><span>Dono</span><span>${e(nomePapel('admin', P.barb.cena))}</span><span>${e(nomePapel('barbeiro', P.barb.cena))}</span><span>${e(nomePapel('recepcao', P.barb.cena))}</span></div>
      ${PERMS.map(([k, l]) => `<div class="mx-row"><span>${l}</span><span class="small gold">Sempre</span>
        ${['admin', 'barbeiro', 'recepcao'].map((p) => `<span><button class="sw" role="switch" aria-checked="${!!P.barb.permissoes?.[p]?.[k]}" data-perm="${p}.${k}" aria-label="${l} para ${e(nomePapel(p, P.barb.cena))}" ${dono ? '' : 'disabled'}><span></span></button></span>`).join('')}
      </div>`).join('')}
    </div>
  </div>`;
  const tab = $('#tab');
  tab.onclick = async (ev) => {
    try {
      const pm = ev.target.closest('[data-perm]');
      if (pm && !pm.disabled) {
        const [p, k] = pm.dataset.perm.split('.');
        const novo = structuredClone(P.barb.permissoes); novo[p][k] = !novo[p][k];
        const { error } = await sb.from('barbearias').update({ permissoes: novo }).eq('id', P.barb.id);
        if (error) throw error;
        P.barb.permissoes = novo; pm.setAttribute('aria-checked', String(novo[p][k]));
      }
      const at = ev.target.closest('[data-atende]');
      if (at) {
        const m = P.membros.find((x) => x.id === at.dataset.atende);
        const { error } = await sb.from('membros').update({ atende: !m.atende }).eq('id', m.id);
        if (error) throw error;
        m.atende = !m.atende; abaEquipe();
      }
      const pf = ev.target.closest('[data-perfil]');
      if (pf) return perfilPro(P.membros.find((x) => x.id === pf.dataset.perfil));
      const rm = ev.target.closest('[data-remover]');
      if (rm) {
        const m = P.membros.find((x) => x.id === rm.dataset.remover);
        if (!confirm(`Remover ${m.nome} da equipe?`)) return;
        const { error } = await sb.from('membros').delete().eq('id', m.id);
        if (error) throw (/foreign key|violates/i.test(error.message) ? new Error('Essa pessoa tem horários na agenda. Desmarque "Atende" em vez de remover.') : error);
        P.membros = P.membros.filter((x) => x.id !== m.id); abaEquipe();
      }
    } catch (err) { erro(err); }
  };
  tab.onchange = async (ev) => {
    try {
      const sp = ev.target.closest('[data-papel]');
      if (sp) {
        const m = P.membros.find((x) => x.id === sp.dataset.papel);
        if (sp.value === '=') return;
        if (sp.value === 'outra') {
          const nome = (prompt(tr(`Nome da função de ${m.nome} (ex.: Esteticista, Maquiadora):`), m.funcao || '') || '').trim().slice(0, 40);
          if (nome.length < 2) { abaEquipe(); return; }
          const { error } = await sb.from('membros').update({ funcao: nome }).eq('id', m.id); if (error) throw error;
          m.funcao = nome; toast(tr(`Função de ${m.nome}: ${nome}. Permissões continuam as de ${nomePapel(m.papel, P.barb.cena)}.`)); abaEquipe(); return;
        }
        const { error } = await sb.from('membros').update({ papel: sp.value, funcao: null }).eq('id', m.id); if (error) throw error;
        m.papel = sp.value; m.funcao = null; toast('Função atualizada.'); abaEquipe();
      }
      const cm = ev.target.closest('[data-com]');
      if (cm) { const v = Math.min(100, Math.max(0, Number(cm.value) || 0)); const { data, error } = await sb.from('membros').update({ comissao_pct: v }).eq('id', cm.dataset.com).select(); if (error) throw error; if (!data?.length) throw new Error('Só o Dono pode alterar a própria comissão.'); P.membros.find((x) => x.id === cm.dataset.com).comissao_pct = v; toast('Comissão salva.'); }
      const es = ev.target.closest('[data-esp]');
      if (es) { const { error } = await sb.from('membros').update({ especialidade: es.value.trim() || null }).eq('id', es.dataset.esp); if (error) throw error; toast('Especialidade salva.'); }
    } catch (err) { erro(err); }
  };
  $('#cvp').onchange = () => { const o = $('#cvp').value === 'outra'; $('#cvOutra').style.display = $('#cvOutraP').style.display = o ? '' : 'none'; if (o) $('#cvf').focus(); };
  tab.onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const outra = $('#cvp').value === 'outra', funcao = $('#cvf').value.trim();
      if (outra && funcao.length < 2) { toast('Escreva o nome da função.'); $('#cvf').focus(); return; }
      const { data, error } = await sb.from('membros').insert({
        barbearia_id: P.barb.id, nome: $('#cvn').value.trim(), email: $('#cve').value.trim().toLowerCase(),
        papel: outra ? $('#cvb').value : $('#cvp').value, funcao: outra ? funcao : null, atende: $('#cva').checked
      }).select().single();
      if (error) throw error;
      P.membros.push(data); toast('Convite criado. Avise a pessoa para entrar com esse e-mail.'); abaEquipe();
    } catch (err) { erro(err); }
  };
}

function perfilPro(m) {
  const pr = m.horarios != null, soAlguns = Array.isArray(m.servicos);
  const dlg = document.createElement('dialog');
  dlg.style.maxWidth = '640px';
  dlg.innerHTML = `<form method="dialog" class="stack" style="gap:14px">
    <div class="row" style="gap:14px;flex-wrap:nowrap">
      <label class="avatar" style="width:72px;height:72px;font-size:18px;cursor:pointer;flex-shrink:0" title="Trocar foto">${m.foto_url ? `<img src="${e(m.foto_url)}" alt="">` : e(iniciais(m.nome))}<input type="file" accept="image/*" class="sr" id="ppFoto"></label>
      <div><h2 style="font-size:20px">${e(m.nome)}</h2><div class="small muted">Toque na foto para trocar. Ela aparece para os clientes na hora de escolher o profissional.</div></div>
    </div>
    <div class="field"><label for="ppBio">Apresentação curta</label><textarea class="inp" id="ppBio" maxlength="200" placeholder="Ex.: Especialista em degradê e barba desenhada. 8 anos de experiência.">${e(m.bio || '')}</textarea></div>
    <div class="card stack" style="gap:8px">
      <label class="row" style="gap:10px"><input type="checkbox" id="ppHor" ${pr ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--gold)"><span style="font-weight:600">Horário próprio</span><span class="small muted">(senão, usa o da barbearia)</span></label>
      <div id="ppHorBox" style="${pr ? '' : 'display:none'}" class="stack">${horariosCampos(m.horarios || P.barb.horarios, 'p')}</div>
    </div>
    <div class="card stack" style="gap:8px">
      <label class="row" style="gap:10px"><input type="checkbox" id="ppSv" ${soAlguns ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--gold)"><span style="font-weight:600">Faz só alguns serviços</span><span class="small muted">(senão, faz todos)</span></label>
      <div id="ppSvBox" class="chips" style="${soAlguns ? '' : 'display:none'}">${P.servicos.map((sv) => `<label class="chip ${!soAlguns || m.servicos.includes(sv.id) ? 'on' : ''}" style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" value="${sv.id}" ${!soAlguns || m.servicos.includes(sv.id) ? 'checked' : ''} class="sr">${e(sv.nome)}</label>`).join('')}</div>
    </div>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn btn-gold" value="ok">Salvar</button></div>
  </form>`;
  document.body.appendChild(dlg); dlg.showModal();
  let foto = m.foto_url;
  $('#ppHor', dlg).onchange = (ev) => ($('#ppHorBox', dlg).style.display = ev.target.checked ? '' : 'none');
  $('#ppSv', dlg).onchange = (ev) => ($('#ppSvBox', dlg).style.display = ev.target.checked ? '' : 'none');
  $('#ppSvBox', dlg).onchange = (ev) => ev.target.closest('.chip')?.classList.toggle('on', ev.target.checked);
  $('#ppFoto', dlg).onchange = async (ev) => {
    try { toast('Enviando foto…'); foto = await enviarImagem(ev.target.files[0]); ev.target.closest('label').innerHTML = `<img src="${e(foto)}" alt="">` + ev.target.outerHTML; } catch (err) { erro(err); }
  };
  dlg.addEventListener('close', async () => {
    if (dlg.returnValue !== 'ok') return dlg.remove();
    try {
      const mud = { bio: $('#ppBio', dlg).value.trim() || null, foto_url: foto || null };
      mud.horarios = $('#ppHor', dlg).checked ? lerHorarios(dlg, 'p') : null;
      if ($('#ppSv', dlg).checked) {
        mud.servicos = [...dlg.querySelectorAll('#ppSvBox input:checked')].map((x) => x.value);
        if (!mud.servicos.length) throw new Error('Marque pelo menos um serviço.');
      } else mud.servicos = null;
      const { error } = await sb.from('membros').update(mud).eq('id', m.id);
      if (error) throw error;
      Object.assign(m, mud); dlg.remove(); toast('Perfil salvo.'); abaEquipe();
    } catch (err) { erro(err); dlg.returnValue = ''; dlg.showModal(); }
  }, { once: false });
}

// =====================================================================
// PERSONALIZAÇÃO
// =====================================================================
// reduz fotos grandes (de celular) antes de enviar: lado maior até `max` px, JPEG
async function reduzirImagem(file, max = 1800) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
    return blob ? new File([blob], 'fundo.jpg', { type: 'image/jpeg' }) : file;
  } catch (_) { return file; }
}

async function enviarImagem(file) {
  if (!file) return null;
  if (file.size > 5 * 1024 * 1024) throw new Error('A imagem precisa ter até 5 MB.');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const caminho = `${P.barb.id}/${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('imagens').upload(caminho, file, { cacheControl: '31536000', upsert: false, contentType: file.type });
  if (error) throw error;
  return sb.storage.from('imagens').getPublicUrl(caminho).data.publicUrl;
}

const DIAS_NOME = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0];
const CENAS = [['barbearia', 'Barbearia', 'Poste e secador'], ['salao', 'Salão de beleza', 'Secador e escova'], ['unhas', 'Unhas', 'Esmalte e lixa'], ['estetica', 'Estética e maquiagem', 'Pincel e batom']];
const REGRAS_OPC = {
  passo_min: ['Horários oferecidos a cada', [[10, '10 minutos'], [15, '15 minutos'], [20, '20 minutos'], [30, '30 minutos'], [45, '45 minutos'], [60, '1 hora']]],
  antecedencia_min: ['Antecedência mínima para agendar', [[0, 'Sem mínimo'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [180, '3 horas'], [720, '12 horas'], [1440, '1 dia']]],
  dias_max: ['Até quantos dias à frente', [[7, '7 dias'], [15, '15 dias'], [30, '30 dias'], [60, '60 dias'], [90, '90 dias']]],
  intervalo_min: ['Intervalo entre clientes', [[0, 'Sem intervalo'], [5, '5 minutos'], [10, '10 minutos'], [15, '15 minutos'], [20, '20 minutos'], [30, '30 minutos']]],
  max_futuros: ['Horários marcados ao mesmo tempo por cliente', [[1, '1 horário'], [2, '2 horários'], [3, '3 horários'], [5, '5 horários'], [0, 'Sem limite']]],
  cancelar_ate_horas: ['Cliente pode cancelar até', [[0, 'A qualquer momento'], [1, '1 hora antes'], [2, '2 horas antes'], [3, '3 horas antes'], [6, '6 horas antes'], [12, '12 horas antes'], [24, '24 horas antes']]]
};
P.sub = P.sub || null;

function horariosCampos(hs, pref) {
  return ORDEM_DIAS.map((d) => { const h = hs?.[String(d)]; return `<div class="row hr-linha" style="gap:10px;flex-wrap:nowrap">
    <label class="row small hr-dia" style="gap:8px;width:110px;flex-wrap:nowrap"><input type="checkbox" data-${pref}aberto="${d}" ${h ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--gold)">${DIAS_NOME[d]}</label>
    <input class="inp hr-inp" type="time" data-${pref}abre="${d}" value="${h ? h[0] : '09:00'}" style="height:40px" aria-label="${DIAS_NOME[d]} abre">
    <span class="muted small">às</span>
    <input class="inp hr-inp" type="time" data-${pref}fecha="${d}" value="${h ? h[1] : '19:00'}" style="height:40px" aria-label="${DIAS_NOME[d]} fecha"></div>`; }).join('');
}
function lerHorarios(raiz, pref) {
  const out = {};
  for (let d = 0; d < 7; d++) {
    const aberto = $(`[data-${pref}aberto="${d}"]`, raiz).checked, a = $(`[data-${pref}abre="${d}"]`, raiz).value, f = $(`[data-${pref}fecha="${d}"]`, raiz).value;
    if (aberto && toMin(f) <= toMin(a)) throw new Error(`${DIAS_NOME[d]}: o horário de fechar precisa ser depois do de abrir.`);
    out[String(d)] = aberto ? [a, f] : null;
  }
  return out;
}

async function abaPersonalizar() {
  const subs = [
    ['identidade', 'Identidade', can('personalizar')], ['agenda', 'Agenda e regras', can('personalizar')],
    ['servicos', 'Serviços', can('servicos')], ['galeria', 'Galeria', can('personalizar')], ['folgas', 'Folgas e bloqueios', can('editar_agenda')]
  ].filter((x) => x[2]);
  if (!subs.some((x) => x[0] === P.sub)) P.sub = subs[0]?.[0];
  const corpo = { identidade: subIdentidade, agenda: subAgenda, servicos: subServicos, galeria: subGaleria, folgas: subFolgas }[P.sub];
  $('#tab').innerHTML = `<div class="stack" style="gap:18px">
    <div class="row" style="justify-content:space-between"><div class="chips">${subs.map(([k, l]) => `<button class="chip ${P.sub === k ? 'on' : ''}" data-sub="${k}">${l}</button>`).join('')}</div>
      <button class="btn btn-sm btn-gold" data-a="vercliente">Ver como cliente</button></div>
    <div id="subtab"><div class="loading" style="min-height:160px"><div class="spin"></div></div></div>
  </div>`;
  $('#tab').querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { if (P.sub === b.dataset.sub) return; P.sub = b.dataset.sub; animarTab(); abaPersonalizar().then(fimAnim, fimAnim); }));
  await corpo();
}

// ---------- Identidade ----------
// ---------- Endereço (separado em campos, para o diretório de barbearias no futuro) ----------
const UFS_BR = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const UFS_US = ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
function camposEndereco(b) {
  const us = (b.pais || 'BR') === 'US';
  // endereço antigo (texto livre) vai para o campo da rua, para não se perder
  const rua = b.logradouro ?? (b.cidade ? '' : b.endereco || '');
  const ufs = us ? UFS_US : UFS_BR;
  return `<div style="font-weight:600">Endereço</div>
    <div class="grid2">
      <div class="field"><label for="ecep">${us ? 'ZIP code' : 'CEP'}</label><input class="inp" id="ecep" inputmode="numeric" maxlength="${us ? 10 : 9}" value="${e(b.cep || '')}" placeholder="${us ? '00000' : '00000-000'}"></div>
      <div class="field"><label for="euf">${us ? 'Estado' : 'Estado (UF)'}</label><select class="inp" id="euf"><option value="">Escolha</option>${ufs.map((u) => `<option ${b.uf === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label for="ecid">Cidade</label><input class="inp" id="ecid" maxlength="60" value="${e(b.cidade || '')}" placeholder="${us ? 'Ex.: Miami' : 'Ex.: Porto Alegre'}"></div>
    ${us ? `<div class="field"><label for="erua">Endereço (número e rua)</label><input class="inp" id="erua" maxlength="120" value="${e(rua)}" placeholder="Ex.: 214 Bedford Ave"></div>`
      : `<div class="row" style="gap:12px;align-items:flex-end"><div class="field" style="flex:3 1 200px"><label for="erua">Rua</label><input class="inp" id="erua" maxlength="120" value="${e(rua)}" placeholder="Ex.: Rua Padre Chagas"></div>
      <div class="field" style="flex:1 1 90px"><label for="enum">Número</label><input class="inp" id="enum" maxlength="10" value="${e(b.numero || '')}" placeholder="214"></div></div>
      <div class="field"><label for="ebai">Bairro</label><input class="inp" id="ebai" maxlength="60" value="${e(b.bairro || '')}" placeholder="Ex.: Moinhos de Vento"></div>`}
    <div class="field"><label for="ecomp">Complemento <span class="muted">(opcional)</span></label><input class="inp" id="ecomp" maxlength="60" value="${e(b.complemento || '')}" placeholder="${us ? 'Ex.: Suite 2' : 'Ex.: Sala 3'}"></div>
    <label class="row" style="gap:10px;align-items:flex-start;margin-top:4px"><input type="checkbox" id="eDir" ${b.no_diretorio ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--gold);margin-top:2px"><span><span style="font-weight:600">Aparecer em "Barbearias na minha cidade"</span><br><span class="small muted">Clientes da sua cidade encontram sua barbearia na busca da HoraH e agendam pelo seu link.</span></span></label>
    <div class="small muted" id="eAviso">${us ? 'Aparece no app dos clientes e no botão "Como chegar".' : 'Digite o CEP para preencher o resto sozinho. Aparece no app dos clientes e no botão "Como chegar".'}</div>`;
}
function ligarEndereco() {
  const cep = $('#ecep'); if (!cep) return;
  const us = $('#bpais')?.value === 'US';
  cep.oninput = async () => {
    if (us) { cep.value = cep.value.replace(/[^\d-]/g, '').slice(0, 10); return; }
    const d = cep.value.replace(/\D/g, '').slice(0, 8);
    cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
    if (d.length !== 8) return;
    try {
      $('#eAviso').textContent = tr('Buscando o CEP…');
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`).then((x) => x.json());
      if (r.erro) { $('#eAviso').textContent = tr('CEP não encontrado. Preencha os campos abaixo.'); return; }
      if (r.logradouro) $('#erua').value = r.logradouro;
      if (r.bairro) $('#ebai').value = r.bairro;
      if (r.localidade) $('#ecid').value = r.localidade;
      if (r.uf) $('#euf').value = r.uf;
      $('#eAviso').textContent = tr('Endereço encontrado. Agora coloque o número.'); $('#enum').focus();
    } catch (_) { $('#eAviso').textContent = tr('Não foi possível buscar o CEP agora. Preencha os campos abaixo.'); }
  };
}
function lerEndereco() {
  const v = (id) => ($(id)?.value || '').trim() || null;
  const pais = $('#bpais')?.value || 'BR', us = pais === 'US';
  const a = { no_diretorio: !!$('#eDir')?.checked, cep: v('#ecep'), logradouro: v('#erua'), numero: us ? null : v('#enum'), complemento: v('#ecomp'), bairro: us ? null : v('#ebai'), cidade: v('#ecid'), uf: v('#euf') };
  // texto único usado no app do cliente, no calendário e no mapa
  const ruaNum = [a.logradouro, a.numero].filter(Boolean).join(', ');
  const local = us ? [a.cidade, [a.uf, a.cep].filter(Boolean).join(' ')].filter(Boolean).join(', ')
    : [a.bairro, [a.cidade, a.uf].filter(Boolean).join('/')].filter(Boolean).join(', ');
  a.endereco = [ruaNum, a.complemento, local].filter(Boolean).join(us ? ', ' : ' - ').slice(0, 200) || null;
  return a;
}

// ---------- Plano de fundo do app dos clientes (fica em barbearias.regras) ----------
function cartaoFundo(b) {
  const rg = b.regras || {}, url = rg.fundo_url, esc = Number(rg.fundo_esc ?? 65), onde = rg.fundo_onde || 'todas';
  return `<div class="card stack" style="gap:12px" id="fundoCard">
    <div class="row" style="justify-content:space-between;gap:10px"><div><div style="font-weight:600">Plano de fundo do app</div>
      <div class="small muted">Uma foto do seu espaço atrás das telas do app dos clientes. Fica escurecida para o texto continuar legível.</div></div></div>
    <div class="fundo-prev" style="--esc:${esc / 100}">${url ? `<img src="${e(url)}" alt="">` : '<div class="stripes"></div>'}
      <div class="fundo-prev-tx"><div class="small" style="letter-spacing:3px;text-transform:uppercase;opacity:.8">${e(b.nome)}</div><div style="font-weight:700;font-size:20px">Bem-vindo</div></div></div>
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <label class="btn btn-sm ${url ? '' : 'btn-gold'}" style="cursor:pointer">${url ? 'Trocar foto' : 'Escolher foto'}<input type="file" accept="image/*" id="fundoUp" class="sr"></label>
      ${url ? '<button type="button" class="btn btn-sm btn-ghost" id="fundoTirar">Remover</button>' : ''}
    </div>
    ${url ? `<div class="field"><label for="fundoEsc">Escurecer a foto: <b id="fundoEscV">${esc}%</b></label>
      <input type="range" id="fundoEsc" min="35" max="90" step="5" value="${esc}" style="accent-color:var(--gold)"></div>
    <div class="field"><label for="fundoOnde">Mostrar em</label><select class="inp" id="fundoOnde">
      <option value="todas" ${onde === 'todas' ? 'selected' : ''}>Todas as telas do app</option>
      <option value="entrada" ${onde === 'entrada' ? 'selected' : ''}>Só na tela de entrada</option></select></div>` : ''}
  </div>`;
}

function ligarFundo(f) {
  const salvar = async (mud, msg) => { await salvarBarb({ regras: { ...(P.barb.regras || {}), ...mud } }); if (msg) toast(msg); };
  const up = f.querySelector('#fundoUp');
  if (up) up.onchange = async () => {
    try { toast('Enviando foto…'); const url = await enviarImagem(await reduzirImagem(up.files[0])); await salvar({ fundo_url: url }, 'Plano de fundo atualizado!'); subIdentidade(); } catch (err) { erro(err); }
  };
  const tirar = f.querySelector('#fundoTirar');
  if (tirar) tirar.onclick = async () => { try { const r = { ...(P.barb.regras || {}) }; delete r.fundo_url; await salvarBarb({ regras: r }); toast('Plano de fundo removido.'); subIdentidade(); } catch (err) { erro(err); } };
  const esc = f.querySelector('#fundoEsc');
  if (esc) {
    esc.oninput = () => { f.querySelector('#fundoEscV').textContent = esc.value + '%'; f.querySelector('.fundo-prev').style.setProperty('--esc', esc.value / 100); };
    esc.onchange = async () => { try { await salvar({ fundo_esc: Number(esc.value) }, 'Ajuste salvo.'); } catch (err) { erro(err); } };
  }
  const onde = f.querySelector('#fundoOnde');
  if (onde) onde.onchange = async () => { try { await salvar({ fundo_onde: onde.value }, 'Ajuste salvo.'); } catch (err) { erro(err); } };
}

function subIdentidade() {
  const b = P.barb, dono = P.papel === 'dono', cor = (b.cor || '#C9A45C').toUpperCase();
  $('#subtab').innerHTML = `<form id="fIdent" class="step row" style="align-items:flex-start;gap:18px">
    <div class="stack" style="flex:1 1 360px;min-width:0;gap:14px">
      <div class="cover tilt" style="height:190px">${b.capa_url ? `<img src="${e(b.capa_url)}" alt="">` : '<div class="stripes"></div>'}
        <div class="info row" style="justify-content:space-between;transform:none"><div><div class="small muted">Foto de capa</div><div style="font-weight:600">${b.capa_url ? 'Trocar a foto' : 'Envie uma foto do espaço'}</div></div>
        <label class="btn btn-light btn-sm" style="cursor:pointer">Escolher foto<input type="file" accept="image/*" data-up="capa_url" class="sr"></label></div></div>
      <div class="card row" style="gap:14px;flex-wrap:nowrap">
        <div class="thumb" style="width:64px;height:64px;border-radius:18px">${b.logo_url ? `<img src="${e(b.logo_url)}" alt="Logo">` : `<span class="wordmark" style="font-size:14px">Hora<span>H</span></span>`}</div>
        <div style="flex:1"><div style="font-weight:600">Logo</div><div class="small muted">Aparece no topo do app dos seus clientes. De preferência quadrada, com fundo transparente.</div></div>
        <div class="stack" style="gap:6px"><label class="btn btn-sm" style="cursor:pointer">Enviar<input type="file" accept="image/*" data-up="logo_url" class="sr"></label>${b.logo_url ? '<button type="button" class="btn btn-sm btn-ghost" data-semlogo>Remover</button>' : ''}</div>
      </div>
      ${cartaoFundo(b)}
      <div class="card stack" style="gap:12px">
        <div style="font-weight:600">Cor da marca</div>
        <div class="row" style="gap:10px">${CORES_MARCA.map((c) => `<button type="button" class="swatch ${c === cor ? 'on' : ''}" data-cor="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}
          <label class="row small" style="gap:8px">Outra <input type="color" id="corLivre" value="${cor}" style="width:44px;height:36px;border:0;background:transparent;padding:0"></label></div>
        <div class="small muted">Os botões e destaques do app dos clientes e do painel passam a usar essa cor. O sistema ajusta o tom para ficar legível no tema claro e no escuro.</div>
      </div>
      <div class="card stack" style="gap:12px">
        <div style="font-weight:600">Animação de boas-vindas</div>
        <div class="grid2">${CENAS.map(([k, l, d]) => `<label class="pro" style="cursor:pointer;padding:12px"><input type="radio" name="cena" value="${k}" ${b.cena === k ? 'checked' : ''} style="accent-color:var(--gold);width:18px;height:18px"><div><div style="font-weight:600;font-size:14px">${l}</div><div class="small muted">${d}</div></div></label>`).join('')}</div>
        <div class="field"><label for="tp">Tema do app dos clientes</label><select class="inp" id="tp">${[['auto', 'Seguir o celular do cliente'], ['dark', 'Sempre escuro'], ['light', 'Sempre claro']].map(([v, l]) => `<option value="${v}" ${b.tema_padrao === v ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="small muted">O cliente ainda pode trocar no botão de sol/lua.</span></div>
      </div>
    </div>
    <div class="stack" style="flex:1 1 360px;min-width:0;gap:14px">
      <div class="card stack" style="gap:12px">
        <div class="field"><label for="bn">Nome</label><input class="inp" id="bn" value="${e(b.nome)}" required maxlength="80"></div>
        <div class="field"><label for="bv">Mensagem de boas-vindas</label><textarea class="inp" id="bv" maxlength="280" placeholder="Ex.: Bem-vindo! Aqui o café é por nossa conta ☕">${e(b.boas_vindas || '')}</textarea></div>
        <div class="field"><label for="bm">Link do Google Maps (para "Como chegar")</label><input class="inp" id="bm" type="url" value="${e(b.maps_url || '')}" placeholder="https://maps.app.goo.gl/..."></div>
        <div class="grid2">
          <div class="field"><label for="bw">WhatsApp</label><input class="inp" id="bw" type="tel" value="${e(b.whatsapp || '')}" placeholder="${telPlaceholder()}"></div>
          <div class="field"><label for="bi">Instagram</label><input class="inp" id="bi" value="${e(b.instagram || '')}" placeholder="@suabarbearia"></div>
        </div>
        <div class="grid2">
          <div class="field"><label for="bpais">País</label><select class="inp" id="bpais">${[['BR', 'Brasil (R$)'], ['US', 'Estados Unidos (US$)']].map(([v, l]) => `<option value="${v}" ${(b.pais || 'BR') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label for="bfuso">Fuso horário</label><select class="inp" id="bfuso">${FUSOS[b.pais === 'US' ? 'US' : 'BR'].map(([v, l]) => `<option value="${v}" ${b.fuso === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        </div>
      </div>
      <div class="card stack" style="gap:12px" id="endCard">${camposEndereco(b)}</div>
      ${dono ? `<div class="card stack" style="gap:10px"><div style="font-weight:600">Plano Completo</div>
        <div class="small">Tudo liberado · até ${LIMITE_PROFS + Number(b.extras || 0)} profissionais · ${money(PRECOS[b.pais === 'US' ? 'US' : 'BR'].mes)}/mês ou ${money(PRECOS[b.pais === 'US' ? 'US' : 'BR'].tri)} a cada 3 meses</div>
        ${b.assinatura_ativa ? `<div class="small muted">${b.pago_ate ? 'Liberado até ' + dm(new Date(b.pago_ate)) + '.' : 'Plano ativo.'} ${b.pais === 'US' ? 'Para renovar, faça um novo pagamento quando quiser: o tempo é somado ao que já tem.' : 'A renovação é automática pela Kiwify.'}</div>` : '<div class="small muted">Durante o teste grátis você já usa tudo. Para continuar depois, escolha mensal ou 3 meses.</div>'}
        ${!b.assinatura_ativa || b.pais === 'US' ? `<div class="row" style="gap:8px;flex-wrap:wrap">${linkPagar() ? `<a class="btn btn-sm btn-gold" href="${e(linkPagar())}" target="_blank" rel="noopener">${b.assinatura_ativa ? 'Renovar' : 'Ativar'} · ${money(PRECOS[b.pais === 'US' ? 'US' : 'BR'].mes)}/mês</a>` : ''}${linkPagar(null, 'tri') ? `<a class="btn btn-sm" href="${e(linkPagar(null, 'tri'))}" target="_blank" rel="noopener">3 meses · ${money(PRECOS[b.pais === 'US' ? 'US' : 'BR'].tri)}</a>` : ''}</div><div class="small muted">Use no pagamento o mesmo e-mail do seu login no HoraH.</div>` : ''}
        <div class="small muted">Precisa de mais de ${LIMITE_PROFS + Number(b.extras || 0)} profissionais? Cada adicional custa ${money(PRECOS[b.pais === 'US' ? 'US' : 'BR'].extra)} por mês. Fale com a HoraH: agendahorah@gmail.com</div>
      </div>` : ''}
      <button class="btn btn-gold btn-lg">Salvar identidade</button>
    </div>
  </form>`;
  const f = $('#fIdent');
  let corSel = b.cor;
  const bw = $('#bw'); bw.oninput = () => (bw.value = mascaraTel(bw.value));
  $('#bpais').onchange = (ev) => {
    const p = ev.target.value; definirPais(p);
    $('#bfuso').innerHTML = FUSOS[p].map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
    bw.placeholder = telPlaceholder(); bw.value = mascaraTel(bw.value);
    const atual = lerEndereco(); $('#endCard').innerHTML = camposEndereco({ ...atual, pais: p }); ligarEndereco();
  };
  ligarEndereco();
  f.querySelectorAll('[data-cor]').forEach((s) => (s.onclick = () => { corSel = s.dataset.cor; f.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('on', x === s)); aplicarMarca(corSel); }));
  $('#corLivre').oninput = (ev) => { corSel = ev.target.value.toUpperCase(); f.querySelectorAll('.swatch').forEach((x) => x.classList.remove('on')); aplicarMarca(corSel); };
  f.querySelectorAll('[data-up]').forEach((inp) => (inp.onchange = async () => {
    try { toast('Enviando imagem…'); const url = await enviarImagem(inp.files[0]); await salvarBarb({ [inp.dataset.up]: url }); toast('Imagem atualizada!'); subIdentidade(); } catch (err) { erro(err); }
  }));
  ligarFundo(f);
  const sl = f.querySelector('[data-semlogo]'); if (sl) sl.onclick = async () => { try { await salvarBarb({ logo_url: null }); subIdentidade(); } catch (err) { erro(err); } };
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      let ig = $('#bi').value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
      const mud = { pais: $('#bpais').value, fuso: $('#bfuso').value, nome: $('#bn').value.trim(), boas_vindas: $('#bv').value.trim() || null, maps_url: $('#bm').value.trim() || null,
        whatsapp: $('#bw').value.trim() || null, instagram: ig || null, cor: corSel && corSel.toUpperCase() !== '#C9A45C' ? corSel.toUpperCase() : null,
        cena: f.querySelector('input[name=cena]:checked')?.value || 'barbearia', tema_padrao: $('#tp').value, ...lerEndereco() };
      if (mud.cidade && !mud.uf) throw new Error(mud.pais === 'US' ? 'Escolha o estado.' : 'Escolha o estado (UF).');
      if (mud.no_diretorio && (!mud.cidade || !mud.uf)) throw new Error('Para aparecer em "Barbearias na minha cidade", preencha a cidade e o estado.');
      await salvarBarb(mud); aplicarMarca(P.barb.cor); toast('Identidade salva.'); desenhar();
    } catch (err) { erro(err); }
  };
}

// ---------- Agenda e regras ----------
function subAgenda() {
  const b = P.barb, rg = b.regras || {};
  $('#subtab').innerHTML = `<form id="fAgenda" class="step row" style="align-items:flex-start;gap:18px">
    <div class="card stack" style="flex:1 1 420px;min-width:0;gap:8px">
      <div style="font-weight:600">Horário de funcionamento</div>
      ${horariosCampos(b.horarios, '')}
      <div style="border-top:1px solid var(--line3);margin:10px 0 4px"></div>
      <label class="row" style="gap:10px"><input type="checkbox" id="temPausa" ${b.pausa ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--gold)"><span style="font-weight:600">Pausa (almoço)</span></label>
      <div class="row hr-linha" style="gap:10px;flex-wrap:nowrap"><span class="small muted hr-dia" style="width:110px">Todos os dias</span>
        <input class="inp hr-inp" type="time" id="pi" value="${b.pausa?.inicio || '12:00'}" style="height:40px" aria-label="Início da pausa"><span class="muted small">às</span>
        <input class="inp hr-inp" type="time" id="pf" value="${b.pausa?.fim || '13:00'}" style="height:40px" aria-label="Fim da pausa"></div>
      <div class="small muted">Cada profissional pode ter um horário próprio. Ajuste em Equipe e permissões.</div>
    </div>
    <div class="stack" style="flex:1 1 320px;min-width:0;gap:14px">
      <div class="card stack" style="gap:12px">
        <div style="font-weight:600">Regras para os clientes</div>
        ${Object.entries(REGRAS_OPC).map(([k, [l, ops]]) => `<div class="field"><label for="r_${k}">${l}</label><select class="inp" id="r_${k}">${ops.map(([v, t]) => `<option value="${v}" ${Number(rg[k] ?? ({ dias_max: 30, max_futuros: 2, passo_min: 30 }[k] ?? 0)) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`).join('')}
        <div class="small muted">Essas regras valem para os agendamentos feitos pelo link. A equipe pode encaixar horários pelo painel normalmente.</div>
      </div>
      ${pro() ? `<div class="card stack" style="gap:12px">
        <div class="row" style="justify-content:space-between"><span style="font-weight:600">Fidelidade e retorno</span>${selo}</div>
        <div class="field"><label for="alertaDias">Avisar a equipe quando o cliente ficar sem agendar há</label><select class="inp" id="alertaDias">${[7, 10, 13, 15, 20, 30, 45].map((v) => `<option value="${v}" ${Number(rg.alerta_dias || 13) === v ? 'selected' : ''}>${v} dias</option>`).join('')}</select></div>
        <label class="row" style="gap:10px"><input type="checkbox" id="fidAtivo" ${rg.fid_ativo ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--gold)"><span style="font-weight:600">Cartão fidelidade</span></label>
        <div class="grid2"><div class="field"><label for="fidMeta">A cada</label><select class="inp" id="fidMeta">${[5, 6, 8, 10, 12, 15].map((v) => `<option value="${v}" ${Number(rg.fid_meta || 10) === v ? 'selected' : ''}>${v} atendimentos</option>`).join('')}</select></div>
        <div class="field"><label for="fidPremio">O cliente ganha</label><input class="inp" id="fidPremio" maxlength="40" value="${e(rg.fid_premio || (REG.pais === 'US' ? '1 free haircut' : '1 corte grátis'))}"></div></div>
        <div class="small muted">Contam os atendimentos marcados como concluídos. O cliente vê o cartão no app, e você entrega o prêmio na aba Clientes.</div>
      </div>` : `<div class="card stack pro-lock" style="gap:8px">${selo}<div style="font-weight:600">Fidelidade e retorno</div><div class="small muted">Cartão fidelidade e aviso de clientes que não voltam estão no plano Profissional.</div><button type="button" class="btn btn-sm" data-irplano style="align-self:flex-start">Ver planos</button></div>`}
      <button class="btn btn-gold btn-lg">Salvar agenda e regras</button>
    </div>
  </form>`;
  $('#fAgenda').onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const horarios = lerHorarios($('#fAgenda'), '');
      let pausa = null;
      if ($('#temPausa').checked) { pausa = { inicio: $('#pi').value, fim: $('#pf').value }; if (toMin(pausa.fim) <= toMin(pausa.inicio)) throw new Error('O fim da pausa precisa ser depois do início.'); }
      const regras = { ...(b.regras || {}), ...Object.fromEntries(Object.keys(REGRAS_OPC).map((k) => [k, Number($('#r_' + k).value)])) };
      if ($('#fidAtivo')) Object.assign(regras, { alerta_dias: Number($('#alertaDias').value), fid_ativo: $('#fidAtivo').checked, fid_meta: Number($('#fidMeta').value), fid_premio: $('#fidPremio').value.trim() || (REG.pais === 'US' ? '1 free haircut' : '1 corte grátis') });
      await salvarBarb({ horarios, pausa, regras }); toast('Agenda e regras salvas.');
    } catch (err) { erro(err); }
  };
}

// ---------- Serviços ----------
function subServicos() {
  $('#subtab').innerHTML = `<div class="step card stack" style="gap:6px">
      <div class="row" style="justify-content:space-between;padding-bottom:6px"><div style="font-weight:600">Serviços <span class="small muted">(${P.servicos.length})</span></div>
        <div class="row" style="gap:8px"><button class="btn btn-sm btn-gold" data-a="lista">+ Escolher da lista</button><button class="btn btn-sm" data-a="addSvc">+ Personalizado</button></div></div>
      ${P.servicos.length ? gruposServicos().map(([cat, lista]) => `
        <div class="small gold" style="padding:14px 0 2px;letter-spacing:1px;text-transform:uppercase">${e(cat)}</div>
        ${lista.map((s) => `<div class="list-row" style="flex-wrap:wrap" data-svc="${s.id}">
        <label class="thumb" style="cursor:pointer;position:relative" title="${s.imagem_url ? 'Trocar foto de capa' : 'Adicionar foto de capa'}">${s.imagem_url ? `<img src="${e(s.imagem_url)}" alt=""><span class="thumb-ic">${IC[s.icone] || IC.tesoura}</span>` : IC[s.icone] || IC.tesoura}<input type="file" accept="image/*" class="sr" data-foto="${s.id}"></label>
        <input class="inp" data-f="nome" value="${e(s.nome)}" style="flex:1 1 170px;height:40px" aria-label="Nome do serviço">
        <select class="inp" data-f="categoria" style="width:auto;height:40px" aria-label="Categoria">${categoriasTodas().map((c) => `<option value="${e(c)}" ${(s.categoria || 'Outros') === c ? 'selected' : ''}>${e(c)}</option>`).join('')}<option value="__nova">Outra categoria…</option></select>
        <input class="inp" data-f="duracao_min" type="number" min="5" max="600" step="5" value="${s.duracao_min}" style="width:82px;height:40px" aria-label="Duração em minutos"><span class="small muted">min</span>
        <label class="row small" style="gap:6px;flex-wrap:nowrap" title="Mostra &quot;a partir de&quot; antes do preço"><input type="checkbox" data-f="preco_a_partir" ${s.preco_a_partir ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--gold)">a partir de</label>
        <input class="inp" data-f="preco" type="number" min="0" step="0.01" value="${Number(s.preco)}" style="width:92px;height:40px" aria-label="Preço"><span class="small muted">${SIM()}</span>
        <select class="inp" data-f="icone" style="width:auto;height:40px" aria-label="Ícone padrão">${ICONES.map(([v, l]) => `<option value="${v}" ${s.icone === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="sw" role="switch" aria-checked="${s.ativo}" data-f="ativo" aria-label="Serviço ativo"><span></span></button>
        <label class="btn btn-sm" style="cursor:pointer">${s.imagem_url ? 'Trocar capa' : '+ Foto de capa'}<input type="file" accept="image/*" class="sr" data-foto="${s.id}"></label>
        ${s.imagem_url ? `<button class="btn btn-sm btn-ghost" data-a="semFoto">Remover capa</button>` : ''}
        <button class="btn btn-sm btn-ghost" data-a="delSvc">Excluir</button>
      </div>`).join('')}`).join('') : '<p class="muted">Nenhum serviço ainda. Comece pela lista pronta.</p>'}
      <div class="small muted" style="padding-top:8px">As mudanças salvam sozinhas. Quem faz cada serviço você escolhe em Equipe e permissões.</div>
  </div>`;
  const tab = $('#subtab');
  tab.onchange = async (ev) => {
    const row = ev.target.closest('[data-svc]'); if (!row) return;
    const id = row.dataset.svc;
    try {
      if (ev.target.dataset.foto) { toast('Enviando foto…'); const url = await enviarImagem(ev.target.files[0]); await salvarSvc(id, { imagem_url: url }); subServicos(); return; }
      const f = ev.target.dataset.f; if (!f) return;
      let v = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value;
      if (f === 'duracao_min') v = Math.max(5, parseInt(v, 10) || 30);
      if (f === 'preco') v = Math.max(0, Number(v) || 0);
      if (f === 'nome' && !v.trim()) return toast('O serviço precisa de um nome.', true);
      if (f === 'categoria' && v === '__nova') {
        const nome = (prompt(tr('Nome da categoria (ex.: Massagem, Podologia):')) || '').trim().slice(0, 40);
        if (nome.length < 2) { subServicos(); return; }
        v = nome;
      }
      await salvarSvc(id, { [f]: v }); toast('Salvo.');
      if (f === 'icone' || f === 'categoria') subServicos();
    } catch (err) { erro(err); }
  };
  tab.onclick = async (ev) => {
    const a = ev.target.closest('[data-a]')?.dataset.a, row = ev.target.closest('[data-svc]');
    try {
      if (a === 'lista') return abrirCatalogo();
      if (a === 'addSvc') {
        const { data, error } = await sb.from('servicos').insert({ barbearia_id: P.barb.id, nome: 'Novo serviço', duracao_min: 30, preco: 0, categoria: 'Outros', ordem: P.servicos.length + 1 }).select().single();
        if (error) throw error; P.servicos.push(data); subServicos();
      }
      if (!row) return;
      const id = row.dataset.svc;
      const sw = ev.target.closest('button[data-f="ativo"]');
      if (sw) { const s = P.servicos.find((x) => x.id === id); await salvarSvc(id, { ativo: !s.ativo }); sw.setAttribute('aria-checked', String(s.ativo)); }
      if (a === 'semFoto') { await salvarSvc(id, { imagem_url: null }); subServicos(); }
      if (a === 'delSvc') {
        if (!confirm('Excluir este serviço? Os horários já marcados continuam na agenda.')) return;
        const { error } = await sb.from('servicos').delete().eq('id', id); if (error) throw error;
        P.servicos = P.servicos.filter((x) => x.id !== id); subServicos();
      }
    } catch (err) { erro(err); }
  };
}

// ---------- Galeria ----------
async function subGaleria() {
  const { data, error } = await sb.from('fotos').select('*').eq('barbearia_id', P.barb.id).order('ordem').order('criado_em');
  if (error) throw error;
  const fotos = data || [];
  $('#subtab').innerHTML = `<div class="step card stack" style="gap:14px">
    <div class="row" style="justify-content:space-between"><div><div style="font-weight:600">Galeria de trabalhos <span class="small muted">(${fotos.length})</span></div><div class="small muted">Fotos de cortes, unhas, cílios… Aparecem no app dos clientes, logo abaixo da capa.</div></div>
      <label class="btn btn-gold btn-sm" style="cursor:pointer">+ Enviar fotos<input type="file" accept="image/*" multiple id="galUp" class="sr"></label></div>
    ${fotos.length ? `<div class="gal-adm stagger">${fotos.map((f) => `<figure data-foto="${f.id}"><img src="${e(f.url)}" alt="${e(f.legenda || 'Trabalho')}" loading="lazy">
      <div class="row" style="padding:8px;gap:6px;flex-wrap:nowrap"><input class="inp" data-leg value="${e(f.legenda || '')}" placeholder="Legenda" style="height:36px;font-size:13px" aria-label="Legenda da foto"><button class="btn btn-sm btn-ghost" data-delfoto aria-label="Excluir foto">✕</button></div></figure>`).join('')}</div>`
      : '<div class="muted" style="padding:30px;text-align:center;border:1px dashed var(--line2);border-radius:18px">Nenhuma foto ainda. Envie as melhores fotos do seu trabalho.</div>'}
  </div>`;
  $('#galUp').onchange = async (ev) => {
    const arqs = [...ev.target.files].slice(0, 20);
    try {
      toast(`Enviando ${arqs.length} foto${arqs.length > 1 ? 's' : ''}…`);
      let ordem = fotos.length;
      for (const a of arqs) { const url = await enviarImagem(a); const { error } = await sb.from('fotos').insert({ barbearia_id: P.barb.id, url, ordem: ++ordem }); if (error) throw error; }
      toast('Fotos adicionadas à galeria.'); subGaleria();
    } catch (err) { erro(err); }
  };
  $('#subtab').onchange = async (ev) => {
    const fig = ev.target.closest('[data-foto]'); if (!fig || !ev.target.matches('[data-leg]')) return;
    try { const { error } = await sb.from('fotos').update({ legenda: ev.target.value.trim() || null }).eq('id', fig.dataset.foto); if (error) throw error; toast('Legenda salva.'); } catch (err) { erro(err); }
  };
  $('#subtab').onclick = async (ev) => {
    const b = ev.target.closest('[data-delfoto]'); if (!b) return;
    if (!confirm('Excluir esta foto da galeria?')) return;
    try { const { error } = await sb.from('fotos').delete().eq('id', b.closest('[data-foto]').dataset.foto); if (error) throw error; subGaleria(); } catch (err) { erro(err); }
  };
}

// ---------- Folgas e bloqueios ----------
async function subFolgas() {
  const { data, error } = await sb.from('bloqueios').select('*').eq('barbearia_id', P.barb.id).gte('fim', new Date().toISOString()).order('inicio');
  if (error) throw error;
  const lista = data || [];
  const nomePro = (id) => (id ? P.membros.find((m) => m.id === id)?.nome || 'Profissional' : 'Toda a equipe');
  const fmt = (d) => `${dm(d)} ${hhmm(d)}`;
  $('#subtab').innerHTML = `<div class="step card stack" style="gap:6px">
    <div class="row" style="justify-content:space-between;padding-bottom:6px"><div><div style="font-weight:600">Folgas, feriados e bloqueios</div><div class="small muted">Nesses períodos ninguém consegue agendar pelo link.</div></div>
      <button class="btn btn-sm btn-gold" data-novobloq>+ Bloquear período</button></div>
    ${lista.length ? lista.map((k) => { const i = new Date(k.inicio), f = new Date(k.fim); return `<div class="list-row" data-bloq="${k.id}">
      <div class="thumb">${IC.lock}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:600">${e(k.motivo || 'Bloqueio')}</div><div class="small muted">${e(nomePro(k.profissional_id))} · ${fmt(i)} até ${sameDay(i, f) ? hhmm(f) : fmt(f)}</div></div>
      <button class="btn btn-sm btn-ghost" data-delbloq>Remover</button></div>`; }).join('') : '<p class="muted">Nenhuma folga ou bloqueio marcado.</p>'}
  </div>`;
  $('#subtab').onclick = async (ev) => {
    if (ev.target.closest('[data-novobloq]')) return novoBloqueio(() => subFolgas());
    const d = ev.target.closest('[data-delbloq]'); if (!d) return;
    try { const { error } = await sb.from('bloqueios').delete().eq('id', d.closest('[data-bloq]').dataset.bloq); if (error) throw error; toast('Bloqueio removido.'); subFolgas(); } catch (err) { erro(err); }
  };
}

function novoBloqueio(depois, dia = new Date()) {
  const pros = profissionais(), soEu = !can('agenda_todos');
  const ds = `${dia.getFullYear()}-${pad(dia.getMonth() + 1)}-${pad(dia.getDate())}`;
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `<form method="dialog" class="stack" style="gap:14px">
    <h2 style="font-size:20px">Bloquear período</h2>
    <div class="field"><label for="bp">Quem</label><select class="inp" id="bp">${soEu ? '' : '<option value="">Toda a equipe (feriado, barbearia fechada)</option>'}${pros.map((p) => `<option value="${p.id}">${e(p.nome)}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label for="bdi">De</label><input class="inp" type="date" id="bdi" value="${ds}" required></div><div class="field"><label for="bdf">Até</label><input class="inp" type="date" id="bdf" value="${ds}" required></div></div>
    <label class="row small" style="gap:10px"><input type="checkbox" id="bdia" checked style="width:18px;height:18px;accent-color:var(--gold)">Dia inteiro</label>
    <div class="grid2" id="bhoras" style="display:none"><div class="field"><label for="bhi">Das</label><input class="inp" type="time" id="bhi" value="12:00"></div><div class="field"><label for="bhf">Até as</label><input class="inp" type="time" id="bhf" value="14:00"></div></div>
    <div class="field"><label for="bmo">Motivo (só a equipe vê)</label><input class="inp" id="bmo" maxlength="80" placeholder="Ex.: Feriado, médico, curso"></div>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn btn-gold" value="ok">Bloquear</button></div>
  </form>`;
  document.body.appendChild(dlg); dlg.showModal();
  $('#bdia', dlg).onchange = (ev) => ($('#bhoras', dlg).style.display = ev.target.checked ? 'none' : '');
  dlg.addEventListener('close', async () => {
    const ok = dlg.returnValue === 'ok', v = (s) => $(s, dlg).value, inteiro = $('#bdia', dlg).checked;
    const dados = { pro: v('#bp') || null, di: v('#bdi'), df: v('#bdf'), hi: v('#bhi'), hf: v('#bhf'), mo: v('#bmo').trim() || null };
    dlg.remove(); if (!ok) return;
    try {
      const [y1, m1, d1] = dados.di.split('-').map(Number), [y2, m2, d2] = dados.df.split('-').map(Number);
      const ini = inteiro ? new Date(y1, m1 - 1, d1, 0, 0) : new Date(y1, m1 - 1, d1, ...dados.hi.split(':').map(Number));
      const fim = inteiro ? new Date(y2, m2 - 1, d2 + 1, 0, 0) : new Date(y2, m2 - 1, d2, ...dados.hf.split(':').map(Number));
      if (fim <= ini) throw new Error('O fim precisa ser depois do início.');
      const { error } = await sb.from('bloqueios').insert({ barbearia_id: P.barb.id, profissional_id: dados.pro, inicio: ini.toISOString(), fim: fim.toISOString(), motivo: dados.mo });
      if (error) throw error;
      toast('Período bloqueado.'); depois && depois();
    } catch (err) { erro(err); }
  });
}

// categorias padrão + as que a barbearia criou (antes de "Outros")
function categoriasTodas() {
  const extras = [...new Set(P.servicos.map((s) => s.categoria).filter((c) => c && !CATEGORIAS.includes(c)))].sort();
  return [...CATEGORIAS.slice(0, -1), ...extras, 'Outros'];
}
function gruposServicos() {
  const todas = categoriasTodas(); const ordem = (c) => { const i = todas.indexOf(c); return i < 0 ? 99 : i; };
  const mapa = new Map();
  P.servicos.forEach((s) => { const c = s.categoria || 'Outros'; if (!mapa.has(c)) mapa.set(c, []); mapa.get(c).push(s); });
  return [...mapa.entries()].sort((a, b) => ordem(a[0]) - ordem(b[0]));
}

function abrirCatalogo() {
  const tem = new Set(P.servicos.map((s) => s.nome.toLowerCase()));
  const dlg = document.createElement('dialog');
  dlg.style.width = 'min(720px,94vw)';
  dlg.innerHTML = `<form method="dialog" class="stack" style="gap:14px">
    <h2 style="font-size:20px">Escolher serviços da lista</h2>
    <p class="small muted" style="margin:0">Marque os que você oferece, ou escreva um serviço que não está na lista lá embaixo. Depois é só ajustar preço e tempo.</p>
    <div style="max-height:60vh;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:18px;padding-right:6px">
      ${Object.entries(CATALOGO).map(([cat, itens]) => `<fieldset style="border:0;padding:0;margin:0" class="stack">
        <legend class="small gold" style="letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">${cat}</legend>
        ${itens.map(([n, min, ic], i) => { const ja = tem.has(n.toLowerCase()); return `<label class="row small" style="gap:10px;flex-wrap:nowrap;min-height:34px;${ja ? 'opacity:.45' : ''}">
          <input type="checkbox" data-cat="${e(cat)}" data-i="${i}" ${ja ? 'disabled' : ''} style="width:18px;height:18px;accent-color:var(--gold)">
          <span class="gold" style="display:flex;transform:scale(.75)">${IC[ic]}</span><span style="flex:1">${e(n)}<span class="muted"> · ${min} min${ja ? ' · já tem' : ''}</span></span></label>`; }).join('')}
      </fieldset>`).join('')}
    </div>
    <div class="card stack" style="gap:10px;padding:14px">
      <div style="font-weight:600">Outro serviço que não está na lista</div>
      <div class="row" style="gap:10px;align-items:flex-end">
        <div class="field" style="flex:2 1 200px"><label for="oNome">Nome do serviço</label><input class="inp" id="oNome" maxlength="60" placeholder="Ex.: Massagem relaxante"></div>
        <div class="field" style="flex:0 1 110px"><label for="oMin">Minutos</label><input class="inp" id="oMin" type="number" min="5" max="600" step="5" value="60"></div>
        <div class="field" style="flex:1 1 170px"><label for="oCat">Categoria</label><select class="inp" id="oCat">${categoriasTodas().map((c) => `<option value="${e(c)}" ${c === 'Outros' ? 'selected' : ''}>${e(c)}</option>`).join('')}<option value="__nova">Outra categoria…</option></select></div>
        <div class="field" id="oCatNovaF" style="flex:1 1 170px;display:none"><label for="oCatNova">Nome da categoria</label><input class="inp" id="oCatNova" maxlength="40" placeholder="Ex.: Massagem"></div>
      </div>
    </div>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" value="cancel">Cancelar</button><button class="btn btn-gold" value="ok">Adicionar selecionados</button></div>
  </form>`;
  document.body.appendChild(dlg); dlg.showModal();
  $('#oCat', dlg).onchange = () => { const n = $('#oCat', dlg).value === '__nova'; $('#oCatNovaF', dlg).style.display = n ? '' : 'none'; if (n) $('#oCatNova', dlg).focus(); };
  dlg.addEventListener('close', async () => {
    const marcados = [...dlg.querySelectorAll('input[type=checkbox]:checked')].map((c) => [c.dataset.cat, CATALOGO[c.dataset.cat][Number(c.dataset.i)]]);
    const oNome = $('#oNome', dlg).value.trim();
    if (oNome) {
      let cat = $('#oCat', dlg).value; if (cat === '__nova') cat = $('#oCatNova', dlg).value.trim().slice(0, 40) || 'Outros';
      marcados.push([cat, [oNome, Math.min(600, Math.max(5, parseInt($('#oMin', dlg).value, 10) || 60)), 'brilho']]);
    }
    const ok = dlg.returnValue === 'ok'; dlg.remove();
    if (!ok || !marcados.length) return;
    try {
      let ordem = P.servicos.length;
      const novos = marcados.map(([cat, [nome, min, ic]]) => ({ barbearia_id: P.barb.id, nome, duracao_min: min, preco: 0, icone: ic, categoria: cat, ordem: ++ordem }));
      const { data, error } = await sb.from('servicos').insert(novos).select();
      if (error) throw error;
      P.servicos.push(...data);
      toast(`${data.length} ${data.length === 1 ? 'serviço adicionado' : 'serviços adicionados'}. Agora coloque os preços.`);
      subServicos();
    } catch (err) { erro(err); }
  });
}

async function salvarBarb(mud) {
  const { data, error } = await sb.from('barbearias').update(mud).eq('id', P.barb.id).select().single();
  if (error) throw error; P.barb = data;
}
async function salvarSvc(id, mud) {
  const { data, error } = await sb.from('servicos').update(mud).eq('id', id).select().single();
  if (error) throw error; Object.assign(P.servicos.find((x) => x.id === id), data);
}
