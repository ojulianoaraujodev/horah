import { linkBarbearia, sb, $, e, app, mount, loading, toast, erro, money, pad, IC, PLANOS, PRECOS, usuario, sair, entrarGoogle, botaoTema, contar, aplicarMarca } from './lib.js?v=202612141327';

const A = { lista: [], busca: '', filtro: 'todas' };
const precoDe = (b) => (PRECOS[b.pais || 'BR'] || PRECOS.BR).mes || 0;
const fmt = (pais, v) => (pais === 'US' ? '$' : 'R$ ') + Number(v).toLocaleString(pais === 'US' ? 'en-US' : 'pt-BR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
const data = (iso) => { const d = new Date(iso); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };

function situacao(b) {
  const agora = new Date();
  if (b.assinatura_ativa && (!b.pago_ate || new Date(b.pago_ate) > agora))
    return { id: 'ativa', txt: b.pago_ate ? 'Ativa até ' + data(b.pago_ate) : 'Ativa sem prazo', cor: '#2FA866' };
  if (new Date(b.teste_ate) > agora) {
    const dias = Math.ceil((new Date(b.teste_ate) - agora) / 864e5);
    return { id: 'teste', txt: `Em teste · ${dias} ${dias === 1 ? 'dia' : 'dias'}`, cor: '#C9A45C' };
  }
  return { id: 'pausada', txt: b.assinatura_ativa ? 'Pagamento vencido' : 'Pausada', cor: '#E8664A' };
}

export async function admin() {
  aplicarMarca(null);
  document.title = 'HoraH · Administração';
  loading();
  const u = await usuario();
  if (!u) {
    mount(`<div class="loading"><div class="wordmark" style="font-size:26px">Hora<span>H</span></div><p class="muted">Administração da HoraH</p>
      <button class="btn btn-light btn-lg" id="g">${IC.google} Entrar com Google</button></div>`);
    $('#g').onclick = entrarGoogle;
    return;
  }
  const { data: lista, error } = await sb.rpc('admin_listar');
  if (error) {
    mount(`<div class="loading">${IC.lock}<h2 style="font-size:22px">Acesso restrito</h2><p class="muted">${e(u.email)} não é administrador da HoraH.</p><button class="btn" id="s">Sair</button></div>`);
    $('#s').onclick = sair;
    return;
  }
  A.lista = lista || [];
  const { data: kw } = await sb.rpc('admin_kiwify');
  A.kiwify = kw || [];
  A.em = new Date();
  desenhar();
}

async function atualizar(btn) {
  if (btn) { btn.disabled = true; btn.classList.add('girando'); }
  try {
    const [l, k] = await Promise.all([sb.rpc('admin_listar'), sb.rpc('admin_kiwify')]);
    if (l.error) throw l.error;
    A.lista = l.data || []; A.kiwify = k.data || A.kiwify; A.em = new Date();
    desenhar(); toast('Informações atualizadas.');
  } catch (err) { if (btn) { btn.disabled = false; btn.classList.remove('girando'); } erro(err); }
}

function desenhar() {
  const tudo = A.lista.map((b) => ({ ...b, sit: situacao(b) }));
  // contas de teste internas ficam fora dos totais e da lista principal
  const todas = tudo.filter((b) => !b.interna), internas = tudo.filter((b) => b.interna);
  const cont = (id) => todas.filter((b) => b.sit.id === id).length;
  const ativas = todas.filter((b) => b.sit.id === 'ativa' && b.pago_ate);
  const soma = (p) => ativas.filter((b) => (b.pais || 'BR') === p).reduce((s, b) => s + precoDe(b), 0);
  const mrr = fmt('BR', soma('BR')) + (soma('US') ? ' + ' + fmt('US', soma('US')) : '');
  const q = A.busca.trim().toLowerCase();
  const vis = (A.filtro === 'internas' ? internas : todas).filter((b) => (A.filtro === 'todas' || A.filtro === 'internas' || b.sit.id === A.filtro) &&
    (!q || b.nome.toLowerCase().includes(q) || (b.dono_email || '').toLowerCase().includes(q) || b.slug.includes(q)));
  const base = location.origin + location.pathname;
  mount(`<div class="wrap" style="gap:24px">
    <header class="row" style="justify-content:space-between">
      <div><a class="wordmark" href="#/">Hora<span>H</span></a> <span class="pill" style="margin-left:8px">Administração</span></div>
      <div class="row" style="gap:8px">${botaoTema()}<button class="btn btn-sm btn-gold" data-a="atualizar" title="Buscar as informações mais recentes"><svg class="ic-at" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg> Atualizar</button><button class="btn btn-sm" data-a="sair">Sair</button></div>
    </header>
    <div class="kpis">
      ${[['Barbearias', todas.length], ['Em teste', cont('teste')], ['Ativas', cont('ativa')], ['Pausadas', cont('pausada')], ['Receita mensal', mrr]]
        .map(([l, v], i) => `<div class="kpi tilt"${i === 4 ? ' style="grid-column:span 2"' : ''}><div class="small muted">${l}</div><div class="v" ${i === 4 ? 'style="color:var(--gold);white-space:normal;overflow:visible;line-height:1.2"' : 'data-contar'}>${v}</div></div>`).join('')}
    </div>
    <div class="row" style="justify-content:space-between">
      <div class="row" style="gap:6px">${[['todas', 'Todas'], ['teste', 'Em teste'], ['ativa', 'Ativas'], ['pausada', 'Pausadas'], ['internas', `Contas de teste (${internas.length})`]]
        .map(([id, l]) => `<button class="btn btn-sm ${A.filtro === id ? 'btn-gold' : ''}" data-f="${id}">${l}</button>`).join('')}</div>
      <input id="busca" class="inp" type="search" placeholder="Buscar nome, e-mail ou link" value="${e(A.busca)}" style="width:280px;height:42px">
    </div>
    <p class="small muted" style="margin:-8px 0 0">${A.em ? `Atualizado às ${A.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` : ''}${internas.length && A.filtro !== 'internas' ? ` Os totais não contam ${internas.length} ${internas.length === 1 ? 'conta de teste' : 'contas de teste'} da HoraH.` : ''}</p>
    ${kiwifyBloco()}
    <div class="stack stagger" style="gap:12px">
      ${vis.length ? vis.map((b) => `<div class="card stack" style="gap:12px" data-id="${b.id}">
        <div class="row" style="justify-content:space-between;align-items:flex-start">
          <div style="min-width:0">
            <div style="font-size:17px;font-weight:600">${(b.pais || 'BR') === 'US' ? '🇺🇸' : '🇧🇷'} ${e(b.nome)}</div>
            <div class="small muted">${e(b.dono_nome || '')} · ${e(b.dono_email || 'sem dono')} · criada em ${data(b.criado_em)}</div>
            <a class="small" href="${e(linkBarbearia(b.slug))}" target="_blank" rel="noopener">${e(location.host + '/' + b.slug)}</a>
          </div>
          <div class="row" style="gap:6px;flex-wrap:nowrap">${b.interna ? '<span class="pill">Conta de teste</span>' : ''}<span class="pill" style="background:${b.sit.cor}22;color:${b.sit.cor}">${e(b.sit.txt)}</span></div>
        </div>
        <div class="small muted">${b.profissionais} de ${10 + Number(b.extras || 0)} profissionais · ${b.clientes} clientes · ${b.agendamentos_30d} agendamentos nos últimos 30 dias</div>
        <div class="row" style="gap:8px">
          <label class="row small" style="gap:6px;flex-wrap:nowrap" title="Profissionais adicionais (R$ 5 / US$ 5 por mês cada)">Adicionais <input class="inp" data-extras type="number" min="0" max="500" step="1" value="${Number(b.extras || 0)}" style="width:72px;height:40px" aria-label="Profissionais adicionais"></label>
          <button class="btn btn-sm btn-gold" data-a="mes">Ativar +30 dias</button>
          <button class="btn btn-sm" data-a="sem_prazo">Ativar sem prazo</button>
          <button class="btn btn-sm" data-a="teste7">Teste +7 dias</button>
          <button class="btn btn-sm btn-ghost" data-a="pausar" style="color:#F0A08C">Pausar</button>
        </div>
        <div class="row" style="gap:8px;align-items:center">
          <span class="small muted">Ajustar dias:</span>
          <input class="inp" data-dias type="number" step="1" min="-3650" max="3650" placeholder="ex.: 15" style="width:110px;height:40px" aria-label="Número de dias">
          <button class="btn btn-sm" data-a="dias">Somar aos dias pagos</button>
          <button class="btn btn-sm" data-a="teste_dias">Somar ao teste</button>
          <span class="small muted">Use número negativo para tirar dias.</span>
        </div>
        <label class="row small" style="gap:8px;cursor:pointer;flex-wrap:nowrap"><input type="checkbox" data-interna ${b.interna ? 'checked' : ''} style="accent-color:var(--gold);width:18px;height:18px">Conta de teste da HoraH (fica fora dos totais)</label>
        <input class="inp" data-obs value="${e(b.obs_admin || '')}" placeholder="Anotação interna (ex.: pagou via Pix em 10/12)" style="height:42px">
      </div>`).join('') : '<p class="muted">Nenhuma barbearia aqui.</p>'}
    </div>
  </div>`);
  const root = app();
  if (!A.contou) { contar(root); A.contou = true; }
  const b = $('#busca');
  b.oninput = () => { A.busca = b.value; const p = b.selectionStart; desenhar(); const nb = $('#busca'); nb.focus(); nb.setSelectionRange(p, p); };
  root.onclick = async (ev) => {
    const f = ev.target.closest('[data-f]'); if (f) { A.filtro = f.dataset.f; desenhar(); return; }
    const a = ev.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'sair') return sair();
    if (a === 'atualizar') return atualizar(ev.target.closest('[data-a]'));
    const id = ev.target.closest('[data-id]')?.dataset.id; if (!id) return;
    const nome = A.lista.find((x) => x.id === id)?.nome;
    if (a === 'pausar' && !confirm(`Pausar ${nome}? A agenda online dela para de aceitar horários.`)) return;
    if (a === 'dias' || a === 'teste_dias') {
      const n = parseInt(ev.target.closest('[data-id]').querySelector('[data-dias]').value, 10);
      if (!n) { toast('Digite quantos dias (ex.: 15, ou -5 para tirar).'); return; }
      if (!confirm(`${n > 0 ? 'Somar' : 'Tirar'} ${Math.abs(n)} ${Math.abs(n) === 1 ? 'dia' : 'dias'} ${a === 'dias' ? 'de acesso pago' : 'de teste'} em ${nome}?`)) return;
      await acao(id, a, null, String(n), `${n > 0 ? '+' : ''}${n} ${Math.abs(n) === 1 ? 'dia' : 'dias'} ${a === 'dias' ? 'pagos' : 'de teste'} em ${nome}.`);
      return;
    }
    await acao(id, a, null, null, { mes: 'Ativada por mais 30 dias.', sem_prazo: 'Ativada sem prazo.', teste7: 'Teste estendido em 7 dias.', pausar: 'Barbearia pausada.' }[a]);
  };
  root.onchange = async (ev) => {
    const id = ev.target.closest('[data-id]')?.dataset.id; if (!id) return;
    if (ev.target.matches('[data-extras]')) { const n = Math.max(0, parseInt(ev.target.value, 10) || 0); await acao(id, 'extras', null, String(n), `Limite: ${10 + n} profissionais (${n} ${n === 1 ? 'adicional' : 'adicionais'}).`); }
    if (ev.target.matches('[data-interna]')) await acao(id, 'interna', null, String(ev.target.checked), ev.target.checked ? 'Marcada como conta de teste.' : 'Agora conta nos totais.');
    if (ev.target.matches('[data-obs]')) await acao(id, 'obs', null, ev.target.value, 'Anotação salva.');
  };
}

function kiwifyBloco() {
  const ev = A.kiwify || [];
  const nomeEv = { order_approved: 'Compra aprovada', subscription_renewed: 'Renovação', subscription_canceled: 'Cancelamento', subscription_late: 'Atrasada', order_refunded: 'Reembolso', chargeback: 'Chargeback' };
  const aguard = ev.filter((k) => k.valido && /^aguardando/.test(k.resultado || ''));
  return `<details class="card stack" style="gap:10px" ${aguard.length ? 'open' : ''}>
    <summary style="cursor:pointer;font-weight:600">Pagamentos da Kiwify <span class="small muted">(${ev.length} avisos recebidos${aguard.length ? ` · <span class="gold">${aguard.length} aguardando cadastro</span>` : ''})</span></summary>
    ${ev.length ? `<div class="stack" style="gap:2px;margin-top:10px">${ev.slice(0, 30).map((k) => `<div class="list-row" style="flex-wrap:wrap">
      <div style="flex:1 1 260px;min-width:0"><div style="font-weight:600">${e(nomeEv[k.evento] || k.evento || 'Aviso')} · ${e(k.email || 'sem e-mail')}</div>
      <div class="small muted">${data(k.recebido_em)} ${new Date(k.recebido_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${e(k.produto || '')}${k.barbearia ? ' · ' + e(k.barbearia) : ''}</div></div>
      <span class="pill" style="${k.valido ? '' : 'background:var(--errbg);color:var(--err2)'}">${e(k.resultado || '')}</span></div>`).join('')}</div>`
      : '<p class="small muted" style="margin:10px 0 0">Nenhum aviso recebido ainda. Quando alguém comprar, ele aparece aqui e a barbearia é liberada sozinha.</p>'}
    <p class="small muted" style="margin:6px 0 0">Se o comprador usar na Kiwify um e-mail diferente do que usa no HoraH, o aviso fica "aguardando". Nesse caso, ative a barbearia manualmente aqui embaixo.</p>
  </details>`;
}

async function acao(id, a, plano, obs, msg) {
  try {
    const { error } = await sb.rpc('admin_definir', { p_id: id, p_acao: a, p_plano: plano, p_obs: obs });
    if (error) throw error;
    const { data, error: e2 } = await sb.rpc('admin_listar'); if (e2) throw e2;
    A.lista = data || []; toast(msg); desenhar();
  } catch (err) { erro(err); }
}
