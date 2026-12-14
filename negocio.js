import { evento } from './metrica.js?v=202612141541';
import { nomePapel, SLUGS_RESERVADOS, sb, $, e, app, mount, loading, toast, erro, IC, botaoTema, figuras, PAPEIS, PLANOS, PRECOS, DIAS_TESTE, entrarGoogle, entrarEmail, usuario, sair, slugify, mascaraTel, soDigitos, EN, REG, definirPais, money, telPlaceholder, FUSOS, aplicarMarca } from './lib.js?v=202612141541';

export const BARB_KEY = 'horah_barb';

function ladoEsquerdo() {
  return `<div class="split-l">
    <a class="wordmark" href="#/" style="font-size:22px">Hora<span>H</span> <span style="font-family:var(--font);font-weight:500;font-size:13px;color:var(--tx3);margin-left:8px">para negócios</span></a>
    <div style="flex:1;display:flex;align-items:center;justify-content:center;perspective:1200px;min-height:340px">
      <div class="hover"><div class="iso">
        <div class="c1" style="background:var(--card);border:1px solid var(--line);transform:translateZ(0);box-shadow:0 40px 60px var(--shadow)"><div class="small muted">Faturamento do dia</div><div style="margin-top:10px;font-family:var(--disp);font-size:26px">R$ ••••</div></div>
        <div class="c2" style="background:var(--card2);border:1px solid var(--line2);transform:translateZ(60px)"><div class="small muted">Equipe</div><div class="row" style="margin-top:12px;gap:8px">${['RA', 'DI', 'CA'].map((x) => `<div class="avatar" style="width:38px;height:38px;font-size:11px">${x}</div>`).join('')}</div></div>
        <div class="c3" style="background:var(--paper);color:#0B0B0C;transform:translateZ(120px);box-shadow:0 0 0 1px color-mix(in srgb, var(--gold) 60%, transparent)"><div class="small" style="color:#5E584E">Próximo cliente</div><div style="margin-top:8px;font-family:var(--disp);font-size:30px;font-weight:700">14:15</div><div style="margin-top:4px;font-size:14px">Corte</div></div>
      </div></div>
    </div>
    <p class="muted" style="margin:0;max-width:420px;line-height:1.55">Agenda, equipe, clientes e caixa da sua barbearia ou salão num lugar só. Cada pessoa vê só o que o papel dela permite.</p>
  </div>`;
}

function formLogin(titulo, sub) {
  return `<div class="step stack" style="gap:16px">
    <div class="row" style="justify-content:space-between"><a class="wordmark split-mobile" href="#/">Hora<span>H</span></a><span></span>${botaoTema()}</div>
    <h1 style="font-size:30px;font-weight:700">${titulo}</h1>
    <p class="muted" style="margin:0 0 6px">${sub}</p>
    <button class="btn btn-light btn-lg" data-a="google">${IC.google} Entrar com Google</button>
    <div class="divider">ou receba um link no e-mail</div>
    <form id="fLogin" class="stack">
      <div class="field"><label for="lem">E-mail</label><input class="inp" id="lem" type="email" required autocomplete="email" placeholder="voce@suabarbearia.com"></div>
      <button class="btn btn-gold btn-lg" type="submit">Enviar link de acesso</button>
      <p id="lmsg" class="small muted hidden" style="margin:0;line-height:1.5"></p>
    </form>`;
}

function bindLogin() {
  app().onclick = async (ev) => {
    const b = ev.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'google') await entrarGoogle();
    if (b.dataset.a === 'sair') await sair();
  };
  app().onsubmit = async (ev) => {
    if (ev.target.id !== 'fLogin') return;
    ev.preventDefault();
    const btn = ev.target.querySelector('button'); btn.disabled = true;
    const em = $('#lem').value.trim();
    if (await entrarEmail(em)) {
      const m = $('#lmsg'); m.classList.remove('hidden');
      m.innerHTML = `Enviamos um link para <b style="color:var(--tx)">${e(em)}</b>. Abra neste mesmo aparelho e navegador.`;
    } else btn.disabled = false;
  };
}

