import {
  sb, $, e, app, mount, loading, toast, erro, money, pad, hhmm, WD, MO, dataLonga, startOfDay, addDays, sameDay, toMin,
  iniciais, mascaraTel, soDigitos, waLink, IC, CATEGORIAS, botaoTema, figuras, celebrar, aplicarMarca, aplicarTema, temaSalvo, definirPais, telPlaceholder, entrarGoogle, entrarEmail, usuario, sair, nomeDoUsuario, fotoDoUsuario
} from './lib.js?v=202612141530';

const S = {}; // estado da tela do cliente
// minutos entre os horários oferecidos (configurável em Personalização > Agenda e regras)
const passo = () => [10, 15, 20, 30, 45, 60].includes(Number(S.barb?.regras?.passo_min)) ? Number(S.barb.regras.passo_min) : 30;
const regra = (k, pad) => Number(S.barb?.regras?.[k] ?? pad);
const precoTxt = (s) => (Number(s.preco) > 0 ? (s.preco_a_partir ? 'a partir de ' : '') + money(s.preco) : '');

export async function cliente(slug, preview = false) {
  loading();
  const { data: barb, error } = await sb.from('barbearias')
    .select('id,slug,nome,endereco,whatsapp,capa_url,logo_url,horarios,teste_ate,assinatura_ativa,pago_ate,cor,cena,tema_padrao,boas_vindas,instagram,maps_url,regras,pausa,pais,fuso')
    .eq('slug', slug).maybeSingle();
  if (error) throw error;
  if (!barb) { mount(`<div class="loading"><h2>Barbearia não encontrada</h2><p class="muted">Confira o link com a barbearia.</p></div>`); return; }
  document.title = barb.nome + ' · Agende seu horário';
  aplicarMarca(barb.cor);
  definirPais(barb.pais);
  if (!temaSalvo() && barb.tema_padrao && barb.tema_padrao !== 'auto') aplicarTema(barb.tema_padrao);
  if (preview) document.documentElement.style.overflowX = 'hidden';
  Object.assign(S, { preview, barb, svc: null, pro: null, day: 0, time: null, ocup: [], flipped: false, ultimo: null, emailEnviado: false });
  const [{ data: servicos, error: e1 }, { data: pros, error: e2 }, { data: fotos }] = await Promise.all([
    sb.from('servicos').select('id,nome,duracao_min,preco,preco_a_partir,imagem_url,icone,categoria').eq('barbearia_id', barb.id).eq('ativo', true).order('ordem').order('nome'),
    sb.rpc('profissionais', { p_barbearia: barb.id }),
    sb.from('fotos').select('id,url,legenda').eq('barbearia_id', barb.id).order('ordem').order('criado_em').limit(30)
  ]);
  if (e1) throw e1; if (e2) throw e2;
  S.servicos = servicos || []; S.pros = pros || []; S.fotos = fotos || [];
  S.ativo = new Date(barb.teste_ate) > new Date() || (barb.assinatura_ativa && (!barb.pago_ate || new Date(barb.pago_ate) > new Date()));
  await carregarUsuario();
  S.step = S.user ? (S.cli ? 'home' : 'perfil') : 'welcome';
  render();
  bind();
}

async function carregarUsuario() {
  S.user = S.preview ? null : await usuario();   // na visualização da equipe, tudo aparece como para um visitante
  S.cli = null;
  if (S.user) {
    const { data } = await sb.from('clientes').select('*').eq('barbearia_id', S.barb.id).eq('user_id', S.user.id).maybeSingle();
    S.cli = data;
  }
  await contarFuturos();
}

async function contarFuturos() {
  S.futuros = 0;
  if (!S.cli) return;
  const { count } = await sb.from('agendamentos').select('id', { count: 'exact', head: true })
    .eq('cliente_id', S.cli.id).eq('status', 'marcado').gt('inicio', new Date().toISOString());
  S.futuros = count || 0;
}
const noLimite = () => { const m = regra('max_futuros', 2); return m > 0 && S.cli && S.futuros >= m; };

// ---------- telas ----------
function topo() {
  const u = S.user;
  const dir = u
    ? `<button class="avatar" data-a="meus" aria-label="Meus horários">${fotoDoUsuario(u) ? `<img src="${e(fotoDoUsuario(u))}" alt="">` : e(iniciais(S.cli?.nome || nomeDoUsuario(u)))}</button>`
    : (S.step === 'welcome' ? '' : `<button class="btn btn-sm" data-a="welcome">Entrar</button>`);
  return `<header class="top">${S.barb.logo_url ? `<a href="#/b/${e(S.barb.slug)}" data-a="home" class="row" style="gap:10px;flex-wrap:nowrap;min-width:0"><img src="${e(S.barb.logo_url)}" alt="${e(S.barb.nome)}" style="width:38px;height:38px;border-radius:12px;object-fit:cover"><span style="font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:170px">${e(S.barb.nome)}</span></a>` : `<a class="wordmark" href="#/b/${e(S.barb.slug)}" data-a="home">Hora<span>H</span></a>`}<div class="row" style="gap:8px">${botaoTema()}${dir}</div></header>`;
}

