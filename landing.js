import { mount, e, PLANOS, DIAS_TESTE, botaoTema, figuras, aplicarMarca, SIM, definirPais, EN, REG } from './lib.js?v=202612092149';

const FEATURES = [
  'Link de agendamento com a marca da sua barbearia',
  'Cliente entra com o Google e fica cadastrado',
  'Agenda por profissional, com arrastar para remarcar',
  'Papéis e permissões: Dono, Administrador, Barbeiro e Recepção',
  'Botão de WhatsApp em cada agendamento',
  'Clientes com aniversário e histórico',
  'Caixa e previsto por profissional'
];
const ck = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color:var(--gold)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';

export function landing() {
  aplicarMarca(null);
  definirPais(EN ? 'US' : 'BR');
  document.title = 'HoraH · Agendamento para barbearias e salões';
  mount(`${figuras(11)}
  <div class="wrap">
    <header class="row" style="justify-content:space-between">
      <a class="wordmark" href="#/">Hora<span>H</span></a>
      <div class="row" style="gap:8px">${botaoTema()}<a class="btn btn-sm" href="#/entrar">Já sou cliente · Entrar</a></div>
    </header>

    <section class="row step" style="gap:32px;align-items:center">
      <div style="flex:1 1 440px;min-width:0">
        <div class="eyebrow">Para barbearias e salões de beleza</div>
        <h1 class="land-h1">Agenda cheia,<br>cadeira ocupada.</h1>
        <p class="lead" style="font-size:17px;max-width:480px">Seu link de agendamento, sua equipe com permissões e seus clientes cadastrados. Teste tudo por ${DIAS_TESTE} dias antes de pagar.</p>
        <a class="btn btn-gold btn-lg" href="#/criar?plano=essencial">Começar teste grátis</a>
      </div>
      <div style="flex:1 1 320px;min-width:0;height:280px;perspective:900px;display:flex;align-items:center;justify-content:center">
        <div class="sway" style="position:relative;inset:auto;display:flex;flex-direction:column;align-items:center">
          <div class="big3d">${DIAS_TESTE}</div>
          <div style="margin-top:6px;padding:8px 18px;border-radius:20px;background:var(--btnl-bg);color:var(--btnl-fg);font-size:15px;font-weight:600;transform:translateZ(40px)">dias grátis</div>
        </div>
      </div>
    </section>

    <section class="plans stagger" aria-label="Planos">
      ${Object.entries(PLANOS).map(([id, p]) => `
      <div class="plan tilt">
        <div class="row" style="justify-content:space-between">
          <h2 style="font-size:20px;font-weight:500">${e(p.nome)}</h2>
          <span class="pill">${e(p.limite)}</span>
        </div>
        <div class="row" style="align-items:baseline;gap:6px">
          <span class="muted" style="font-size:18px">${SIM()}</span><span class="price">${Number.isInteger(p.preco) ? p.preco : p.preco.toLocaleString(REG.pais === 'US' ? 'en-US' : 'pt-BR', { minimumFractionDigits: 2 })}</span><span class="muted">/mês</span>
        </div>
        <div class="small muted">Depois de ${DIAS_TESTE} dias grátis</div>
        <div class="stack" style="padding:6px 0 4px">${FEATURES.map((f) => `<div class="feat">${ck}${e(f)}</div>`).join('')}</div>
        <a class="btn btn-lg ${id === 'essencial' ? 'btn-gold' : ''}" style="margin-top:auto" href="#/criar?plano=${id}">Testar ${DIAS_TESTE} dias grátis</a>
      </div>`).join('')}
    </section>

    <section class="stack" style="gap:20px">
      <h2 style="font-size:24px;font-weight:500">Como funciona o teste</h2>
      <div class="plans" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px">
        ${[['Crie a conta da barbearia', 'Escolha o plano, o nome e o seu link. Leva poucos minutos.'],
           ['Cadastre equipe e serviços', 'Convide os barbeiros, defina as permissões e envie suas fotos.'],
           ['Mande o link aos clientes', 'Eles entram com o Google e agendam sozinhos. Você só acompanha a agenda.']]
          .map(([t, d], i) => `<div class="card tilt" style="padding:22px"><div style="font-family:var(--disp);font-size:28px;color:var(--gold)">${i + 1}</div><div style="margin-top:10px;font-size:16px;font-weight:600">${t}</div><div class="small muted" style="margin-top:6px;line-height:1.5">${d}</div></div>`).join('')}
      </div>
    </section>
    <footer class="small muted" style="text-align:center">HoraH · agendamento para barbearias e salões · <a href="politica.html">Política de Privacidade</a></footer>
  </div>`);
}