export async function entrar() {
  aplicarMarca(null);
  definirPais(EN ? 'US' : 'BR');
  document.title = 'HoraH · Área do negócio';
  loading();
  const u = await usuario();
  if (!u) {
    mount(`${figuras(6)}<div class="split">${ladoEsquerdo()}<div class="split-r"><div>
      ${formLogin('Área do negócio', 'Para donos, administradores, barbeiros e recepção.')}
      <div class="card grid2" style="margin-top:4px;gap:12px 16px">
        ${[['dono', 'Tudo, inclusive financeiro'], ['admin', 'Gestão, sem financeiro'], ['barbeiro', 'A própria agenda'], ['recepcao', 'Agenda de todos e clientes']]
          .map(([p, d]) => `<div><div style="font-size:13px;font-weight:600;color:${p === 'dono' ? 'var(--gold)' : 'var(--tx)'}">${nomePapel(p)}</div><div class="small muted" style="margin-top:2px">${d}</div></div>`).join('')}
      </div>
      <p class="small muted" style="margin:6px 0 0">Ainda não usa a HoraH? <a href="#/planos">Cadastrar minha barbearia ou salão</a></p>
    </div></div></div></div>`);
    bindLogin();
    return;
  }
  await sb.rpc('aceitar_convites');
  const { data: barbs, error } = await sb.rpc('minhas_barbearias');
  if (error) throw error;
  if (!barbs || barbs.length === 0) {
    mount(`${figuras(6)}<div class="split">${ladoEsquerdo()}<div class="split-r"><div class="step stack" style="gap:16px">
      <h1 style="font-size:26px">Nenhuma barbearia ligada a esta conta</h1>
      <p class="muted" style="margin:0;line-height:1.5">Você entrou como <b style="color:var(--tx)">${e(u.email)}</b>. Se você trabalha numa barbearia, peça ao Dono para te convidar com este e-mail. Se é o dono, crie a sua agora.</p>
      <a class="btn btn-gold btn-lg" href="#/criar">Criar minha barbearia</a>
      <button class="btn btn-ghost" data-a="sair">Entrar com outra conta</button>
    </div></div></div>`);
    bindLogin();
    return;
  }
  if (barbs.length === 1) { escolher(barbs[0].id); return; }
  mount(`${figuras(6)}<div class="split">${ladoEsquerdo()}<div class="split-r"><div class="step stack" style="gap:12px">
    <h1 style="font-size:26px">Qual barbearia?</h1>
    ${barbs.map((b) => `<button class="pro tilt" data-id="${b.id}"><div class="ini">${e(b.nome.slice(0, 2).toUpperCase())}</div><div style="flex:1"><div style="font-weight:600">${e(b.nome)}</div><div class="small muted">${nomePapel(b.papel)}</div></div></button>`).join('')}
    <button class="btn btn-ghost" data-a="sair">Sair</button>
  </div></div></div>`);
  app().onclick = async (ev) => {
    const b = ev.target.closest('[data-id]'); if (b) escolher(b.dataset.id);
    if (ev.target.closest('[data-a="sair"]')) await sair();
  };
}

function escolher(id) {
  try { localStorage.setItem(BARB_KEY, id); } catch (_) {}
  location.hash = '#/painel';
}