function poleDryer() {
  return `
  <div class="stage" id="stage"><div class="stage-in" id="stageIn"><div class="sway">
    <div class="spark" style="left:30px;top:200px;width:6px;height:6px;background:#C9A45C;transform:translateZ(70px)"></div>
    <div class="spark" style="left:120px;top:220px;width:4px;height:4px;background:#F4EFE6;animation-delay:-1.2s;transform:translateZ(110px)"></div>
    <div class="spark" style="left:200px;top:190px;width:5px;height:5px;background:#C9A45C;animation-delay:-2.1s;transform:translateZ(40px)"></div>
    <div class="spark" style="left:90px;top:160px;width:3px;height:3px;background:#E2C27E;animation-delay:-3s;transform:translateZ(130px)"></div>
    <div class="ring" style="left:30px;bottom:10px;width:200px;height:200px;border:1px solid color-mix(in srgb, var(--gold) 60%, transparent);box-shadow:0 0 40px color-mix(in srgb, var(--gold) 25%, transparent)"></div>
    <div class="ring" style="left:65px;bottom:45px;width:130px;height:130px;border:1px solid var(--line2);animation-delay:-2.5s"></div>
    <div style="position:absolute;left:118px;top:70px;width:140px;height:140px;transform:translateZ(90px) rotateZ(-10deg)">
      <div class="floaty" style="position:relative;width:140px;height:140px;animation-delay:-2.5s"><div class="blow">
        <div style="position:absolute;left:44px;top:38px;width:26px;height:82px;border-radius:10px 10px 12px 12px;background:linear-gradient(90deg,#9E978A,#F4EFE6 40%,#CFC8BA 70%,#8A8377);transform:rotate(-12deg);transform-origin:50% 0"></div>
        <div style="position:absolute;left:46px;top:92px;width:26px;height:8px;background:#C9A45C;transform:rotate(-12deg);transform-origin:50% -54px"></div>
        <div style="position:absolute;left:16px;top:8px;width:98px;height:50px;border-radius:25px 8px 8px 25px;background:linear-gradient(180deg,#FFFFFF,#E7E0D3 45%,#A59E91);box-shadow:0 14px 30px rgba(0,0,0,.5)"></div>
        <div style="position:absolute;left:110px;top:16px;width:20px;height:34px;border-radius:3px 7px 7px 3px;background:linear-gradient(180deg,#2A2A2E,#0B0B0C);border:1px solid #C9A45C"></div>
        <div style="position:absolute;left:4px;top:2px;width:62px;height:62px;border-radius:50%;background:radial-gradient(circle at 38% 35%,#E2C27E,#C9A45C 45%,#7A5F2C);box-shadow:inset 0 0 0 9px rgba(11,11,12,.15)"></div>
        <div style="position:absolute;left:18px;top:16px;width:34px;height:34px;border-radius:50%;border:2px solid rgba(11,11,12,.45)"></div>
        <div style="position:absolute;left:28px;top:26px;width:14px;height:14px;border-radius:50%;border:2px solid rgba(11,11,12,.45)"></div>
        <div class="air" style="left:136px;top:22px;width:26px;background:#F4EFE6"></div>
        <div class="air" style="left:136px;top:32px;width:34px;background:#C9A45C;animation-delay:-.4s"></div>
        <div class="air" style="left:136px;top:42px;width:22px;background:#F4EFE6;animation-delay:-.8s"></div>
      </div></div>
    </div>
    <div class="pole-wrap floaty" style="left:44px;top:10px;transform:translateZ(50px)">
      <div class="pole-cap" style="width:50px;height:16px;border-radius:8px 8px 4px 4px"></div>
      <div class="pole" style="width:38px;height:190px;border-radius:6px"><div class="st"></div><div class="sh"></div></div>
      <div class="pole-cap" style="width:50px;height:16px;border-radius:4px 4px 8px 8px"></div>
    </div>
  </div></div></div>`;
}

function cenaWelcome() {
  const c = S.barb.cena || 'barbearia';
  return c === 'barbearia' ? poleDryer() : cenaObjetos(c);
}

function telaWelcome() {
  return `<div class="step pad" style="flex:1;display:flex;flex-direction:column;padding-bottom:28px">
    ${cenaWelcome()}
    <div class="eyebrow">${e(S.barb.nome)}</div>
    <h1 class="hero-title">Seu horário em três toques.</h1>
    <p class="lead">Entre com o Google e seu cadastro fica pronto para todos os próximos agendamentos.</p>
    ${S.ativo ? '' : '<p class="err">A agenda online desta barbearia está pausada no momento.</p>'}
    <div class="stack">
      <button class="btn btn-light btn-lg" data-a="google">${IC.google} Continuar com Google</button>
      <button class="btn" data-a="email">Entrar com e-mail</button>
      <button class="btn btn-ghost" data-a="ver" style="text-decoration:underline">Só quero ver os serviços</button>
    </div>
    ${S.preview ? '' : '<div class="foot-link"><a href="#/entrar">Acesso à área do negócio</a></div>'}
  </div>`;
}

function telaEmail() {
  if (S.emailEnviado) return `<div class="step pad stack" style="gap:16px;padding-top:24px">
    <div class="avatar" style="width:56px;height:56px;border-radius:18px">${IC.mail}</div>
    <h2 style="font-size:22px">Confira seu e-mail</h2>
    <p class="muted" style="margin:0;line-height:1.5">Enviamos um link de acesso para <b style="color:var(--tx)">${e(S.emailEnviado)}</b>. Abra o link <b style="color:var(--tx)">neste mesmo aparelho e navegador</b> para entrar.</p>
    <button class="btn" data-a="welcome">Voltar</button></div>`;
  return `<form class="step pad stack" style="gap:16px;padding-top:12px" id="fEmail">
    <button type="button" class="back" data-a="welcome">← Voltar</button>
    <h2 style="font-size:22px">Entrar com e-mail</h2>
    <p class="muted" style="margin:0">Você recebe um link de acesso. Sem senha.</p>
    <div class="field"><label for="em">Seu e-mail</label><input class="inp" id="em" type="email" required autocomplete="email" placeholder="voce@email.com"></div>
    <button class="btn btn-gold btn-lg" type="submit">Enviar link</button>
  </form>`;
}

function telaPerfil() {
  const u = S.user;
  return `<form class="step pad stack" style="gap:16px;padding-top:12px;padding-bottom:32px" id="fPerfil">
    <div class="row" style="padding:12px 14px;border-radius:18px;background:var(--card);border:1px solid color-mix(in srgb, var(--gold) 35%, transparent);flex-wrap:nowrap">
      <div class="avatar" style="width:40px;height:40px;font-size:12px">${fotoDoUsuario(u) ? `<img src="${e(fotoDoUsuario(u))}" alt="">` : e(iniciais(nomeDoUsuario(u)))}</div>
      <div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">Conectado</div><div class="small muted" style="overflow:hidden;text-overflow:ellipsis">${e(u.email)}</div></div>${IC.ok}
    </div>
    <h2 style="font-size:22px;font-weight:500;margin-top:6px">Falta pouco${nomeDoUsuario(u) ? ', ' + e(nomeDoUsuario(u).split(' ')[0]) : ''}.</h2>
    <p class="muted" style="margin:0">Só mais alguns dados, uma vez só.</p>
    <div class="field"><label for="pn">Nome</label><input class="inp" id="pn" required value="${e(nomeDoUsuario(u))}" autocomplete="name"></div>
    <div class="field"><label for="pt">Celular (WhatsApp)</label><input class="inp" id="pt" type="tel" required placeholder="${telPlaceholder()}" autocomplete="tel" inputmode="tel"></div>
    <div class="field"><label for="pd">Data de nascimento</label><input class="inp" id="pd" type="date"><span class="small muted">No seu aniversário a barbearia pode te mandar um presente.</span></div>
    <button class="btn btn-gold btn-lg" type="submit" style="margin-top:6px">Concluir e agendar</button>
    <button class="btn btn-ghost" type="button" data-a="sair">Usar outra conta</button>
  </form>`;
}

