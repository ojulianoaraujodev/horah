import {
  sb, $, $$, e, app, mount, loading, toast, erro, money, pad, hhmm, WD, MO, dataLonga, startOfDay, addDays, sameDay, toMin,
  iniciais, mascaraTel, soDigitos, waLink, IC, PERMS, PAPEIS, PLANOS, usuario, sair, ICONES, CATEGORIAS, CATALOGO, botaoTema, contar
} from './lib.js?v=202612082059';
import { BARB_KEY } from './negocio.js?v=202612082059';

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
  P.me = P.membros.find((x) => x.user_id === P.user.id);
  P.papel = P.me?.papel;
}

const can = (k) => P.papel === 'dono' || !!P.barb.permissoes?.[P.papel]?.[k];
const TABS = [
  ['agenda', 'Agenda', () => true],
  ['clientes', 'Clientes', () => can('clientes')],
  ['caixa', 'Caixa', () => can('caixa')],
  ['equipe', 'Equipe e permissões', () => can('equipe')],
  ['personalizar', 'Personalização', () => can('personalizar') || can('servicos')]
];
const podeTab = (t) => TABS.find((x) => x[0] === t)?.[2]();
const profissionais = () => P.membros.filter((m) => m.atende && m.ativo && (can('agenda_todos') || m.id === P.me?.id));
const linkCliente = () => location.origin + location.pathname + '#/b/' + P.barb.slug;

function avisoPlano() {
  const b = P.barb, pl = PLANOS[b.plano], agora = new Date();
  if (b.assinatura_ativa) {
    if (!b.pago_ate) return '';
    const v = new Date(b.pago_ate), dv = Math.ceil((v - agora) / 86400000);
    if (dv > 5) return '';
    if (dv > 0) return `<div class="banner">Sua assinatura vence em ${dv} ${dv === 1 ? 'dia' : 'dias'} (${v.getDate()}/${pad(v.getMonth() + 1)}). Renove para a agenda online não pausar.</div>`;
    return `<div class="banner" style="background:var(--errbg);color:var(--err2)">Sua assinatura venceu e a agenda online está pausada para os clientes. Renove o plano ${e(pl.nome)} (R$ ${pl.preco}/mês) para reativar.</div>`;
  }
  const fim = new Date(b.teste_ate); const dias = Math.ceil((fim - agora) / 86400000);
  if (dias <= 0) return `<div class="banner" style="background:var(--errbg);color:var(--err2)">Seu teste grátis terminou. A agenda online está pausada para os clientes. Para ativar o plano ${e(pl.nome)} (R$ ${pl.preco}/mês), fale com a HoraH.</div>`;
  return `<div class="banner">Teste grátis: ${dias} ${dias === 1 ? 'dia restante' : 'dias restantes'} (até ${fim.getDate()}/${pad(fim.getMonth() + 1)}) · plano ${e(pl.nome)}, R$ ${pl.preco}/mês depois.</div>`;
}

function desenhar() {
  const titulos = {
    agenda: ['Agenda', can('agenda_todos') ? 'Arraste um horário para remarcar' : 'Você está vendo só a sua agenda'],
    clientes: ['Clientes', 'Quem vem e quem faz aniversário este mês'],
    caixa: ['Caixa', 'Entradas, saídas, retiradas e comissões'],
    equipe: ['Equipe e permissões', 'Convide pessoas e defina o que cada papel pode fazer'],
    personalizar: ['Personalização', 'Capa, serviços, preços e horários da sua barbearia']
  }[P.tab];
  mount(`<div class="dash">
    <nav class="side" aria-label="Menu do painel">
      <div class="brand" style="padding:0 10px 18px"><a class="wordmark" href="#/painel">Hora<span>H</span></a><div class="small muted" style="margin-top:4px">${e(P.barb.nome)}</div><div class="small gold" style="margin-top:2px">${e(PAPEIS[P.papel])}</div></div>
      ${TABS.filter((t) => t[2]()).map(([id, nome]) => `<button class="nav ${P.tab === id ? 'on' : ''}" data-tab="${id}" aria-current="${P.tab === id ? 'page' : 'false'}"><i></i>${nome}</button>`).join('')}
      <div class="linkbox card" style="margin-top:auto;padding:14px">
        <div class="small muted">Link dos clientes</div>
        <div class="small gold" style="word-break:break-all;margin:4px 0 10px">${e(linkCliente().replace(/^https?:\/\//, ''))}</div>
        <div class="row" style="gap:8px"><button class="btn btn-sm" data-a="copiar">Copiar</button><a class="btn btn-sm btn-ghost" href="#/b/${e(P.barb.slug)}" target="_blank" rel="noopener">Abrir</a></div>
      </div>
      <div class="row" style="gap:8px;flex-wrap:nowrap">${botaoTema()}<button class="nav" data-a="sair" style="flex:1"><i style="background:transparent"></i>Sair</button></div>
    </nav>
    <main class="main">
      <div><h1 style="font-size:26px;font-weight:700">${titulos[0]}</h1><div class="muted" style="margin-top:4px;font-size:14px">${titulos[1]}</div></div>
      ${avisoPlano()}
      <div id="tab"><div class="loading" style="min-height:200px"><div class="spin"></div></div></div>
    </main>
  </div>`);
  app().onclick = async (ev) => {
    const t = ev.target.closest('[data-tab]'); if (t) { P.tab = t.dataset.tab; P.sel = null; desenhar(); return; }
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (a === 'sair') { try { localStorage.removeItem(BARB_KEY); } catch (_) {} await sair(); }
    if (a === 'copiar') { try { await navigator.clipboard.writeText(linkCliente()); toast('Link copiado!'); } catch (_) { prompt('Copie o link:', linkCliente()); } }
  };
  ({ agenda: abaAgenda, clientes: abaClientes, caixa: abaCaixa, equipe: abaEquipe, personalizar: abaPersonalizar })[P.tab]().catch(erro);
}

