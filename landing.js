import { mount, e, DIAS_TESTE, botaoTema, figuras, aplicarMarca, definirPais, EN, PRECOS } from './lib.js?v=202612141541';

// textos da página inicial nos dois idiomas (a página escolhe pelo idioma do visitante)
const T = EN ? {
  eyebrow: 'For barbershops and beauty salons',
  h1: ['Stop putting down', 'the clippers to', 'answer <span class="g">texts.</span>'],
  lead: `Clients book themselves through your link, 24/7, even at 2 a.m. You just open the schedule and cut. Try it free for ${DIAS_TESTE} days.`,
  semCartao: 'No credit card · Cancel anytime',
  of: { ey: 'No subscription · No surprises', h: ['Pay for 30 days.', '<span class="g">Renew only if it’s worth it.</span>'],
    sub: 'No contract, no auto-charge, no fine print. You pay once and decide again when it ends.',
    a: ['30 days', '$29', 'one payment · renew by hand, only if you want'], b: ['3 months', '$69', (v, m) => `save ${v} · just ${m}/month`], c: ['7 days', 'Free', 'everything unlocked · no card'],
    pop: 'Best deal', cta: 'Start free now' },
  dores: ['A client texted at 11 p.m. and you only saw it in the morning? <b>He already booked somewhere else.</b>', 'Every text you answer mid-cut <b>slows down the cut and the line.</b>', 'An empty slot is <b>money that never comes back.</b>'],
  dorFim: 'Every day without an open booking link is a client booking with someone else.',
  medo: ['A client who can’t book with you', '<span class="g">books with your competitor.</span>'], medoSub: 'With your link open 24/7, they book with you, even while you’re cutting.',
  usoH: 'See HoraH at work', usoSub: 'Two short videos: how your client books, and how your shop runs the day, from the schedule to the register.', usoTabs: ['Client side', 'Shop side'], usoSom: 'Play with sound', usoDesc: ['Your client opens your link, picks a service, a barber and a time, and gets a confirmation ticket.', 'The owner sees the booking, completes it, records the payment, brings back missing clients and checks the reports.'],
  videoH: 'See HoraH in 15 seconds', videoSub: 'Booking link, team schedule, clients who stopped coming and reports.',
  faqH: 'Frequently asked questions',
  faq: [
    ['Do I need a credit card to try it?', `No. You create your account with Google or your email and get ${DIAS_TESTE} days with everything unlocked, no card required.`],
    ['Will I be charged automatically after 7 days?', 'No. Nothing is charged when the trial ends. The dashboard asks you to pick a plan, and you only pay if you want to keep going. Everything you set up stays saved.'],
    ['How do I cancel?', 'In the US the plan is a one-time payment ($29 for 1 month or $69 for 3 months) with no automatic renewal, so there is nothing to cancel. If you don’t renew, the online schedule simply pauses.'],
    ['What if I change my mind after paying?', 'On your first purchase you can ask for a full refund within 7 days, no questions asked.'],
    ['How many barbers can I have?', 'Up to 10 professionals for the same price. Each extra one is $5 per month.'],
    ['Do my clients need to download an app?', 'No. They open your link, sign in with Google or email and book. It works on any phone.'],
    ['Does it work for salons, nails and spas?', 'Yes. You pick your type of business, and roles and services adapt to it: hairstylist, nail tech, esthetician and more.']],
  zapH: 'Still have questions?', zapSub: 'Talk to us on WhatsApp. A real person answers.', zapB: 'Chat on WhatsApp', zapMsg: 'Hi! I found HoraH on your website and I have a question about the booking system.',
  bot: { oi: 'Hi! 👋 How can we help?', sub: 'Pick a topic and we’ll continue on WhatsApp.', fechar: 'Close',
    op: [['Start my free trial', 'Hi! I’d like to try HoraH free for 7 days. Can you help me set up my shop?'],
      ['Prices and plans', 'Hi! I have a question about HoraH’s prices and plans.'],
      ['How it works for my shop', 'Hi! I’d like to understand how HoraH works for my barbershop/salon.'],
      ['Something else', 'Hi! I found HoraH on your website and I have a question.']] },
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
  h1: ['Pare de largar', 'a tesoura pra', 'responder <span class="g">WhatsApp.</span>'],
  lead: `Seu cliente marca sozinho pelo seu link, 24 horas por dia, até de madrugada. Você só abre a agenda e corta. Teste ${DIAS_TESTE} dias grátis.`,
  semCartao: 'Sem cartão de crédito · Cancele quando quiser',
  of: { ey: 'Sem fidelidade · Sem multa · Sem susto', h: ['Teste grátis.', '<span class="g">Só fica se valer a pena.</span>'],
    sub: 'Nada de contrato longo nem taxa escondida. Cancele quando quiser, sem multa, e o acesso vai até o fim do período pago.',
    a: ['Mensal', 'R$ 59', 'por mês · cancele quando quiser'], b: ['3 meses', 'R$ 139', (v, m) => `economize ${v} · sai ${m}/mês`], c: ['7 dias', 'Grátis', 'tudo liberado · sem cartão'],
    pop: 'Mais vantajoso', cta: 'Começar grátis agora' },
  dores: ['Cliente mandou mensagem às 23h e você só viu de manhã? <b>Ele já marcou em outro lugar.</b>', 'Cada mensagem respondida no meio do corte <b>atrasa o corte e a fila.</b>', 'Horário vago é <b>dinheiro que não volta.</b>'],
  dorFim: 'Cada dia sem link de agendamento aberto é cliente marcando no concorrente.',
  medo: ['Cliente que não consegue marcar', '<span class="g">marca no concorrente.</span>'], medoSub: 'Com o seu link aberto 24 horas, ele marca com você, mesmo enquanto você está atendendo.',
  usoH: 'Veja o HoraH funcionando', usoSub: 'Dois vídeos curtos: como o seu cliente agenda e como a barbearia toca o dia, da agenda ao caixa. Narração em inglês com legendas em português.', usoTabs: ['Uso pelo cliente', 'Uso pela barbearia'], usoSom: 'Ouvir com som', usoDesc: ['O cliente abre o seu link, escolhe o serviço, o barbeiro e o horário, e recebe o ticket de confirmação.', 'O dono vê o agendamento, conclui, registra o pagamento, chama clientes sumidos e confere os relatórios.'],
  videoH: 'Veja o HoraH em 15 segundos', videoSub: 'Link de agendamento, agenda da equipe, clientes sumidos e relatórios.',
  faqH: 'Perguntas frequentes',
  faq: [
    ['Preciso de cartão para testar?', `Não. Você cria a conta com o Google ou com o seu e-mail e usa tudo liberado por ${DIAS_TESTE} dias, sem cadastrar cartão.`],
    ['Cobra sozinho depois dos 7 dias?', 'Não. Quando o teste acaba, nada é cobrado. O painel pede para você escolher um plano, e você só paga se quiser continuar. Tudo o que cadastrou fica guardado.'],
    ['Como cancelar?', 'A assinatura pode ser cancelada a qualquer momento pela Kiwify (pelo e-mail da compra) ou pelo nosso contato. Não tem multa nem fidelidade, e o acesso continua até o fim do período já pago.'],
    ['E se eu me arrepender depois de pagar?', 'Na primeira compra você tem 7 dias para pedir o reembolso integral, sem precisar justificar.'],
    ['Quantos barbeiros posso cadastrar?', 'Até 10 profissionais pelo mesmo preço. Cada adicional custa R$ 5 por mês.'],
    ['Meus clientes precisam baixar aplicativo?', 'Não. Eles abrem o seu link, entram com o Google ou com o e-mail e agendam. Funciona em qualquer celular.'],
    ['Serve para salão, manicure e estética?', 'Sim. Você escolhe o tipo do negócio e as funções e serviços se adaptam: cabeleireiro(a), manicure, esteticista e outros.']],
  zapH: 'Ficou com alguma dúvida?', zapSub: 'Chame a gente no WhatsApp. Quem responde é gente de verdade.', zapB: 'Chamar no WhatsApp', zapMsg: 'Olá! Vim pelo site do HoraH e tenho uma dúvida sobre o sistema de agendamento.',
  bot: { oi: 'Olá! 👋 Como podemos ajudar?', sub: 'Escolha o assunto e a conversa continua no WhatsApp.', fechar: 'Fechar',
    op: [['Quero testar grátis', 'Olá! Quero testar o HoraH grátis por 7 dias. Pode me ajudar a configurar a minha barbearia?'],
      ['Dúvida sobre preços e planos', 'Olá! Tenho uma dúvida sobre os preços e planos do HoraH.'],
      ['Como funciona na minha barbearia', 'Olá! Quero entender como o HoraH funciona na minha barbearia/salão.'],
      ['Outra dúvida', 'Olá! Vim pelo site do HoraH e tenho uma dúvida.']] },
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
// WhatsApp de atendimento da HoraH (só números, com DDI). Vazio = botões escondidos.
const ZAP = '5551991708027';
const IZ = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z"/></svg>';
const linkZap = (msg = T.zapMsg) => `https://wa.me/${ZAP}?text=${encodeURIComponent(msg)}`;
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
      <div class="row" style="gap:8px">${botaoTema()}<a class="btn btn-sm" href="#/entrar">${T.entrar}</a></div>
    </header>

    <section class="lp-hero" id="lpHero">
      <div class="lp-txt">
        <div class="eyebrow">${T.eyebrow}</div>
        <h1 class="lp-h1" id="lpTit">${T.h1.map((l) => `<span class="ln"><span>${l}</span></span>`).join('')}</h1>
        <p class="lead">${T.lead}</p>
        <div class="row" style="gap:10px"><a class="btn btn-gold btn-lg lp-shine" href="#/criar" data-ev="cta_click" data-ev-local="topo">${T.cta}</a><a class="btn btn-lg" href="#lpPassos" data-rolar>${T.como}</a></div>
        <div class="small muted lp-semcartao">${ck} ${T.semCartao}</div>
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

    <section class="lp-oferta">
      <div class="lp-of-ey">${T.of.ey}</div>
      <h2 class="lp-h2">${T.of.h.join('<br>')}</h2>
      <p class="lead" style="margin:0;max-width:620px">${T.of.sub}</p>
      <div class="lp-of-cards">
        ${[['a', 0], ['b', 1], ['c', 0]].map(([k, dest]) => { const o = T.of[k]; const P = PRECOS[EN ? 'US' : 'BR'];
          const sub = k === 'b' ? o[2](fmtv(EN ? 'US' : 'BR', Math.round(P.mes * 3 - P.tri)), fmtv(EN ? 'US' : 'BR', Math.round(P.tri / 3))) : o[2];
          return `<div class="lp-of-c ${dest ? 'dest' : ''}">${dest ? `<span class="lp-of-pop">${T.of.pop}</span>` : ''}<div class="lp-of-t">${o[0]}</div><div class="lp-of-v">${o[1]}</div><div class="lp-of-s">${sub}</div></div>`; }).join('')}
      </div>
      <a class="btn btn-gold btn-lg lp-shine" href="#/criar" data-ev="cta_click" data-ev-local="oferta">${T.of.cta} →</a>
    </section>

    <section class="lp-medo">
      <h2 class="lp-h2">${T.medo.join('<br>')}</h2>
      <p class="lead" style="margin:0">${T.medoSub}</p>
      <ul class="lp-dores">${T.dores.map((d) => `<li><span>✕</span><p>${d}</p></li>`).join('')}</ul>
      <p class="lp-dorfim">${T.dorFim}</p>
    </section>


    <section class="lp-uso" id="lpUso">
      <div class="lp-uso-tx"><h2 class="lp-h2">${T.usoH}</h2><p class="lead" style="margin:0">${T.usoSub}</p>
        <div class="lp-sw lp-uso-sw" role="tablist">${T.usoTabs.map((l, i) => `<button role="tab" data-uso="${i}" class="${i ? '' : 'on'}" aria-selected="${!i}">${l}</button>`).join('')}</div>
        <p class="muted lp-uso-desc" id="lpUsoDesc">${T.usoDesc[0]}</p>
        <a class="btn btn-gold btn-lg lp-shine lp-uso-cta" href="#/criar" data-ev="cta_click" data-ev-local="video">${T.cta}</a></div>
      <div class="lp-uso-v"><video id="lpUsoVid" src="img/video/uso-cliente.mp4" poster="img/video/uso-cliente.jpg" width="540" height="676" muted playsinline webkit-playsinline preload="metadata" style="display:block;width:100%;height:auto;border-radius:24px;background:#0B0B0C"></video>
        <button class="lp-som" id="lpSom">🔊 ${T.usoSom}</button></div>
    </section>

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
    <section class="stack" style="gap:18px" id="lpFaq">
      <h2 class="lp-h2">${T.faqH}</h2>
      <div class="lp-faq">${T.faq.map(([q, a], i) => `<details class="card" ${i === 0 ? 'open' : ''}><summary>${q}</summary><p class="muted">${a}</p></details>`).join('')}</div>
    </section>
    ${ZAP ? `<section class="card lp-zap">
      <div><div class="lp-ft" style="font-size:22px">${T.zapH}</div><div class="muted" style="margin-top:6px">${T.zapSub}</div></div>
      <a class="btn btn-lg lp-zapb" href="${linkZap()}" target="_blank" rel="noopener" data-ev="whatsapp_click" data-ev-local="faq">${IZ} ${T.zapB}</a>
    </section>` : ''}
    <footer class="small muted" style="text-align:center">${T.rodape} · <a href="politica.html${EN ? '?lang=en' : ''}">${T.pol}</a> · <a href="termos.html${EN ? '?lang=en' : ''}">${T.ter}</a> · <a href="ajuda.html${EN ? '?lang=en' : ''}">${T.aj}</a></footer>
  </div>
  ${ZAP ? `<div class="lp-bot" id="lpBot" hidden role="dialog" aria-label="${T.zapB}">
    <div class="lp-bot-top"><span class="lp-bot-av">${IZ}</span><div><b>HoraH</b><small>${EN ? 'Usually replies in minutes' : 'Costuma responder em minutos'}</small></div><button class="lp-bot-x" data-bot="x" aria-label="${T.bot.fechar}">×</button></div>
    <div class="lp-bot-msg"><b>${T.bot.oi}</b><span>${T.bot.sub}</span></div>
    <div class="lp-bot-ops">${T.bot.op.map(([l, m], i) => `<a href="${linkZap(m)}" target="_blank" rel="noopener" data-ev="whatsapp_click" data-ev-local="bot_${i + 1}">${l} →</a>`).join('')}</div>
  </div>
  <button class="lp-zapf" id="lpZapF" aria-label="${T.zapB}" aria-expanded="false">${IZ}</button>` : ''}`);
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
  const zf = document.getElementById('lpZapF'), bot = document.getElementById('lpBot');
  if (zf && bot) {
    const abre = (v) => { bot.hidden = !v; zf.setAttribute('aria-expanded', String(v)); zf.classList.toggle('on', v); };
    zf.onclick = () => { abre(bot.hidden); if (!bot.hidden) import('./metrica.js?v=202612141541').then((m) => m.evento('whatsapp_bot_open')); };
    bot.addEventListener('click', (ev) => { if (ev.target.closest('[data-bot=x]')) abre(false); else if (ev.target.closest('a')) setTimeout(() => abre(false), 300); });
  }
  const uv = document.getElementById('lpUsoVid'), som = document.getElementById('lpSom'); let io2 = null;
  if (uv) {
    const SRC = ['uso-cliente', 'uso-barbearia'];
    document.querySelector('.lp-uso-sw')?.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-uso]'); if (!b) return; const i = Number(b.dataset.uso);
      document.querySelectorAll('[data-uso]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
      document.getElementById('lpUsoDesc').textContent = T.usoDesc[i];
      uv.src = `img/video/${SRC[i]}.mp4`; uv.poster = `img/video/${SRC[i]}.jpg`; uv.play().catch(() => {});
      import('./metrica.js?v=202612141541').then((m) => m.evento('video_uso', { aba: SRC[i] }));
    });
    uv.addEventListener('ended', () => { const tabs = [...document.querySelectorAll('[data-uso]')]; const at = tabs.findIndex((x) => x.classList.contains('on')); if (at === 0) tabs[1].click(); });
    som.onclick = () => { uv.muted = !uv.muted; if (!uv.muted) { uv.currentTime = 0; uv.play().catch(() => {}); } som.classList.toggle('on', !uv.muted); som.textContent = uv.muted ? '🔊 ' + T.usoSom : '🔇'; };
    if (!reduce && 'IntersectionObserver' in window) { io2 = new IntersectionObserver(([en]) => { if (en.isIntersecting) uv.play().catch(() => {}); else uv.pause(); }, { threshold: 0.4 }); io2.observe(uv); }
    else uv.controls = true;
  }
  const vid = document.getElementById('lpVid'); let io = null;
  if (vid) {
    if (reduce) vid.controls = true;
    else if ('IntersectionObserver' in window) { io = new IntersectionObserver(([en]) => { if (en.isIntersecting) vid.play().catch(() => {}); else vid.pause(); }, { threshold: 0.35 }); io.observe(vid); }
    else vid.play().catch(() => {});
  }
  limpar = () => { io?.disconnect(); io2?.disconnect(); removeEventListener('scroll', onScroll); if (toque) removeEventListener('deviceorientation', onTilt); clearInterval(troca); cancelAnimationFrame(raf); limpar = null; };
  addEventListener('hashchange', () => limpar && limpar(), { once: true });
}
