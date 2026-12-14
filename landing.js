import { mount, e, DIAS_TESTE, botaoTema, figuras, aplicarMarca, definirPais, EN, PRECOS } from './lib.js?v=202612141248';

// textos da página inicial nos dois idiomas (a página escolhe pelo idioma do visitante)
const T = EN ? {
  eyebrow: 'For barbershops and beauty salons',
  h1: ['Your clients book.', 'You <span class="g">cut.</span>'],
  lead: `Your own booking link, a schedule for the whole team, cash register and reports. One price for your whole team, with no per-barber fees. Try everything free for ${DIAS_TESTE} days.`,
  cta: `Start ${DIAS_TESTE}-day free trial`, como: 'How it works',
  f1: ['Appointment confirmed', 'Lucas · Haircut + Beard · 10:00'], f2: ['New client', 'booked through your link'], f3: ['Today\'s revenue', '$1,290'],
  featH: ['Run the whole shop', '<span class="g">from one screen.</span>'],
  feats: [['◷', 'Schedule', 'One column per professional. Drag to reschedule.'], ['⚇', 'Team', 'Owner, manager, barber and front desk, each with their own permissions.'], ['$', 'Register', 'Income by payment method and commissions calculated for you.'], ['✦', 'Your brand', 'Your colors, gallery and welcome animation on your booking link.']],
  planH: ['Plans with', '<span class="g">everything you need.</span>'], planSub: 'One price for your whole team. No per-barber fees, no contract.', br: '🇧🇷 Brazil', us: '🇺🇸 USA',
  mensal: 'Monthly', tri: '3 months', lim: 'Everything unlocked · up to 10 professionals',
  sub: { mes: { BR: 'per month', US: 'for 1 month' }, tri: { BR: 'every 3 months', US: 'for 3 months' } },
  depois: `after ${DIAS_TESTE} free days`, porMes: (v) => `just ${v}/month`, economia: (v) => `Save ${v}`,
  testar: `Try free for ${DIAS_TESTE} days`, popular: 'Best value', tudoMes: 'Everything in Monthly, plus:',
  todas: ['Booking link with your brand', 'Team schedule with drag to reschedule', 'Roles: owner, manager, barber, front desk', 'WhatsApp button on every appointment', 'Clients, history and birthdays', 'Cash register and commissions', 'Loyalty card (e.g. 10 cuts = 1 free)', 'Alert for clients who stop booking', 'Full reports and spreadsheet export'],
  triExtra: { BR: ['One payment every 3 months', 'Pix, card or boleto'], US: ['One payment, 3 months of access', 'No subscription'] },
  extra: (v) => `More than 10 professionals? ${v}/month each extra.`,
  passosH: 'How the trial works',
  passos: [['Create your shop', 'Pick a name and your link. Takes a few minutes.'], ['Add team and services', 'Invite your barbers, set permissions and upload photos.'], ['Share the link', 'Clients sign in with Google and book on their own.']],
  rodape: 'HoraH · booking for barbershops and salons', pol: 'Privacy Policy', ter: 'Terms of Use', aj: 'Help', perto: 'Barbershops in my city', pertoCurto: 'Near me', dirEy: 'For clients', dirT: 'Looking for a barbershop or salon near you?', dirS: 'See who takes bookings on HoraH in your city and book in seconds. Shop owners: your business shows up here for free.', dirB: 'Find in my city', entrar: 'I have an account · Sign in'
} : {
  eyebrow: 'Para barbearias e salões de beleza',
  h1: ['Seu cliente agenda.', 'Você <span class="g">corta.</span>'],
  lead: `Link de agendamento próprio, agenda da equipe, caixa e relatórios. Para barbearias e salões no Brasil e nos EUA. Teste tudo por ${DIAS_TESTE} dias antes de pagar.`,
  cta: 'Começar teste grátis', como: 'Como funciona',
  f1: ['Horário confirmado', 'Lucas · Corte + Barba · 10:00'], f2: ['Novo cliente', 'agendou pelo seu link'], f3: ['Faturamento de hoje', 'R$ 1.290'],
  featH: ['Toda a barbearia', '<span class="g">numa tela só.</span>'],
  feats: [['◷', 'Agenda', 'Uma coluna por profissional. Arraste para remarcar.'], ['⚇', 'Equipe', 'Dono, administrador, barbeiro e recepção, cada um com sua permissão.'], ['$', 'Caixa', 'Entradas por forma de pagamento e comissões calculadas.'], ['✦', 'Sua marca', 'Suas cores, galeria e animação de boas-vindas no seu link.']],
  planH: ['Planos com', '<span class="g">tudo o que você precisa.</span>'], planSub: 'Um preço para a equipe toda. Sem cobrança por barbeiro e sem contrato.', br: '🇧🇷 Brasil', us: '🇺🇸 EUA',
  mensal: 'Mensal', tri: '3 meses', lim: 'Tudo liberado · até 10 profissionais',
  sub: { mes: { BR: 'por mês', US: 'por 1 mês' }, tri: { BR: 'a cada 3 meses', US: 'por 3 meses' } },
  depois: `depois de ${DIAS_TESTE} dias grátis`, porMes: (v) => `sai ${v}/mês`, economia: (v) => `Economize ${v}`,
  testar: `Testar ${DIAS_TESTE} dias grátis`, popular: 'Mais vantajoso', tudoMes: 'Tudo do Mensal, e ainda:',
  todas: ['Link de agendamento com a sua marca', 'Agenda da equipe com arrastar para remarcar', 'Permissões: dono, administrador, barbeiro, recepção', 'WhatsApp em cada agendamento', 'Clientes, histórico e aniversários', 'Caixa e comissões', 'Cartão fidelidade (ex.: 10 cortes = 1 grátis)', 'Aviso de clientes que pararam de agendar', 'Relatórios completos e exportação'],
  triExtra: { BR: ['Um pagamento a cada 3 meses', 'Pix, cartão ou boleto'], US: ['Pagamento único por 3 meses', 'Sem assinatura'] },
  extra: (v) => `Mais de 10 profissionais? ${v}/mês por adicional.`,
  passosH: 'Como funciona o teste',
  passos: [['Crie a conta da barbearia', 'Escolha o nome e o seu link. Leva poucos minutos.'], ['Cadastre equipe e serviços', 'Convide os barbeiros, defina as permissões e envie suas fotos.'], ['Mande o link aos clientes', 'Eles entram com o Google e agendam sozinhos.']],
  rodape: 'HoraH · agendamento para barbearias e salões', pol: 'Política de Privacidade', ter: 'Termos de Uso', aj: 'Ajuda', perto: 'Barbearias na minha cidade', pertoCurto: 'Perto de mim', dirEy: 'Para clientes', dirT: 'Procurando barbearia ou salão perto de você?', dirS: 'Veja quem agenda pela HoraH na sua cidade e marque seu horário em segundos. Dono de barbearia: a sua aparece aqui de graça.', dirB: 'Ver na minha cidade', entrar: 'Já sou cliente · Entrar'
};
const ck = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';
const fmtv = (pais, v) => (pais === 'US' ? '$' + (Number.isInteger(v) ? v : v.toFixed(2)) : 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }));
const preco = (pais, id) => fmtv(pais, PRECOS[pais][id]);