function telaHome() {
  const b = S.barb;
  return `<div class="step" style="display:flex;flex-direction:column">
    ${S.cli ? `<div class="pad muted" style="padding-bottom:12px;font-size:15px">Olá, <span style="color:var(--tx);font-weight:600">${e(S.cli.nome.split(' ')[0])}</span>. Bom te ver por aqui.</div>` : ''}
    <div style="padding:0 16px;perspective:900px" id="coverBox">
      <div class="cover" id="cover">
        ${b.capa_url ? `<img src="${e(b.capa_url)}" alt="">` : '<div class="stripes"></div>'}
        <div class="info">
          <div class="eyebrow">Agende seu horário</div>
          <div class="bname">${e(b.nome)}</div>
          <div class="small" style="color:var(--tx2)">${e(horarioHoje())}${b.endereco ? ' · ' + e(b.endereco) : ''}</div>
        </div>
      </div>
    </div>
    ${b.boas_vindas ? `<p class="pad" style="margin:14px 0 0;color:var(--tx2);line-height:1.5;font-size:15px">${e(b.boas_vindas)}</p>` : ''}
    ${contatos()}
    ${S.fotos?.length ? `<div class="sec-h" style="margin-top:18px"><h2>Nossos trabalhos</h2><span class="small muted">${S.fotos.length} foto${S.fotos.length > 1 ? 's' : ''}</span></div>
      <div class="gal">${S.fotos.map((f, i) => `<button data-a="foto" data-i="${i}" aria-label="${e(f.legenda || 'Ver foto ' + (i + 1))}"><img src="${e(f.url)}" alt="${e(f.legenda || '')}" loading="lazy"></button>`).join('')}</div>` : ''}
    <div id="fidBox"></div>
    <div id="quick"></div>
    ${S.ativo ? '' : '<p class="err pad" style="margin-top:14px">A agenda online desta barbearia está pausada no momento.</p>'}
    <div class="sec-h"><h2>Escolha o serviço</h2><span class="small muted">1 de 3</span></div>
    ${S.servicos.length ? `<div class="svc-grid stagger">${gruposCliente().map(([cat, lista], gi, arr) => (arr.length > 1 ? `<div class="eyebrow" style="grid-column:1/-1;padding:${gi ? '14px' : '0'} 4px 0">${e(cat)}</div>` : '') + lista.map((s) => `
      <button class="svc tilt ${S.svc === s.id ? 'on' : ''}" data-a="svc" data-id="${s.id}" aria-pressed="${S.svc === s.id}">
        <div class="img">${s.imagem_url ? `<img src="${e(s.imagem_url)}" alt="" loading="lazy"><div class="ic ic-mini">${IC[s.icone] || IC.tesoura}</div>` : `<div class="ic">${IC[s.icone] || IC.tesoura}</div>`}
          ${S.svc === s.id ? `<div class="check">${IC.check}</div>` : ''}</div>
        <div class="txt"><div class="nm">${e(s.nome)}</div><div class="mt">${s.duracao_min} min${precoTxt(s) ? ' · ' + precoTxt(s) : ''}</div></div>
      </button>`).join('')).join('')}</div>` : '<p class="pad muted">Esta barbearia ainda não cadastrou serviços.</p>'}
    <div class="cta-bar"><button class="btn btn-gold btn-lg btn-block" data-a="toPro" ${S.svc ? '' : 'disabled'}>${S.svc ? 'Continuar · ' + e(svcAtual().nome) : 'Escolha um serviço'}</button></div>
  </div>`;
}

function gruposCliente() {
  const ordem = (c) => { const i = CATEGORIAS.indexOf(c); return i < 0 ? CATEGORIAS.length - 1.5 : i; };
  const mapa = new Map();
  S.servicos.forEach((s) => { const c = s.categoria || 'Outros'; if (!mapa.has(c)) mapa.set(c, []); mapa.get(c).push(s); });
  return [...mapa.entries()].sort((a, b) => ordem(a[0]) - ordem(b[0]));
}

function telaPro() {
  const s = svcAtual();
  const fav = S.cli?.profissional_favorito;
  const aptos = prosDoServico(s).sort((a, b) => (b.id === fav) - (a.id === fav));
  const lista = [{ id: 'any', nome: 'Sem preferência', especialidade: 'O primeiro livre' }, ...aptos];
  return `<div class="step pad stack stagger" style="gap:12px;padding-bottom:130px">
    <button class="back" data-a="home">← Voltar</button>
    <div class="row" style="justify-content:space-between;align-items:baseline"><h2 style="font-size:17px;font-weight:500">Com quem?</h2><span class="small muted">2 de 3</span></div>
    <div class="small muted">${e(s.nome)} · ${s.duracao_min} min${precoTxt(s) ? ' · ' + precoTxt(s) : ''}</div>
    ${lista.map((p) => `<button class="pro tilt ${S.pro === p.id ? 'on' : ''}" data-a="pro" data-id="${p.id}" aria-pressed="${S.pro === p.id}">
      <div class="ini ic">${p.foto_url ? `<img src="${e(p.foto_url)}" alt="">` : (p.id === 'any' ? '?' : e(iniciais(p.nome)))}</div>
      <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:600">${e(p.nome)}${p.id === fav ? ' <span class="pill" style="margin-left:4px">Seu favorito</span>' : ''}</div>${p.especialidade ? `<div class="small muted" style="margin-top:3px">${e(p.especialidade)}</div>` : ''}${p.bio ? `<div class="small" style="margin-top:6px;color:var(--tx2);line-height:1.45">${e(p.bio)}</div>` : ''}</div>
      ${p.id !== 'any' && S.cli ? `<span class="fav ${p.id === fav ? 'on' : ''}" role="button" tabindex="0" data-a="fav" data-id="${p.id}" aria-label="${p.id === fav ? 'Remover dos favoritos' : 'Marcar ' + e(p.nome) + ' como favorito'}" aria-pressed="${p.id === fav}">${p.id === fav ? '★' : '☆'}</span>` : ''}
    </button>`).join('')}
  </div>
  <div class="cta-bar"><button class="btn btn-gold btn-lg btn-block" data-a="toHora" ${S.pro ? '' : 'disabled'}>${S.pro ? 'Continuar' : 'Escolha o profissional'}</button></div>`;
}