export async function criar(planoInicial) {
  aplicarMarca(null);
  definirPais(EN ? 'US' : 'BR');
  document.title = 'HoraH · Criar minha barbearia';
  loading();
  const u = await usuario();
  if (!u) {
    mount(`${figuras(6)}<div class="split">${ladoEsquerdo()}<div class="split-r"><div>
      ${formLogin('Crie a conta da sua barbearia', `Entre com sua conta para começar o teste grátis de ${DIAS_TESTE} dias. Você será o Dono.`)}
      <p class="small muted" style="margin:6px 0 0">Já tem conta? <a href="#/entrar">Entrar na área do negócio</a></p>
    </div></div></div></div>`);
    bindLogin();
    return;
  }
  // cada e-mail pode ser Dono de uma única barbearia
  await sb.rpc('aceitar_convites');
  const { data: minhas } = await sb.rpc('minhas_barbearias');
  const propria = (minhas || []).find((b) => b.papel === 'dono');
  if (propria) {
    mount(`${figuras(6)}<div class="split">${ladoEsquerdo()}<div class="split-r"><div class="step stack" style="gap:16px">
      <h1 style="font-size:26px">Você já tem uma barbearia</h1>
      <p class="muted" style="margin:0;line-height:1.5">A conta <b style="color:var(--tx)">${e(u.email)}</b> já é Dono de <b style="color:var(--tx)">${e(propria.nome)}</b>. Cada e-mail pode ter só 1 barbearia.</p>
      <button class="btn btn-gold btn-lg" data-id="${propria.id}">Ir para o painel</button>
      <button class="btn btn-ghost" data-a="sair">Entrar com outra conta</button>
      <p class="small muted" style="margin:0">Precisa de outra unidade? Fale com a HoraH: agendahorah@gmail.com</p>
    </div></div></div>`);
    app().onclick = async (ev) => {
      const b = ev.target.closest('[data-id]'); if (b) escolher(b.dataset.id);
      if (ev.target.closest('[data-a="sair"]')) await sair();
    };
    return;
  }
  mount(`${figuras(6)}<div class="split">${ladoEsquerdo()}<div class="split-r"><div>
    <form id="fCriar" class="step stack" style="gap:16px">
      <h1 style="font-size:28px">Sua barbearia</h1>
      <p class="muted" style="margin:0">Teste grátis por ${DIAS_TESTE} dias. Dá para mudar tudo depois.</p>
      <div class="field"><label for="cn">Nome da barbearia ou salão</label><input class="inp" id="cn" required maxlength="80" placeholder="Ex.: Barbearia do Centro"></div>
      <div class="field"><label for="cs">Seu link</label>
        <div class="row" style="flex-wrap:nowrap;gap:0"><span class="small muted" style="padding:0 8px 0 0;white-space:nowrap">${e(location.host)}/</span><input class="inp" id="cs" required pattern="[a-z0-9]+(-[a-z0-9]+)*" minlength="3" maxlength="40" placeholder="barbearia-do-centro"></div>
        <span class="small muted">Só letras minúsculas, números e hífen.</span></div>
      <div class="grid2">
        <div class="field"><label for="cpais">País</label><select class="inp" id="cpais">${[['BR', 'Brasil (R$)'], ['US', 'Estados Unidos (US$)']].map(([v, l]) => `<option value="${v}" ${REG.pais === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label for="cfuso">Fuso horário</label><select class="inp" id="cfuso">${FUSOS[REG.pais].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="cw">WhatsApp da barbearia</label><input class="inp" id="cw" type="tel" placeholder="${telPlaceholder()}" inputmode="tel"></div>
      <div class="card stack" style="gap:4px;padding:14px 16px"><div style="font-weight:600">Plano Completo · <span data-preco="mes">${money(PRECOS[REG.pais].mes)}</span>/mês</div>
        <div class="small muted">Tudo liberado · até 10 profissionais · <span data-preco="tri">${money(PRECOS[REG.pais].tri)}</span> a cada 3 meses</div></div>
      <button class="btn btn-gold btn-lg" type="submit">Criar e abrir o painel</button>
      <p class="small muted" style="margin:0"><span>Ao criar a conta, você concorda com os</span> <a href="termos.html" target="_blank" rel="noopener">Termos de Uso</a> <span>e a</span> <a href="politica.html" target="_blank" rel="noopener">Política de Privacidade</a>.</p>
      <p class="small muted" style="margin:0">Entrando como ${e(u.email)} · <a href="#" data-a="sair">trocar conta</a></p>
    </form>
  </div></div></div>`);
  const nome = $('#cn'), slug = $('#cs'), wa = $('#cw');
  let slugMexido = false;
  nome.addEventListener('input', () => { if (!slugMexido) slug.value = slugify(nome.value); });
  slug.addEventListener('input', () => { slugMexido = true; slug.value = slugify(slug.value); });
  wa.addEventListener('input', () => (wa.value = mascaraTel(wa.value)));
  $('#cpais').onchange = (ev) => {
    definirPais(ev.target.value);
    $('#cfuso').innerHTML = FUSOS[REG.pais].map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
    wa.placeholder = telPlaceholder(); wa.value = mascaraTel(wa.value);
    app().querySelectorAll('[data-preco]').forEach((x) => (x.textContent = money(PRECOS[REG.pais][x.dataset.preco])));
  };
  app().onclick = async (ev) => { if (ev.target.closest('[data-a="sair"]')) { ev.preventDefault(); await sair(); } };
  app().onsubmit = async (ev) => {
    ev.preventDefault();
    const btn = ev.target.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      if (SLUGS_RESERVADOS.includes(slug.value)) { btn.disabled = false; toast('Esse link é reservado. Escolha outro.'); slug.focus(); return; }
      const planoSel = 'profissional';
      const { data: id, error } = await sb.rpc('criar_barbearia', { p_nome: nome.value.trim(), p_slug: slug.value, p_plano: planoSel });
      if (error) throw error;
      const extra = { pais: $('#cpais').value, fuso: $('#cfuso').value };
      if (soDigitos(wa.value).length >= 10) extra.whatsapp = wa.value;
      await sb.from('barbearias').update(extra).eq('id', id);
      evento('sign_up', { method: 'barbearia', pais: extra.pais });
      toast('Barbearia criada! Seu teste de ' + DIAS_TESTE + ' dias começou.');
      escolher(id);
    } catch (err) { btn.disabled = false; erro(err); }
  };
}