function cartaoPlano(id, pais) {
  const tri = id === 'tri', P = PRECOS[pais];
  const lista = tri ? [T.economia(fmtv(pais, Math.round(P.mes * 3 - P.tri))), ...T.triExtra[pais]] : T.todas;
  return `<div class="lp-face ${pais === 'US' ? 'back' : ''}">
    <div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap">
      <div><div class="lp-nm">${tri ? T.tri : T.mensal}</div><div class="small muted">${T.lim}</div></div>
      <span class="lp-flag">${pais === 'US' ? '🇺🇸' : '🇧🇷'}</span>
    </div>
    <div class="lp-val">${preco(pais, id)}</div><div class="small muted">${T.sub[id][pais]} · ${tri ? T.porMes(fmtv(pais, Math.round(P.tri / 3))) : T.depois}</div>
    ${tri ? `<div class="lp-tudo">${T.tudoMes}</div>` : ''}
    <div class="lp-list">${lista.map((f) => `<div>${ck}<span>${e(f)}</span></div>`).join('')}</div>
    <a class="btn btn-lg ${tri ? 'btn-gold lp-shine' : ''}" href="#/criar" data-ev="cta_click" data-ev-local="plano_${id}_${pais}">${T.testar}</a>
    <div class="small muted" style="text-align:center">${T.extra(fmtv(pais, P.extra))}</div>
  </div>`;
}