function telaHora() {
  const base = startOfDay(new Date());
  const dias = [...Array(Math.max(1, Math.min(regra('dias_max', 30) + 1, 31)))].map((_, i) => addDays(base, i));
  const slots = horariosLivres();
  return `<div class="step pad stack" style="gap:14px;padding-bottom:40px">
    <button class="back" data-a="toPro">← Voltar</button>
    <div class="row" style="justify-content:space-between;align-items:baseline"><h2 style="font-size:17px;font-weight:500">Quando?</h2><span class="small muted">3 de 3</span></div>
    <div class="days stagger">${dias.map((d, i) => {
      const fechado = !diaAberto(d);
      return `<button class="day tilt ${S.day === i ? 'on' : ''} ${fechado ? 'off' : ''}" data-a="day" data-i="${i}" aria-pressed="${S.day === i}" ${fechado ? 'aria-label="Fechado"' : ''}>
        <small>${i === 0 ? 'Hoje' : WD[d.getDay()]}</small><b>${d.getDate()}</b></button>`;
    }).join('')}</div>
    <div id="slots">${S.carregandoSlots ? '<div class="loading" style="min-height:120px"><div class="spin"></div></div>'
      : slots === null ? '<p class="muted">Fechado neste dia.</p>'
      : slots.length ? `<div class="times stagger">${slots.map((t) => `<button class="time ${S.time === t.label ? 'on' : ''}" data-a="time" data-t="${t.label}" aria-pressed="${S.time === t.label}">${t.label}</button>`).join('')}</div>`
      : '<p class="muted">Sem horários livres neste dia. Tente outro.</p>'}</div>
    <div class="card stack" style="margin-top:6px;border-color:color-mix(in srgb, var(--gold) 35%, transparent)">
      <div class="small" style="color:var(--tx2)">${e(resumo())}</div>
      ${S.user && S.cli && noLimite()
        ? `<div class="small" style="color:var(--tx2);line-height:1.5">Você já tem ${S.futuros} horário${S.futuros > 1 ? 's' : ''} marcado${S.futuros > 1 ? 's' : ''} aqui, que é o máximo ao mesmo tempo. Para marcar outro, cancele um ou aguarde o atendimento.</div>
           <button class="btn" data-a="meus">Ver meus horários</button>`
        : S.user && S.cli
        ? `<button class="btn btn-gold btn-lg" data-a="confirmar" ${S.time && S.ativo ? '' : 'disabled'}>Confirmar agendamento</button>`
        : S.user ? `<button class="btn btn-gold btn-lg" data-a="perfil">Completar cadastro</button>`
        : `<div class="small muted">Para confirmar, entre com sua conta. É uma vez só.</div>
           <button class="btn btn-light btn-lg" data-a="google" ${S.time ? '' : 'disabled'}>${IC.google} Continuar com Google</button>
           <button class="btn" data-a="email" ${S.time ? '' : 'disabled'}>Entrar com e-mail</button>`}
    </div>
  </div>`;
}

function telaOk() {
  const a = S.ultimo; const d = new Date(a.inicio);
  return `<div class="step pad stack" style="align-items:center;gap:18px;padding-top:24px;padding-bottom:40px">
    <div class="eyebrow">Horário confirmado</div>
    <div class="ticket-wrap" id="tkBox"><div class="tk-tilt" id="tkTilt"><div class="flip ${S.flipped ? 'on' : ''}">
      <div class="face front"><div class="holo" aria-hidden="true"></div>
        <div class="row" style="justify-content:space-between"><div class="wordmark" style="font-size:16px;color:#0B0B0C">Hora<span style="color:#8C6B2A">H</span></div><div class="small" style="color:#5E584E">${e(S.barb.nome)}</div></div>
        <div class="tk-time">${hhmm(d)}</div>
        <div style="font-size:15px;color:#3D3830;margin-top:4px">${e(dataLonga(d))}</div>
        <div style="margin:24px 0;border-top:2px dashed rgba(11,11,12,.2)"></div>
        <div class="stack">
          <div class="tk-row"><span>Serviço</span><span>${e(a.servico)}</span></div>
          <div class="tk-row"><span>Profissional</span><span>${e(a.pro)}</span></div>
          ${Number(a.preco) > 0 ? `<div class="tk-row"><span>Valor</span><span>${money(a.preco)}</span></div>` : ''}
        </div>
        <button class="btn" data-a="flip" style="margin-top:auto;color:#0B0B0C;border-color:rgba(11,11,12,.25)">Virar o ticket</button>
      </div>
      <div class="face back">
        <h2 style="font-size:20px;font-weight:500">Te esperamos</h2>
        <div class="small" style="color:var(--tx2);line-height:1.5">${regra('cancelar_ate_horas', 0) ? `Se precisar, dá pra cancelar em "Meus horários" até ${regra('cancelar_ate_horas', 0)}h antes.` : 'Se precisar, dá pra cancelar em "Meus horários".'} Se algo mudar, a barbearia fala com você pelo WhatsApp.</div>
        <a class="btn btn-gold" style="margin-top:auto" target="_blank" rel="noopener" href="${e(linkAgenda(a))}">Adicionar à agenda</a>
        ${S.barb.whatsapp ? `<a class="btn" target="_blank" rel="noopener" href="${e(waLink(S.barb.whatsapp, `Olá! Agendei ${a.servico} para ${dataLonga(d)} às ${hhmm(d)}.`))}">${IC.wa} Falar com a barbearia</a>` : ''}
        <button class="btn btn-ghost" data-a="flip">Virar de volta</button>
      </div>
    </div></div></div>
    <div class="row" style="justify-content:center"><button class="btn" data-a="meus">Meus horários</button><button class="btn btn-ghost" data-a="novo">Fazer outro agendamento</button></div>
  </div>`;
}

function telaMeus() {
  return `<div class="step pad stack" style="gap:12px;padding-bottom:40px">
    <button class="back" data-a="home">← Voltar</button>
    <h2 style="font-size:20px;font-weight:500">Meus horários</h2>
    <div id="meusLista"><div class="loading" style="min-height:120px"><div class="spin"></div></div></div>
    <button class="btn btn-ghost" data-a="sair" style="margin-top:12px">Sair da conta</button>
  </div>`;
}

function render() {
  const telas = { welcome: telaWelcome, email: telaEmail, perfil: telaPerfil, home: telaHome, pro: telaPro, hora: telaHora, ok: telaOk, meus: telaMeus };
  const faixa = S.preview ? `<div class="preview-bar">${IC.lock}<span>Visualização como cliente · nada é salvo</span></div>` : '';
  const rg = S.barb.regras || {};
  const fundo = rg.fundo_url && (rg.fundo_onde !== 'entrada' || ['welcome', 'email'].includes(S.step));
  document.body.classList.toggle('com-fundo', !!fundo);
  const camada = fundo ? `<div class="cli-fundo" style="--esc:${Math.min(0.9, Math.max(0.35, Number(rg.fundo_esc ?? 65) / 100))}"><img src="${e(rg.fundo_url)}" alt=""></div>` : '';
  mount(`${camada}${S.step === 'welcome' || fundo ? '' : figuras(8)}${faixa}<div class="phone">${topo()}${telas[S.step]()}</div>`);
  if (S.step === 'welcome') tiltStage('stage', 'stageIn');
  if (S.step === 'home') { tiltStage('coverBox', 'cover'); proximoLivre(); cartaoFid(); }
  if (S.step === 'meus') carregarMeus();
  if (S.step === 'ok') ticket3d();
  const f = $('#pt'); if (f) f.addEventListener('input', () => (f.value = mascaraTel(f.value)));
}