// =====================================================================
// AGENDA
// =====================================================================
function faixaDoDia(d) {
  const h = P.barb.horarios?.[String(d.getDay())];
  if (h) return [Math.floor(toMin(h[0]) / 60) * 60, Math.ceil(toMin(h[1]) / 60) * 60];
  return [8 * 60, 20 * 60];
}

async function abaAgenda() {
  const d = P.dia, de = d.toISOString(), ate = addDays(d, 1).toISOString();
  const { data, error } = await sb.from('agendamentos')
    .select('id,inicio,fim,status,servico_nome,servico_id,preco,valor_pago,forma_pagamento,profissional_id,cliente_id,clientes(nome,telefone)')
    .eq('barbearia_id', P.barb.id).gte('inicio', de).lt('inicio', ate).neq('status', 'cancelado').order('inicio');
  if (error) throw error;
  P.ags = data || [];
  desenharAgenda();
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
      ${podeNovo ? '<button class="btn btn-gold btn-sm" data-a="novo">+ Novo horário</button>' : ''}
    </div>
    <div class="kpis stagger">${kpis.map(([l, v], i) => `<div class="kpi tilt"><div class="small muted">${l}</div><div class="v" data-contar ${i === 2 ? 'style="color:var(--gold)"' : ''}>${v}</div></div>`).join('')}</div>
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
            return `<div class="ap ${a.status}" role="button" tabindex="0" data-ap="${a.id}" draggable="${edit}" style="top:${top + 2}px;height:${Math.max(h - 4, 26)}px">
              ${h < 46 ? `<b class="one">${hhmm(ai)} · ${e(a.clientes?.nome || 'Cliente')} · ${e(a.servico_nome)}</b>` : `<b>${hhmm(ai)} · ${e(a.clientes?.nome || 'Cliente')}</b><span>${e(a.servico_nome)}${a.status !== 'marcado' ? ' · ' + e(a.status) : ''}</span>`}</div>`;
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
    if (ap) { P.sel = ap.dataset.ap; desenharAgenda(); return; }
    const b = ev.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    try {
      if (a === 'dia') { P.dia = addDays(P.dia, Number(b.dataset.n)); P.sel = null; await abaAgenda(); }
      if (a === 'hoje') { P.dia = startOfDay(new Date()); P.sel = null; await abaAgenda(); }
      if (a === 'fechar') { P.sel = null; desenharAgenda(); }
      if (a === 'status') { if (b.dataset.s === 'concluido') abrirPagamento(P.ags.find((x) => x.id === b.dataset.id)); else await mudarStatus(b.dataset.id, b.dataset.s); }
      if (a === 'wa') { const msg = $('#wamsg').value; window.open(waLink(b.dataset.tel, msg), '_blank', 'noopener'); }
      if (a === 'novo') novoHorario();
    } catch (err) { erro(err); }
  };
  if (!edit) return;
  let arrastando = null;
  $$('.ap', tab).forEach((el) => el.addEventListener('dragstart', (ev) => { arrastando = el.dataset.ap; ev.dataTransfer.setData('text/plain', arrastando); }));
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
    ${can('whatsapp') && tel ? `<div style="flex:2 1 280px;min-width:0" class="field"><label for="wamsg">Mensagem (edite antes de enviar)</label><input id="wamsg" class="inp" value="${e(msg)}"></div>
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
  desenharClientes();
}

function desenharClientes() {
  const q = P.busca.trim().toLowerCase(), mesAtual = new Date().getMonth();
  const lista = P.clientes.filter((c) => !q || c.nome.toLowerCase().includes(q) || (c.telefone || '').includes(q));
  const niver = (c) => c.nascimento && Number(c.nascimento.slice(5, 7)) - 1 === mesAtual;
  $('#tab').innerHTML = `<div class="step card stack" style="gap:10px">
      <div class="row" style="justify-content:space-between"><label for="busca" style="font-weight:600">Clientes <span class="muted small">(${P.clientes.length})</span></label>
        <input id="busca" class="inp" type="search" placeholder="Buscar por nome ou telefone" style="width:260px;height:42px" value="${e(P.busca)}"></div>
      ${P.clientes.some(niver) ? `<div class="banner">Aniversariantes do mês: ${P.clientes.filter(niver).map((c) => e(c.nome.split(' ')[0]) + ' (' + c.nascimento.slice(8, 10) + '/' + c.nascimento.slice(5, 7) + ')').join(', ')}</div>` : ''}
      <div class="stagger">${lista.length ? lista.map((c) => `<div class="list-row">
        <div class="avatar" style="width:38px;height:38px;font-size:12px">${e(iniciais(c.nome))}</div>
        <div style="flex:1;min-width:0"><div style="font-weight:600">${e(c.nome)}</div><div class="small muted">${e(c.telefone || 'sem telefone')}${c.email ? ' · ' + e(c.email) : ''}</div></div>
        ${niver(c) ? `<span class="pill">Aniversário ${c.nascimento.slice(8, 10)}/${c.nascimento.slice(5, 7)}</span>` : ''}
        ${can('whatsapp') && c.telefone ? `<a class="btn btn-sm btn-wa" target="_blank" rel="noopener" href="${e(waLink(c.telefone, `Olá, ${c.nome.split(' ')[0]}! Aqui é da ${P.barb.nome}.`))}" aria-label="WhatsApp de ${e(c.nome)}">${IC.wa}</a>` : ''}
      </div>`).join('') : '<p class="muted">Nenhum cliente ainda. Eles aparecem aqui quando agendam pelo link.</p>'}</div>
  </div>`;
  const b = $('#busca');
  if (b) b.oninput = () => { P.busca = b.value; const pos = b.selectionStart; desenharClientes(); const nb = $('#busca'); nb.focus(); nb.setSelectionRange(pos, pos); };
}

// =====================================================================
// CAIXA
// =====================================================================
const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', credito: 'Crédito', debito: 'Débito', outro: 'Outro' };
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
  if (CX.periodo === 'semana') { const seg = addDays(startOfDay(r), -((r.getDay() + 6) % 7)); const dom = addDays(seg, 6); return [seg, addDays(seg, 7), `${seg.getDate()}/${pad(seg.getMonth() + 1)} a ${dom.getDate()}/${pad(dom.getMonth() + 1)}`]; }
  const ini = new Date(r.getFullYear(), r.getMonth(), 1);
  return [ini, new Date(r.getFullYear(), r.getMonth() + 1, 1), ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][r.getMonth()] + ' de ' + r.getFullYear()];
}

async function abaCaixa() {
  const [de, ate] = faixaCaixa();
  const [ag, lc] = await Promise.all([
    sb.from('agendamentos').select('id,inicio,status,servico_nome,preco,valor_pago,forma_pagamento,pago_em,profissional_id,clientes(nome)')
      .eq('barbearia_id', P.barb.id).gte('inicio', de.toISOString()).lt('inicio', ate.toISOString()).in('status', ['marcado', 'concluido']),
    sb.from('lancamentos').select('*').eq('barbearia_id', P.barb.id).gte('data', de.toISOString()).lt('data', ate.toISOString()).order('data', { ascending: false })
  ]);
  if (ag.error) throw ag.error; if (lc.error) throw lc.error;
  CX.ags = ag.data || []; CX.lanc = lc.data || [];
  desenharCaixa();
}

function desenharCaixa() {
  const [, , rotulo] = faixaCaixa();
  const valorAt = (a) => Number(a.valor_pago ?? a.preco ?? 0);
  const concl = CX.ags.filter((a) => a.status === 'concluido');
  const marc = CX.ags.filter((a) => a.status === 'marcado');
  const soma = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
  const lE = CX.lanc.filter((l) => l.tipo === 'entrada'), lS = CX.lanc.filter((l) => l.tipo === 'saida'), lR = CX.lanc.filter((l) => l.tipo === 'retirada');
  const entradas = soma(concl, valorAt) + soma(lE, (l) => Number(l.valor));
  const saidas = soma(lS, (l) => Number(l.valor)), retiradas = soma(lR, (l) => Number(l.valor));
  const saldo = entradas - saidas - retiradas, previsto = soma(marc, (a) => Number(a.preco || 0));
  // por forma de pagamento
  const formas = {};
  concl.forEach((a) => { const k = a.forma_pagamento || 'nao'; formas[k] = (formas[k] || 0) + valorAt(a); });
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
    ...concl.map((a) => ({ data: new Date(a.pago_em || a.inicio), tipo: 'entrada', titulo: a.servico_nome + (a.clientes?.nome ? ' · ' + a.clientes.nome : ''), sub: 'Atendimento', valor: valorAt(a), forma: a.forma_pagamento })),
    ...CX.lanc.map((l) => ({ id: l.id, data: new Date(l.data), tipo: l.tipo, titulo: l.descricao || l.categoria, sub: TIPO_TXT[l.tipo] + ' · ' + l.categoria, valor: Number(l.valor), forma: l.forma_pagamento }))
  ].sort((a, b) => b.data - a.data);
  const kp = (l, v, cor, sub) => `<div class="kpi tilt"><div class="small muted">${l}</div><div class="v" data-contar style="color:${cor}">${money(v)}</div>${sub ? `<div class="small muted" style="margin-top:4px">${sub}</div>` : ''}</div>`;
  $('#tab').innerHTML = `<div class="step stack" style="gap:18px">
    <div class="row" style="justify-content:space-between">
      <div class="row" style="gap:8px">
        ${[['hoje', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, l]) => `<button class="btn btn-sm ${CX.periodo === k ? 'btn-gold' : ''}" data-per="${k}">${l}</button>`).join('')}
        <button class="btn btn-sm" data-nav="-1" aria-label="Período anterior">‹</button>
        <span style="font-weight:600;min-width:150px;text-align:center">${e(rotulo)}</span>
        <button class="btn btn-sm" data-nav="1" aria-label="Próximo período">›</button>
      </div>
      <div class="row" style="gap:8px">
        <button class="btn btn-sm btn-gold" data-novo="entrada">+ Entrada</button>
        <button class="btn btn-sm" data-novo="saida">+ Saída</button>
        <button class="btn btn-sm" data-novo="retirada">+ Retirada</button>
      </div>
    </div>
    <div class="kpis stagger">
      ${kp('Entradas', entradas, 'var(--ok)', `${concl.length} atendimento${concl.length === 1 ? '' : 's'} concluído${concl.length === 1 ? '' : 's'}`)}
      ${kp('Saídas', saidas, 'var(--err)', 'Despesas e comissões')}
      ${kp('Retiradas', retiradas, 'var(--tx2)', 'Saques do caixa')}
      ${kp('Saldo', saldo, saldo < 0 ? 'var(--err)' : 'var(--gold)', previsto > 0 ? `+ ${money(previsto)} a receber de agendados` : 'Entradas − saídas − retiradas')}
    </div>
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
          ${c.falta > 0 ? `<button class="btn btn-sm btn-gold" data-pagar="${c.m.id}" data-valor="${c.falta}">Pagar ${money(c.falta)}</button>` : `<span class="pill">${c.devido > 0 ? 'Quitado' : '—'}</span>`}
        </div>`).join('') : '<p class="muted small">Nenhum profissional atende na agenda.</p>'}
      </div>
    </div>
    <div class="card stack" style="gap:4px">
      <div style="font-weight:600;padding-bottom:6px">Movimentações <span class="small muted">(${movs.length})</span></div>
      ${movs.length ? movs.map((x) => `<div class="list-row">
        <div style="width:54px;text-align:center" class="small muted">${pad(x.data.getDate())}/${pad(x.data.getMonth() + 1)}<br>${hhmm(x.data)}</div>
        <div style="flex:1;min-width:0"><div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e(x.titulo)}</div><div class="small muted">${e(x.sub)}${x.forma ? ' · ' + FORMAS[x.forma] : ''}</div></div>
        <div style="font-weight:600;color:${x.tipo === 'entrada' ? 'var(--ok)' : x.tipo === 'saida' ? 'var(--err)' : 'var(--tx2)'}">${x.tipo === 'entrada' ? '+' : '−'} ${money(x.valor)}</div>
        ${x.id ? `<button class="btn btn-sm btn-ghost" data-del="${x.id}" aria-label="Excluir lançamento">✕</button>` : '<span style="width:44px"></span>'}
      </div>`).join('') : '<p class="muted small" style="margin:0">Nada neste período. Atendimentos concluídos e lançamentos aparecem aqui.</p>'}
    </div>
  </div>`;
  contar($('#tab'));
  $('#tab').onclick = async (ev) => {
    const t = ev.target.closest('[data-per],[data-nav],[data-novo],[data-pagar],[data-del]'); if (!t) return;
    try {
      if (t.dataset.per) { CX.periodo = t.dataset.per; CX.ref = startOfDay(new Date()); await abaCaixa(); }
      if (t.dataset.nav) {
        const n = Number(t.dataset.nav), r = CX.ref;
        CX.ref = CX.periodo === 'hoje' ? addDays(r, n) : CX.periodo === 'semana' ? addDays(r, 7 * n) : new Date(r.getFullYear(), r.getMonth() + n, 1);
        await abaCaixa();
      }
      if (t.dataset.novo) novoLancamento(t.dataset.novo);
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
      <div class="field"><label for="lv">Valor (R$)</label><input class="inp" id="lv" type="number" min="0.01" step="0.01" required inputmode="decimal"></div>
      <div class="field"><label for="ld">Data</label><input class="inp" id="ld" type="date" required value="${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}"></div>
    </div>
    <div class="field"><label for="lc">Categoria</label><select class="inp" id="lc">${CATS[tipo].map((c) => `<option>${c}</option>`).join('')}</select></div>
    <div class="field"><label for="ls">Descrição (opcional)</label><input class="inp" id="ls" maxlength="120" placeholder="${tipo === 'saida' ? 'Ex.: conta de luz de novembro' : tipo === 'entrada' ? 'Ex.: pomada modeladora' : 'Ex.: retirada para o fornecedor'}"></div>
    <div class="grid2">
      <div class="field"><label for="lf">Forma de pagamento</label><select class="inp" id="lf"><option value="">Não informar</option>${Object.entries(FORMAS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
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

function abrirPagamento(a) {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `<form method="dialog" class="stack" style="gap:14px">
    <h2 style="font-size:20px">Concluir atendimento</h2>
    <p class="small muted" style="margin:0">${e(a.servico_nome)} · ${e(a.clientes?.nome || 'Cliente')}</p>
    <div class="field"><label for="pv">Valor recebido (R$)</label><input class="inp" id="pv" type="number" min="0" step="0.01" required value="${Number(a.preco || 0)}" inputmode="decimal"></div>
    <div class="field"><span class="small" style="color:var(--tx2)">Forma de pagamento</span>
      <div class="row" style="gap:8px">${Object.entries(FORMAS).map(([k, v], i) => `<label class="btn btn-sm" style="cursor:pointer"><input type="radio" name="pf" value="${k}" ${i === 0 ? 'checked' : ''} style="accent-color:#C9A45C">${v}</label>`).join('')}</div></div>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn btn-gold" value="ok">Concluir e registrar</button></div>
  </form>`;
  document.body.appendChild(dlg); dlg.showModal();
  dlg.addEventListener('close', async () => {
    const ok = dlg.returnValue === 'ok', valor = Number($('#pv', dlg).value), forma = dlg.querySelector('input[name=pf]:checked')?.value;
    dlg.remove();
    if (!ok) return;
    try {
      const { error } = await sb.from('agendamentos').update({ status: 'concluido', valor_pago: Math.max(0, valor || 0), forma_pagamento: forma, pago_em: new Date().toISOString() }).eq('id', a.id);
      if (error) throw error;
      toast(`Concluído · ${money(valor)} no ${FORMAS[forma]}.`);
      await abaAgenda();
    } catch (err) { erro(err); }
  });
}

// =====================================================================
// EQUIPE E PERMISSÕES
// =====================================================================
async function abaEquipe() {
  const dono = P.papel === 'dono';
  const ativos = P.membros.filter((m) => m.atende && m.ativo).length;
  const limite = P.barb.plano === 'profissional' ? null : 6;
  $('#tab').innerHTML = `<div class="step stack" style="gap:18px">
    <div class="card stack" style="gap:4px">
      ${P.membros.map((m) => `<div class="list-row" style="flex-wrap:wrap">
        <div class="avatar" style="width:42px;height:42px;font-size:12px">${e(iniciais(m.nome))}</div>
        <div style="flex:1 1 180px;min-width:0"><div style="font-weight:600">${e(m.nome)} ${m.user_id ? '' : '<span class="pill" style="background:rgba(244,239,230,.08);color:var(--tx3)">convite pendente</span>'}</div><div class="small muted">${e(m.email)}</div></div>
        ${m.papel === 'dono' ? '<span class="pill">Dono</span>' : `<select class="inp" data-papel="${m.id}" style="width:auto;height:40px" aria-label="Papel de ${e(m.nome)}">${['admin', 'barbeiro', 'recepcao'].map((p) => `<option value="${p}" ${m.papel === p ? 'selected' : ''}>${PAPEIS[p]}</option>`).join('')}</select>`}
        <input class="inp" data-esp="${m.id}" value="${e(m.especialidade || '')}" placeholder="Especialidade" style="width:180px;height:40px" aria-label="Especialidade de ${e(m.nome)}">
        ${can('caixa') && m.atende ? `<label class="row small" style="gap:6px;flex-wrap:nowrap">Comissão <input class="inp" data-com="${m.id}" type="number" min="0" max="100" step="1" value="${Number(m.comissao_pct || 0)}" style="width:76px;height:40px" aria-label="Comissão de ${e(m.nome)} em porcentagem">%</label>` : ''}
        <label class="row small" style="gap:6px;flex-wrap:nowrap"><button type="button" class="sw" role="switch" aria-checked="${m.atende}" data-atende="${m.id}" aria-label="${e(m.nome)} atende na agenda"><span></span></button>Atende</label>
        ${m.papel !== 'dono' ? `<button class="btn btn-sm btn-ghost" data-remover="${m.id}">Remover</button>` : ''}
      </div>`).join('')}
      <div class="small muted" style="padding-top:8px">Profissionais na agenda: ${ativos}${limite ? ' de ' + limite + ' do plano Essencial' : ' (plano Profissional, sem limite)'}.</div>
    </div>
    <form id="fConv" class="card stack" style="gap:12px">
      <div style="font-weight:600">Convidar pessoa</div>
      <div class="row" style="align-items:flex-end">
        <div class="field" style="flex:1 1 160px"><label for="cvn">Nome</label><input class="inp" id="cvn" required></div>
        <div class="field" style="flex:1 1 200px"><label for="cve">E-mail (o mesmo do Google dela)</label><input class="inp" id="cve" type="email" required></div>
        <div class="field" style="flex:0 1 160px"><label for="cvp">Papel</label><select class="inp" id="cvp"><option value="barbeiro">Barbeiro</option><option value="recepcao">Recepção</option><option value="admin">Administrador</option></select></div>
        <label class="row small" style="gap:6px;height:48px"><input type="checkbox" id="cva" checked style="width:20px;height:20px;accent-color:#C9A45C">Atende na agenda</label>
        <button class="btn btn-gold">Convidar</button>
      </div>
      <div class="small muted">A pessoa entra em <b style="color:var(--tx)">${e(location.host)}/#/entrar</b> com esse e-mail e já cai no painel com o papel escolhido.</div>
    </form>
    <div class="row" style="justify-content:space-between"><h2 style="font-size:18px;font-weight:500">O que cada papel pode fazer</h2>${dono ? '' : '<span class="small muted">Só o Dono altera as permissões.</span>'}</div>
    <div class="mx">
      <div class="mx-row h"><span>Permissão</span><span>Dono</span><span>Administrador</span><span>Barbeiro</span><span>Recepção</span></div>
      ${PERMS.map(([k, l]) => `<div class="mx-row"><span>${l}</span><span class="small gold">Sempre</span>
        ${['admin', 'barbeiro', 'recepcao'].map((p) => `<span><button class="sw" role="switch" aria-checked="${!!P.barb.permissoes?.[p]?.[k]}" data-perm="${p}.${k}" aria-label="${l} para ${PAPEIS[p]}" ${dono ? '' : 'disabled'}><span></span></button></span>`).join('')}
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
      if (sp) { const { error } = await sb.from('membros').update({ papel: sp.value }).eq('id', sp.dataset.papel); if (error) throw error; P.membros.find((x) => x.id === sp.dataset.papel).papel = sp.value; toast('Papel atualizado.'); }
      const cm = ev.target.closest('[data-com]');
      if (cm) { const v = Math.min(100, Math.max(0, Number(cm.value) || 0)); const { data, error } = await sb.from('membros').update({ comissao_pct: v }).eq('id', cm.dataset.com).select(); if (error) throw error; if (!data?.length) throw new Error('Só o Dono pode alterar a própria comissão.'); P.membros.find((x) => x.id === cm.dataset.com).comissao_pct = v; toast('Comissão salva.'); }
      const es = ev.target.closest('[data-esp]');
      if (es) { const { error } = await sb.from('membros').update({ especialidade: es.value.trim() || null }).eq('id', es.dataset.esp); if (error) throw error; toast('Especialidade salva.'); }
    } catch (err) { erro(err); }
  };
  tab.onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const { data, error } = await sb.from('membros').insert({
        barbearia_id: P.barb.id, nome: $('#cvn').value.trim(), email: $('#cve').value.trim().toLowerCase(), papel: $('#cvp').value, atende: $('#cva').checked
      }).select().single();
      if (error) throw error;
      P.membros.push(data); toast('Convite criado. Avise a pessoa para entrar com esse e-mail.'); abaEquipe();
    } catch (err) { erro(err); }
  };
}