export function landing() {
  aplicarMarca(null);
  definirPais(EN ? 'US' : 'BR');
  document.title = EN ? 'HoraH · Booking for barbershops and salons' : 'HoraH · Agendamento para barbearias e salões';
  const L = EN ? 'en' : 'pt';
  mount(`${figuras(9)}<div class="lp-prog" id="lpProg"></div>
  <div class="wrap land">
    <header class="row" style="justify-content:space-between">
      <a class="wordmark" href="#/">Hora<span>H</span></a>
      <div class="row" style="gap:8px">${botaoTema()}<a class="btn btn-sm lp-perto" href="#/perto" title="${T.perto}" aria-label="${T.perto}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg><span>${T.pertoCurto}</span></a><a class="btn btn-sm" href="#/entrar">${T.entrar}</a></div>
    </header>

    <section class="lp-hero" id="lpHero">
      <div class="lp-txt">
        <div class="eyebrow">${T.eyebrow}</div>
        <h1 class="lp-h1" id="lpTit">${T.h1.map((l) => `<span class="ln"><span>${l}</span></span>`).join('')}</h1>
        <p class="lead">${T.lead}</p>
        <div class="row" style="gap:10px"><a class="btn btn-gold btn-lg lp-shine" href="#/criar" data-ev="cta_click" data-ev-local="topo">${T.cta}</a><a class="btn btn-lg" href="#lpPassos" data-rolar>${T.como}</a></div>
      </div>
      <div class="lp-stage" id="lpStage" aria-hidden="true">
        <div class="lp-scene" id="lpScene">
          <span class="lp-ico" style="left:2%;top:6%;--z:-120px">✂</span><span class="lp-ico" style="right:4%;top:2%;--z:-80px;font-size:58px">✦</span><span class="lp-ico" style="right:8%;bottom:4%;--z:-140px;font-size:54px">✂</span>
          <div class="lp-phone"><div class="lp-scr">${['home', 'pro', 'hora', 'ok'].map((n, i) => `<img src="img/land/${L}-${n}.jpg" alt="" ${i ? 'style="opacity:0"' : ''}>`).join('')}</div></div>
          <div class="lp-fl f1"><span class="ic">✓</span><span><b>${T.f1[0]}</b><small>${T.f1[1]}</small></span></div>
          <div class="lp-fl f2"><span class="ic">+</span><span><b>${T.f2[0]}</b><small>${T.f2[1]}</small></span></div>
          <div class="lp-fl f3"><span><small>${T.f3[0]}</small><b class="lp-big">${T.f3[1]}</b></span></div>
        </div>
      </div>
    </section>

    <a class="lp-dir tilt" href="#/perto" data-ev="find_city_click" data-ev-local="faixa">
      <span class="lp-dir-pin"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></span>
      <span class="lp-dir-txt"><span class="eyebrow">${T.dirEy}</span><b>${T.dirT}</b><small class="muted">${T.dirS}</small></span>
      <span class="btn btn-gold lp-dir-btn">${T.dirB} →</span>
    </a>

    <section class="stack" style="gap:22px">
      <h2 class="lp-h2">${T.featH.join(' ')}</h2>
      <div class="lp-grid">${T.feats.map(([ic, t, d]) => `<div class="card tilt lp-feat"><div class="lp-fic">${ic}</div><div class="lp-ft">${t}</div><div class="small muted" style="line-height:1.55">${d}</div></div>`).join('')}</div>
    </section>

    <section class="stack lp-psec" style="gap:18px" aria-label="${EN ? 'Plans' : 'Planos'}">
      <h2 class="lp-h2">${T.planH.join(' ')}</h2>
      <p class="lead" style="margin:-6px 0 0">${T.planSub}</p>
      <div class="lp-sw" id="lpSw" role="group"><button data-p="BR" class="${EN ? '' : 'on'}">${T.br}</button><button data-p="US" class="${EN ? 'on' : ''}">${T.us}</button></div>
      <div class="lp-plans">
        ${['mes', 'tri'].map((id) => `<div class="lp-flip ${EN ? 'us' : ''} ${id === 'tri' ? 'dest' : ''}">${id === 'tri' ? `<span class="lp-pop">${T.popular}</span>` : ''}<div class="lp-in">${cartaoPlano(id, 'BR')}${cartaoPlano(id, 'US')}</div></div>`).join('')}
      </div>
    </section>

    <section class="stack" style="gap:20px" id="lpPassos">
      <h2 class="lp-h2">${T.passosH}</h2>
      <div class="lp-grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
        ${T.passos.map(([t, d], i) => `<div class="card tilt" style="padding:22px"><div style="font-family:var(--disp);font-size:28px;color:var(--gold)">${i + 1}</div><div style="margin-top:10px;font-size:16px;font-weight:600">${t}</div><div class="small muted" style="margin-top:6px;line-height:1.55">${d}</div></div>`).join('')}
      </div>
    </section>
    <footer class="small muted" style="text-align:center">${T.rodape} · <a href="politica.html${EN ? '?lang=en' : ''}">${T.pol}</a> · <a href="termos.html${EN ? '?lang=en' : ''}">${T.ter}</a> · <a href="ajuda.html${EN ? '?lang=en' : ''}">${T.aj}</a> · <a href="#/perto">${T.perto}</a></footer>
  </div>`);
  efeitos();
}