// ticket de confirmação: gira com o dedo/mouse ou com a inclinação do celular, com brilho holográfico
let tkOri = null;
function ticket3d() {
  const box = document.getElementById('tkBox'), el = document.getElementById('tkTilt');
  if (!box || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const girar = (x, y) => { el.style.transform = `rotateY(${(x * 22).toFixed(2)}deg) rotateX(${(-y * 16).toFixed(2)}deg)`; el.style.setProperty('--hx', (x * 60).toFixed(1) + '%'); el.style.setProperty('--hy', (y * 60).toFixed(1) + '%'); el.style.setProperty('--ang', ((x + y) * 140).toFixed(0) + 'deg'); };
  box.addEventListener('pointermove', (ev) => { const r = box.getBoundingClientRect(); girar((ev.clientX - r.left) / r.width - 0.5, (ev.clientY - r.top) / r.height - 0.5); });
  box.addEventListener('pointerleave', () => girar(0, 0));
  if (tkOri) removeEventListener('deviceorientation', tkOri);
  tkOri = (ev) => { if (ev.gamma == null || !document.getElementById('tkTilt')) return; girar(Math.max(-0.5, Math.min(0.5, ev.gamma / 45)), Math.max(-0.5, Math.min(0.5, (ev.beta - 45) / 50))); };
  if (window.DeviceOrientationEvent && matchMedia('(pointer:coarse)').matches) addEventListener('deviceorientation', tkOri);
}

function tiltStage(boxId, elId) {
  const box = document.getElementById(boxId), el = document.getElementById(elId);
  if (!box || !el) return;
  box.addEventListener('mousemove', (ev) => {
    const r = box.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateX(${(-y * 12).toFixed(2)}deg) rotateY(${(x * 16).toFixed(2)}deg)`;
  });
  box.addEventListener('mouseleave', () => (el.style.transform = ''));
}

// ---------- ações ----------
function bind() {
  const root = app();
  root.onclick = async (ev) => {
    const b = ev.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'home' && b.tagName === 'A') ev.preventDefault();
    if (S.preview && ['google', 'email', 'confirmar', 'fav', 'cancelar', 'sair', 'perfil'].includes(a)) {
      ev.preventDefault();
      return toast({ google: 'Aqui o cliente entra com a conta Google dele.', email: 'Aqui o cliente recebe um link de acesso no e-mail.', confirmar: 'Aqui o cliente confirma o horário.' }[a] || 'Na visualização, nada é salvo.');
    }
    try {
      if (a === 'welcome') { S.emailEnviado = false; go('welcome'); }
      else if (a === 'google') await entrarGoogle();
      else if (a === 'email') { S.emailEnviado = false; go('email'); }
      else if (a === 'ver' || a === 'home' || a === 'novo') { if (a === 'novo') Object.assign(S, { svc: null, pro: null, time: null }); go(S.user && !S.cli ? 'perfil' : 'home'); }
      else if (a === 'svc') { S.svc = b.dataset.id; S.time = null; render(); }
      else if (a === 'toPro') {
        const aptos = prosDoServico(svcAtual());
        if (aptos.length === 0) return toast('Nenhum profissional faz este serviço pela agenda online no momento.', true);
        if (!S.pro && S.cli?.profissional_favorito && aptos.some((p) => p.id === S.cli.profissional_favorito)) S.pro = S.cli.profissional_favorito;
        if (S.pro && S.pro !== 'any' && !aptos.some((p) => p.id === S.pro)) S.pro = null;
        go('pro');
      }
      else if (a === 'fav') { ev.stopPropagation(); await favoritar(b.dataset.id); }
      else if (a === 'pro') { S.pro = b.dataset.id; S.time = null; render(); }
      else if (a === 'foto') verFoto(Number(b.dataset.i));
      else if (a === 'toHora') { go('hora'); await carregarDia(); }
      else if (a === 'day') { S.day = Number(b.dataset.i); S.time = null; await carregarDia(); }
      else if (a === 'time') { S.time = b.dataset.t; render(); }
      else if (a === 'confirmar') await confirmar(b);
      else if (a === 'flip') { S.flipped = !S.flipped; $('.flip').classList.toggle('on', S.flipped); }
      else if (a === 'meus') go('meus');
      else if (a === 'perfil') go('perfil');
      else if (a === 'cancelar') await cancelar(b.dataset.id);
      else if (a === 'sair') { await sair(); }
      else if (a === 'quick') { Object.assign(S, S.quick); go('hora'); await carregarDia(); }
    } catch (err) { erro(err); }
  };
  root.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try {
      if (f.id === 'fEmail') {
        const em = $('#em').value.trim(); f.querySelector('button[type=submit]').disabled = true;
        if (await entrarEmail(em)) { S.emailEnviado = em; render(); } else f.querySelector('button[type=submit]').disabled = false;
      }
      if (f.id === 'fPerfil') await salvarPerfil(f);
    } catch (err) { erro(err); }
  };
}
const ORDEM_PASSOS = ['welcome', 'email', 'perfil', 'home', 'pro', 'hora', 'ok', 'meus'];
function go(step) { const a = ORDEM_PASSOS.indexOf(S.step), b = ORDEM_PASSOS.indexOf(step); document.documentElement.dataset.dir = b < a ? 'volta' : 'vai'; S.step = step; render(); }
const svcAtual = () => S.servicos.find((s) => s.id === S.svc);

async function salvarPerfil(f) {
  const tel = soDigitos($('#pt').value);
  if (tel.length < 10) return toast('Informe o celular com DDD.', true);
  f.querySelector('button[type=submit]').disabled = true;
  const { data, error } = await sb.from('clientes').insert({
    barbearia_id: S.barb.id, user_id: S.user.id, nome: $('#pn').value.trim(), email: S.user.email,
    telefone: mascaraTel(tel), nascimento: $('#pd').value || null
  }).select().single();
  if (error) { f.querySelector('button[type=submit]').disabled = false; throw error; }
  S.cli = data;
  toast('Cadastro pronto!');
  go(S.time ? 'hora' : S.pro ? 'pro' : 'home');
  if (S.step === 'hora') carregarDia();
}

// ---------- horários ----------
function horarioHoje() {
  const h = S.barb.horarios?.[String(new Date().getDay())];
  if (h && S.barb.pausa) return `Aberto hoje · ${h[0]} às ${h[1]} (pausa ${S.barb.pausa.inicio}–${S.barb.pausa.fim})`;
  return h ? `Aberto hoje · ${h[0]} às ${h[1]}` : 'Fechado hoje';
}
function diaSel() { return addDays(startOfDay(new Date()), S.day); }

async function carregarDia() {
  S.carregandoSlots = true; render();
  const de = diaSel(), ate = addDays(de, 1);
  const { data, error } = await sb.rpc('horarios_ocupados', { p_barbearia: S.barb.id, p_de: de.toISOString(), p_ate: ate.toISOString() });
  S.carregandoSlots = false;
  if (error) { erro(error); S.ocup = []; } else S.ocup = (data || []).map((o) => ({ pro: o.profissional_id, ini: new Date(o.inicio), fim: new Date(o.fim) }));
  render();
}

function prosDoServico(svc) { return S.pros.filter((p) => !svc || !p.servicos || p.servicos.includes(svc.id)); }
function horarioDoPro(p, dia) { return (p?.horarios || S.barb.horarios)?.[String(dia.getDay())] || null; }
function diaAberto(dia) {
  const svc = svcAtual(), lista = S.pro && S.pro !== 'any' ? S.pros.filter((p) => p.id === S.pro) : prosDoServico(svc);
  return lista.length ? lista.some((p) => horarioDoPro(p, dia)) : !!S.barb.horarios?.[String(dia.getDay())];
}
// ocupado = agendamento/bloqueio do profissional ou bloqueio da equipe toda (pro nulo); respeita o intervalo
function livre(proId, ini, fim) {
  const iv = regra('intervalo_min', 0) * 60000;
  return !S.ocup.some((o) => (o.pro === proId || o.pro === null) && o.ini.getTime() < fim.getTime() + iv && o.fim.getTime() + iv > ini.getTime());
}

function horariosLivres(dia = diaSel(), svc = svcAtual(), proSel = S.pro) {
  if (!svc) return null;
  const pros = (proSel === 'any' ? prosDoServico(svc) : S.pros.filter((p) => p.id === proSel));
  const hs = pros.map((p) => [p, horarioDoPro(p, dia)]).filter((x) => x[1]);
  if (!hs.length) return null;
  const dur = svc.duracao_min, agora = Date.now() + Math.max(regra('antecedencia_min', 0), 5) * 60000;
  const limite = Date.now() + regra('dias_max', 365) * 86400000;
  const pz = S.barb.pausa ? [toMin(S.barb.pausa.inicio), toMin(S.barb.pausa.fim)] : null;
  const abre = Math.min(...hs.map((x) => toMin(x[1][0]))), fecha = Math.max(...hs.map((x) => toMin(x[1][1])));
  const out = [];
  const pa = passo();
  for (let m = abre; m + dur <= fecha; m += pa) {
    if (pz && m < pz[1] && m + dur > pz[0]) continue;
    const ini = new Date(dia); ini.setHours(0, m, 0, 0);
    if (ini.getTime() < agora || ini.getTime() > limite) continue;
    const fim = new Date(ini.getTime() + dur * 60000);
    const quem = hs.find(([p, h]) => m >= toMin(h[0]) && m + dur <= toMin(h[1]) && livre(p.id, ini, fim));
    if (quem) out.push({ label: hhmm(ini), ini, pro: quem[0].id });
  }
  return out;
}

function resumo() {
  const s = svcAtual(); const p = S.pros.find((x) => x.id === S.pro);
  let t = s ? s.nome : '';
  if (p) t += ' com ' + p.nome; else if (S.pro === 'any') t += ' com o primeiro livre';
  t += S.time ? ' · ' + dataLonga(diaSel()) + ' às ' + S.time : ' · escolha um horário';
  return t;
}

async function confirmar(btn) {
  const slot = (horariosLivres() || []).find((t) => t.label === S.time);
  if (!slot) return toast('Esse horário não está mais livre. Escolha outro.', true);
  btn.disabled = true; btn.textContent = 'Confirmando…';
  const { error } = await sb.rpc('agendar', { p_barbearia: S.barb.id, p_servico: S.svc, p_profissional: slot.pro, p_inicio: slot.ini.toISOString() });
  if (error) { btn.disabled = false; btn.textContent = 'Confirmar agendamento'; await carregarDia(); throw error; }
  const s = svcAtual();
  S.ultimo = { inicio: slot.ini.toISOString(), servico: s.nome, preco: s.preco, dur: s.duracao_min, pro: S.pros.find((p) => p.id === slot.pro)?.nome || '' };
  S.flipped = false; Object.assign(S, { svc: null, pro: null, time: null }); S.futuros++;
  go('ok');
  setTimeout(celebrar, 350);
}

function linkAgenda(a) {
  const ini = new Date(a.inicio), fim = new Date(ini.getTime() + a.dur * 60000);
  const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `${a.servico} · ${S.barb.nome}`, dates: `${f(ini)}/${f(fim)}`, details: `Com ${a.pro}. Agendado pela HoraH.`, location: S.barb.endereco || S.barb.nome });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}

async function proximoLivre() {
  const box = document.getElementById('quick');
  if (!box || !S.ativo || !S.servicos.length || !S.pros.length) return;
  const svc = S.servicos.find((x) => prosDoServico(x).length); if (!svc) return;
  const de = startOfDay(new Date()), ate = addDays(de, 2);
  const { data } = await sb.rpc('horarios_ocupados', { p_barbearia: S.barb.id, p_de: de.toISOString(), p_ate: ate.toISOString() });
  const ocupAntigo = S.ocup;
  S.ocup = (data || []).map((o) => ({ pro: o.profissional_id, ini: new Date(o.inicio), fim: new Date(o.fim) }));
  let achou = null;
  for (let i = 0; i < 2 && !achou; i++) {
    const l = horariosLivres(addDays(de, i), svc, 'any');
    if (l && l.length) achou = { i, t: l[0] };
  }
  S.ocup = ocupAntigo;
  if (!achou || S.step !== 'home') return;
  const pro = S.pros.find((p) => p.id === achou.t.pro);
  S.quick = { svc: svc.id, pro: achou.t.pro, day: achou.i, time: achou.t.label };
  box.innerHTML = `<button class="btn" data-a="quick" style="margin:14px 16px 0;width:calc(100% - 32px);height:auto;min-height:56px;padding:10px 16px;border-radius:18px;border:1px dashed color-mix(in srgb, var(--gold) 60%, transparent);background:color-mix(in srgb, var(--gold) 8%, transparent);justify-content:flex-start;white-space:normal;text-align:left">
    ${IC.raio}<span style="flex:1;font-size:14px">Próximo livre: <b>${achou.i === 0 ? 'hoje' : 'amanhã'} ${achou.t.label}</b> · ${e(svc.nome)} com ${e(pro?.nome || '')}</span><span class="gold" style="font-weight:600;font-size:13px">Pegar</span></button>`;
}

// cartão fidelidade do cliente (plano Profissional da barbearia)
async function cartaoFid() {
  const box = document.getElementById('fidBox'); if (!box || !S.cli || S.preview) return;
  try {
    const { data } = await sb.rpc('fidelidade_minha', { p_barb: S.barb.id });
    if (!data || !document.getElementById('fidBox')) return;
    const meta = Number(data.meta) || 10, n = Math.min(Number(data.cortes) || 0, meta), falta = meta - n;
    const chave = 'horah_fid_' + S.barb.id; let antes = n; try { antes = Number(localStorage.getItem(chave) ?? n); localStorage.setItem(chave, String(n)); } catch (_) {}
    const novo = n > antes ? n - 1 : -1;
    box.innerHTML = `<div class="pad" style="margin-top:16px"><div class="fid">
      <div class="row" style="justify-content:space-between"><span style="font-weight:600">Cartão fidelidade</span><span class="small" style="color:var(--gold);font-weight:600">${n}/${meta}</span></div>
      <div class="selos">${[...Array(meta)].map((_, i) => `<i class="${i < n ? 'on' : ''}${i === novo ? ' carimba' : ''}">${i < n ? '✓' : i + 1}</i>`).join('')}</div>
      <div class="small" style="margin-top:10px;color:var(--tx2)">${falta <= 0 ? `Cartão completo! Você ganhou: ${e(data.premio)}. É só avisar no seu próximo atendimento.` : `Faltam ${falta} ${falta === 1 ? 'atendimento' : 'atendimentos'} para ganhar ${e(data.premio)}.`}</div>
    </div></div>`;
  } catch (_) {}
}

async function carregarMeus() {
  const box = document.getElementById('meusLista');
  if (!S.cli) { box.innerHTML = '<p class="muted">Você ainda não tem cadastro nesta barbearia.</p>'; return; }
  const { data, error } = await sb.from('agendamentos').select('id,inicio,status,servico_nome,preco,profissional_id')
    .eq('cliente_id', S.cli.id).gte('inicio', startOfDay(new Date()).toISOString()).order('inicio');
  if (error) { erro(error); return; }
  const ativos = (data || []).filter((a) => a.status !== 'cancelado');
  box.innerHTML = ativos.length ? `<div class="stack">${ativos.map((a) => {
    const d = new Date(a.inicio); const p = S.pros.find((x) => x.id === a.profissional_id);
    const h = regra('cancelar_ate_horas', 0), podeCancelar = d.getTime() - Date.now() > h * 3600000;
    return `<div class="mine"><div style="text-align:center;min-width:52px"><div class="small muted">${sameDay(d, new Date()) ? 'Hoje' : WD[d.getDay()] + ' ' + d.getDate() + '/' + pad(d.getMonth() + 1)}</div><div style="font-family:var(--disp);font-size:18px">${hhmm(d)}</div></div>
      <div style="flex:1;min-width:0"><div style="font-weight:600">${e(a.servico_nome)}</div><div class="small muted">${p ? 'com ' + e(p.nome) : ''}</div></div>
      ${a.status === 'marcado' && d > new Date() ? (podeCancelar ? `<button class="btn btn-sm" data-a="cancelar" data-id="${a.id}">Cancelar</button>` : (S.barb.whatsapp ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="${e(waLink(S.barb.whatsapp, `Olá! Preciso falar sobre meu horário de ${dataLonga(d)} às ${hhmm(d)}.`))}" title="Cancelamento só até ${h}h antes">${IC.wa} Falar</a>` : `<span class="pill">marcado</span>`)) : `<span class="pill">${e(a.status)}</span>`}</div>`;
  }).join('')}</div>` : '<p class="muted">Nenhum horário marcado. Que tal agendar agora?</p>';
}

async function cancelar(id) {
  if (!confirm('Cancelar este horário?')) return;
  const { error } = await sb.rpc('cancelar_meu_agendamento', { p_id: id });
  if (error) { carregarMeus(); throw error; }
  toast('Horário cancelado.'); S.futuros = Math.max(0, (S.futuros || 1) - 1);
  carregarMeus();
}

// ---------- vitrine ----------
const IG = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>';
const PIN = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
function contatos() {
  const b = S.barb, out = [];
  if (b.whatsapp) out.push(`<a class="btn btn-sm" target="_blank" rel="noopener" href="${e(waLink(b.whatsapp, 'Olá! Vim pelo link de agendamento.'))}">${IC.wa} WhatsApp</a>`);
  if (b.instagram) out.push(`<a class="btn btn-sm" target="_blank" rel="noopener" href="https://instagram.com/${encodeURIComponent(b.instagram)}">${IG} @${e(b.instagram)}</a>`);
  const mapa = b.maps_url || (b.endereco ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.nome + ' ' + b.endereco) : '');
  if (/^https:\/\//i.test(mapa)) out.push(`<a class="btn btn-sm" target="_blank" rel="noopener" href="${e(mapa)}">${PIN} Como chegar</a>`);
  return out.length ? `<div class="contato">${out.join('')}</div>` : '';
}

function verFoto(i) {
  const f = S.fotos[i]; if (!f) return;
  const dlg = document.createElement('dialog');
  dlg.style.cssText = 'padding:0;max-width:min(92vw,520px);background:transparent;border:0';
  dlg.innerHTML = `<form method="dialog" style="position:relative"><img src="${e(f.url)}" alt="${e(f.legenda || '')}" style="width:100%;max-height:80vh;object-fit:contain;border-radius:20px;display:block">
    ${f.legenda ? `<div style="padding:12px 4px;color:#fff;text-align:center">${e(f.legenda)}</div>` : ''}
    <button class="btn btn-sm" style="position:absolute;top:10px;right:10px;background:rgba(0,0,0,.55);color:#fff" aria-label="Fechar">✕</button></form>`;
  document.body.appendChild(dlg); dlg.showModal();
  dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
}

async function favoritar(id) {
  if (!S.cli) return;
  const novo = S.cli.profissional_favorito === id ? null : id;
  const { error } = await sb.from('clientes').update({ profissional_favorito: novo }).eq('id', S.cli.id);
  if (error) throw error;
  S.cli.profissional_favorito = novo;
  toast(novo ? 'Favorito salvo. Ele aparece primeiro nas próximas vezes.' : 'Favorito removido.');
  render();
}

// ---------- cenas de boas-vindas (salão, unhas, estética) ----------
function cenaObjetos(tipo) {
  const ouro = 'var(--gold)';
  const objs = {
    salao: [
      // secador
      `<div style="position:absolute;left:96px;top:40px;width:150px;height:140px;transform:translateZ(90px) rotateZ(-8deg)"><div class="floaty" style="position:relative;width:150px;height:140px;animation-delay:-1.5s"><div class="blow">
        <div style="position:absolute;left:44px;top:38px;width:26px;height:82px;border-radius:10px 10px 12px 12px;background:linear-gradient(90deg,#9E978A,#F4EFE6 40%,#CFC8BA 70%,#8A8377);transform:rotate(-12deg);transform-origin:50% 0"></div>
        <div style="position:absolute;left:16px;top:8px;width:98px;height:50px;border-radius:25px 8px 8px 25px;background:linear-gradient(180deg,#FFFFFF,#E7E0D3 45%,#A59E91);box-shadow:0 14px 30px rgba(0,0,0,.45)"></div>
        <div style="position:absolute;left:4px;top:2px;width:62px;height:62px;border-radius:50%;background:radial-gradient(circle at 38% 35%,var(--gold2),${ouro} 50%,rgba(0,0,0,.6));"></div>
        <div class="air" style="left:118px;top:22px;width:26px;background:#F4EFE6"></div><div class="air" style="left:118px;top:32px;width:34px;background:${ouro};animation-delay:-.4s"></div></div></div></div>`,
      // escova redonda
      `<div class="floaty" style="position:absolute;left:30px;top:60px;width:60px;height:200px;transform:translateZ(40px) rotateZ(18deg)">
        <div style="position:absolute;left:14px;top:0;width:32px;height:100px;border-radius:16px;background:repeating-linear-gradient(180deg,#F4EFE6 0 4px,#8A8377 4px 7px);box-shadow:inset -6px 0 10px rgba(0,0,0,.35),0 10px 24px rgba(0,0,0,.4)"></div>
        <div style="position:absolute;left:20px;top:96px;width:20px;height:96px;border-radius:10px;background:linear-gradient(90deg,#1A1A1C,#3A3A40 50%,#111)"></div>
        <div style="position:absolute;left:20px;top:96px;width:20px;height:10px;background:${ouro}"></div></div>`
    ],
    unhas: [
      // esmalte
      `<div class="floaty" style="position:absolute;left:110px;top:50px;width:110px;height:170px;transform:translateZ(90px) rotateZ(8deg)">
        <div style="position:absolute;left:38px;top:0;width:34px;height:70px;border-radius:8px;background:linear-gradient(90deg,#111,#3A3A40 45%,#0B0B0C)"></div>
        <div style="position:absolute;left:30px;top:66px;width:50px;height:10px;border-radius:3px;background:#E7E0D3"></div>
        <div style="position:absolute;left:8px;top:74px;width:94px;height:92px;border-radius:20px 20px 26px 26px;background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.65),transparent 30%),linear-gradient(135deg,var(--gold2),${ouro} 55%,rgba(0,0,0,.55));box-shadow:0 18px 34px rgba(0,0,0,.45)"></div></div>`,
      // lixa
      `<div class="floaty" style="position:absolute;left:24px;top:40px;width:40px;height:190px;transform:translateZ(40px) rotateZ(-22deg);animation-delay:-2s">
        <div style="width:26px;height:186px;margin:auto;border-radius:13px;background:linear-gradient(90deg,#CFC8BA,#F4EFE6 50%,#A59E91);box-shadow:0 10px 24px rgba(0,0,0,.4)"></div></div>`
    ],
    estetica: [
      // pincel de maquiagem
      `<div class="floaty" style="position:absolute;left:120px;top:20px;width:80px;height:230px;transform:translateZ(90px) rotateZ(24deg)">
        <div style="position:absolute;left:12px;top:0;width:56px;height:70px;border-radius:50% 50% 10px 10px;background:radial-gradient(circle at 40% 30%,#F4EFE6,#CFC8BA 45%,#8A8377)"></div>
        <div style="position:absolute;left:22px;top:66px;width:36px;height:34px;background:linear-gradient(90deg,#9E978A,${ouro} 45%,#7A5F2C);border-radius:4px"></div>
        <div style="position:absolute;left:28px;top:98px;width:24px;height:130px;border-radius:12px;background:linear-gradient(90deg,#111,#3A3A40 50%,#0B0B0C)"></div></div>`,
      // batom
      `<div class="floaty" style="position:absolute;left:36px;top:70px;width:60px;height:170px;transform:translateZ(40px) rotateZ(-14deg);animation-delay:-1.8s">
        <div style="position:absolute;left:14px;top:0;width:32px;height:52px;border-radius:16px 4px 2px 2px;background:linear-gradient(90deg,rgba(0,0,0,.35),${ouro} 40%,var(--gold2))"></div>
        <div style="position:absolute;left:8px;top:50px;width:44px;height:36px;border-radius:4px;background:linear-gradient(90deg,#9E978A,#F4EFE6 45%,#8A8377)"></div>
        <div style="position:absolute;left:8px;top:84px;width:44px;height:84px;border-radius:4px 4px 10px 10px;background:linear-gradient(90deg,#111,#3A3A40 50%,#0B0B0C)"></div></div>`
    ]
  }[tipo] || [];
  return `<div class="stage" id="stage"><div class="stage-in" id="stageIn"><div class="sway">
    <div class="spark" style="left:30px;top:200px;width:6px;height:6px;background:${ouro};transform:translateZ(70px)"></div>
    <div class="spark" style="left:150px;top:230px;width:4px;height:4px;background:#F4EFE6;animation-delay:-1.2s;transform:translateZ(110px)"></div>
    <div class="spark" style="left:220px;top:170px;width:5px;height:5px;background:${ouro};animation-delay:-2.1s;transform:translateZ(40px)"></div>
    <div class="ring" style="left:30px;bottom:10px;width:200px;height:200px;border:1px solid color-mix(in srgb, var(--gold) 60%, transparent);box-shadow:0 0 40px color-mix(in srgb, var(--gold) 25%, transparent)"></div>
    <div class="ring" style="left:65px;bottom:45px;width:130px;height:130px;border:1px solid var(--line2);animation-delay:-2.5s"></div>
    ${objs.join('')}
  </div></div></div>`;
}