// =====================================================================
// PERSONALIZAÇÃO
// =====================================================================
async function enviarImagem(file) {
  if (!file) return null;
  if (file.size > 5 * 1024 * 1024) throw new Error('A imagem precisa ter até 5 MB.');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const caminho = `${P.barb.id}/${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('imagens').upload(caminho, file, { cacheControl: '31536000', upsert: false, contentType: file.type });
  if (error) throw error;
  return sb.storage.from('imagens').getPublicUrl(caminho).data.publicUrl;
}

async function abaPersonalizar() {
  const b = P.barb, dono = P.papel === 'dono';
  const ordemDias = [1, 2, 3, 4, 5, 6, 0];
  $('#tab').innerHTML = `<div class="step row" style="align-items:flex-start;gap:18px">
    ${can('personalizar') ? `<form id="fBarb" class="stack" style="flex:1 1 360px;min-width:0;gap:14px">
      <div class="cover tilt" style="height:200px">${b.capa_url ? `<img src="${e(b.capa_url)}" alt="">` : '<div class="stripes"></div>'}
        <div class="info row" style="justify-content:space-between;transform:none"><div><div class="small muted">Foto de capa</div><div style="font-weight:600">${b.capa_url ? 'Trocar a foto' : 'Envie uma foto da barbearia'}</div></div>
        <label class="btn btn-light btn-sm" style="cursor:pointer">Escolher foto<input type="file" accept="image/*" id="capaFile" class="sr"></label></div></div>
      <div class="card stack" style="gap:12px">
        <div class="field"><label for="bn">Nome</label><input class="inp" id="bn" value="${e(b.nome)}" required maxlength="80"></div>
        <div class="field"><label for="be">Endereço</label><input class="inp" id="be" value="${e(b.endereco || '')}" placeholder="Rua, número, bairro"></div>
        <div class="field"><label for="bw">WhatsApp da barbearia</label><input class="inp" id="bw" type="tel" value="${e(b.whatsapp || '')}" placeholder="(00) 0 0000-0000"></div>
      </div>
      <div class="card stack" style="gap:8px"><div style="font-weight:600">Horário de funcionamento</div>
        ${ordemDias.map((d) => { const h = b.horarios?.[String(d)]; return `<div class="row" style="gap:10px;flex-wrap:nowrap">
          <label class="row small" style="gap:8px;width:120px;flex-wrap:nowrap"><input type="checkbox" data-aberto="${d}" ${h ? 'checked' : ''} style="width:18px;height:18px;accent-color:#C9A45C">${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][d]}</label>
          <input class="inp" type="time" data-abre="${d}" value="${h ? h[0] : '09:00'}" style="height:40px" aria-label="Abre">
          <span class="muted small">às</span>
          <input class="inp" type="time" data-fecha="${d}" value="${h ? h[1] : '19:00'}" style="height:40px" aria-label="Fecha"></div>`; }).join('')}
      </div>
      ${dono ? `<div class="card stack" style="gap:10px"><div style="font-weight:600">Plano</div>
        ${Object.entries(PLANOS).map(([id, p]) => `<label class="row small" style="gap:10px"><input type="radio" name="plano" value="${id}" ${b.plano === id ? 'checked' : ''} style="width:18px;height:18px;accent-color:#C9A45C">${p.nome} · R$ ${p.preco}/mês · ${p.limite}</label>`).join('')}
      </div>` : ''}
      <button class="btn btn-gold btn-lg">Salvar alterações</button>
    </form>` : ''}
    ${can('servicos') ? `<div class="card stack" style="flex:2 1 520px;min-width:0;gap:6px">
      <div class="row" style="justify-content:space-between;padding-bottom:6px"><div style="font-weight:600">Serviços <span class="small muted">(${P.servicos.length})</span></div>
        <div class="row" style="gap:8px"><button class="btn btn-sm btn-gold" data-a="lista">+ Escolher da lista</button><button class="btn btn-sm" data-a="addSvc">+ Personalizado</button></div></div>
      ${P.servicos.length ? gruposServicos().map(([cat, lista]) => `
        <div class="small gold" style="padding:14px 0 2px;letter-spacing:1px;text-transform:uppercase">${e(cat)}</div>
        ${lista.map((s) => `<div class="list-row" style="flex-wrap:wrap" data-svc="${s.id}">
        <label class="thumb" style="cursor:pointer" title="Trocar foto">${s.imagem_url ? `<img src="${e(s.imagem_url)}" alt="">` : IC[s.icone] || IC.tesoura}<input type="file" accept="image/*" class="sr" data-foto="${s.id}"></label>
        <input class="inp" data-f="nome" value="${e(s.nome)}" style="flex:1 1 170px;height:40px" aria-label="Nome do serviço">
        <select class="inp" data-f="categoria" style="width:auto;height:40px" aria-label="Categoria">${CATEGORIAS.map((c) => `<option ${(s.categoria || 'Outros') === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <input class="inp" data-f="duracao_min" type="number" min="5" max="600" step="5" value="${s.duracao_min}" style="width:82px;height:40px" aria-label="Duração em minutos"><span class="small muted">min</span>
        <input class="inp" data-f="preco" type="number" min="0" step="0.01" value="${Number(s.preco)}" style="width:92px;height:40px" aria-label="Preço em reais"><span class="small muted">R$</span>
        <select class="inp" data-f="icone" style="width:auto;height:40px" aria-label="Ícone padrão">${ICONES.map(([v, l]) => `<option value="${v}" ${s.icone === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="sw" role="switch" aria-checked="${s.ativo}" data-f="ativo" aria-label="Serviço ativo"><span></span></button>
        ${s.imagem_url ? `<button class="btn btn-sm btn-ghost" data-a="semFoto">Usar ícone padrão</button>` : ''}
        <button class="btn btn-sm btn-ghost" data-a="delSvc">Excluir</button>
      </div>`).join('')}`).join('') : '<p class="muted">Nenhum serviço ainda. Comece pela lista pronta.</p>'}
      <div class="small muted" style="padding-top:8px">As mudanças salvam sozinhas. Sem foto, o serviço usa o ícone escolhido. A chave desligada esconde o serviço dos clientes.</div>
    </div>` : ''}
  </div>`;

  const tab = $('#tab');
  const capa = $('#capaFile');
  if (capa) capa.onchange = async () => {
    try { toast('Enviando foto…'); const url = await enviarImagem(capa.files[0]); await salvarBarb({ capa_url: url }); toast('Capa atualizada!'); abaPersonalizar(); } catch (err) { erro(err); }
  };
  const bw = $('#bw'); if (bw) bw.oninput = () => (bw.value = mascaraTel(bw.value));
  tab.onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const horarios = {};
      for (let d = 0; d < 7; d++) {
        const aberto = $(`[data-aberto="${d}"]`).checked, a = $(`[data-abre="${d}"]`).value, f = $(`[data-fecha="${d}"]`).value;
        if (aberto && toMin(f) <= toMin(a)) throw new Error('O horário de fechar precisa ser depois do de abrir.');
        horarios[String(d)] = aberto ? [a, f] : null;
      }
      const mud = { nome: $('#bn').value.trim(), endereco: $('#be').value.trim() || null, whatsapp: $('#bw').value.trim() || null, horarios };
      const pl = tab.querySelector('input[name=plano]:checked'); if (pl && pl.value !== P.barb.plano) mud.plano = pl.value;
      await salvarBarb(mud); toast('Alterações salvas.'); desenhar();
    } catch (err) { erro(err); }
  };
  tab.onchange = async (ev) => {
    const row = ev.target.closest('[data-svc]'); if (!row) return;
    const id = row.dataset.svc;
    try {
      if (ev.target.dataset.foto) { toast('Enviando foto…'); const url = await enviarImagem(ev.target.files[0]); await salvarSvc(id, { imagem_url: url }); abaPersonalizar(); return; }
      const f = ev.target.dataset.f; if (!f) return;
      let v = ev.target.value;
      if (f === 'duracao_min') v = Math.max(5, parseInt(v, 10) || 30);
      if (f === 'preco') v = Math.max(0, Number(v) || 0);
      if (f === 'nome' && !v.trim()) return toast('O serviço precisa de um nome.', true);
      await salvarSvc(id, { [f]: v }); toast('Salvo.');
      if (f === 'icone' || f === 'categoria') abaPersonalizar();
    } catch (err) { erro(err); }
  };
  tab.onclick = async (ev) => {
    const a = ev.target.closest('[data-a]')?.dataset.a, row = ev.target.closest('[data-svc]');
    try {
      if (a === 'lista') return abrirCatalogo();
      if (a === 'addSvc') {
        const { data, error } = await sb.from('servicos').insert({ barbearia_id: P.barb.id, nome: 'Novo serviço', duracao_min: 30, preco: 0, categoria: 'Outros', ordem: P.servicos.length + 1 }).select().single();
        if (error) throw error; P.servicos.push(data); abaPersonalizar();
      }
      if (!row) return;
      const id = row.dataset.svc;
      const sw = ev.target.closest('[data-f="ativo"]');
      if (sw) { const s = P.servicos.find((x) => x.id === id); await salvarSvc(id, { ativo: !s.ativo }); sw.setAttribute('aria-checked', String(s.ativo)); }
      if (a === 'semFoto') { await salvarSvc(id, { imagem_url: null }); abaPersonalizar(); }
      if (a === 'delSvc') {
        if (!confirm('Excluir este serviço? Os horários já marcados continuam na agenda.')) return;
        const { error } = await sb.from('servicos').delete().eq('id', id); if (error) throw error;
        P.servicos = P.servicos.filter((x) => x.id !== id); abaPersonalizar();
      }
    } catch (err) { erro(err); }
  };
}

function gruposServicos() {
  const ordem = (c) => { const i = CATEGORIAS.indexOf(c); return i < 0 ? 99 : i; };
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
    <p class="small muted" style="margin:0">Marque os que você oferece. Depois é só ajustar preço e tempo.</p>
    <div style="max-height:60vh;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:18px;padding-right:6px">
      ${Object.entries(CATALOGO).map(([cat, itens]) => `<fieldset style="border:0;padding:0;margin:0" class="stack">
        <legend class="small gold" style="letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">${cat}</legend>
        ${itens.map(([n, min, ic], i) => { const ja = tem.has(n.toLowerCase()); return `<label class="row small" style="gap:10px;flex-wrap:nowrap;min-height:34px;${ja ? 'opacity:.45' : ''}">
          <input type="checkbox" data-cat="${e(cat)}" data-i="${i}" ${ja ? 'disabled' : ''} style="width:18px;height:18px;accent-color:#C9A45C">
          <span class="gold" style="display:flex;transform:scale(.75)">${IC[ic]}</span><span style="flex:1">${e(n)}<span class="muted"> · ${min} min${ja ? ' · já tem' : ''}</span></span></label>`; }).join('')}
      </fieldset>`).join('')}
    </div>
    <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" value="cancel">Cancelar</button><button class="btn btn-gold" value="ok">Adicionar selecionados</button></div>
  </form>`;
  document.body.appendChild(dlg); dlg.showModal();
  dlg.addEventListener('close', async () => {
    const marcados = [...dlg.querySelectorAll('input[type=checkbox]:checked')].map((c) => [c.dataset.cat, CATALOGO[c.dataset.cat][Number(c.dataset.i)]]);
    const ok = dlg.returnValue === 'ok'; dlg.remove();
    if (!ok || !marcados.length) return;
    try {
      let ordem = P.servicos.length;
      const novos = marcados.map(([cat, [nome, min, ic]]) => ({ barbearia_id: P.barb.id, nome, duracao_min: min, preco: 0, icone: ic, categoria: cat, ordem: ++ordem }));
      const { data, error } = await sb.from('servicos').insert(novos).select();
      if (error) throw error;
      P.servicos.push(...data);
      toast(`${data.length} ${data.length === 1 ? 'serviço adicionado' : 'serviços adicionados'}. Agora coloque os preços.`);
      abaPersonalizar();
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