// efeitos: título que sobe, celular 3D que segue o mouse ou a inclinação, cards flutuando, telas trocando, preço que vira
let limpar = null;
function efeitos() {
  if (limpar) limpar();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tit = document.getElementById('lpTit'); setTimeout(() => tit && tit.classList.add('in'), 120);
  const prog = document.getElementById('lpProg');
  const onScroll = () => { const h = document.documentElement; if (prog) prog.style.width = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) * 100) + '%'; };
  addEventListener('scroll', onScroll, { passive: true });
  const scene = document.getElementById('lpScene'), stage = document.getElementById('lpStage'), hero = document.getElementById('lpHero');
  const girar = (x, y) => { if (!reduce && scene) scene.style.transform = `rotateY(${x * 22}deg) rotateX(${-y * 16}deg)`; };
  const onMove = (ev) => { const r = stage.getBoundingClientRect(); girar((ev.clientX - r.left) / r.width - 0.5, (ev.clientY - r.top) / r.height - 0.5); };
  const onLeave = () => girar(0, 0);
  hero?.addEventListener('mousemove', onMove); hero?.addEventListener('mouseleave', onLeave);
  const onTilt = (ev) => { if (ev.gamma == null) return; girar(Math.max(-0.5, Math.min(0.5, ev.gamma / 50)), Math.max(-0.5, Math.min(0.5, (ev.beta - 45) / 60))); };
  const toque = window.DeviceOrientationEvent && matchMedia('(pointer:coarse)').matches;
  if (toque) addEventListener('deviceorientation', onTilt);
  const imgs = [...document.querySelectorAll('.lp-scr img')]; let k = 0, raf = 0;
  const troca = reduce ? 0 : setInterval(() => { if (!document.body.contains(imgs[0])) return; imgs[k].style.opacity = 0; k = (k + 1) % imgs.length; imgs[k].style.opacity = 1; }, 2400);
  if (!reduce) { const t0 = performance.now(); const fl = [...document.querySelectorAll('.lp-fl')]; const loop = (t) => { const s = (t - t0) / 1000; fl.forEach((f, i) => { f.style.translate = `0 ${Math.sin(s * 1.1 + i * 1.7) * 8}px`; }); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); }
  document.getElementById('lpSw')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    ev.currentTarget.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('.lp-flip').forEach((f, i) => setTimeout(() => { const us = b.dataset.p === 'US'; if (f.classList.contains('us') === us) return; f.classList.toggle('us', us); if (!reduce) { f.classList.remove('gira'); void f.offsetWidth; f.classList.add('gira'); } }, i * 120));
  });
  document.querySelector('[data-rolar]')?.addEventListener('click', (ev) => { ev.preventDefault(); document.getElementById('lpPassos')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
  limpar = () => { removeEventListener('scroll', onScroll); if (toque) removeEventListener('deviceorientation', onTilt); clearInterval(troca); cancelAnimationFrame(raf); limpar = null; };
  addEventListener('hashchange', () => limpar && limpar(), { once: true });
}
