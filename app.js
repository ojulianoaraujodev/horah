import { sb, destinoPendente, loading, mount, e, iniciarTema } from './lib.js?v=202612102032';
import { iniciarIdioma } from './i18n.js?v=202612102032';
iniciarTema();
iniciarIdioma();

const rotas = [
  [/^#?\/?$/, () => import('./landing.js?v=202612102032').then((m) => m.landing())],
  [/^#\/planos$/, () => import('./landing.js?v=202612102032').then((m) => m.landing())],
  [/^#\/entrar$/, () => import('./negocio.js?v=202612102032').then((m) => m.entrar())],
  [/^#\/criar(?:\?plano=(\w+))?$/, (p) => import('./negocio.js?v=202612102032').then((m) => m.criar(p[1]))],
  [/^#\/painel$/, () => import('./painel.js?v=202612102032').then((m) => m.painel())],
  [/^#\/admin$/, () => import('./admin.js?v=202612102032').then((m) => m.admin())],
  [/^#\/b\/([a-z0-9-]+)(\?ver=1)?$/, (p) => import('./cliente.js?v=202612102032').then((m) => m.cliente(p[1], !!p[2]))]
];

async function rotear() {
  const h = location.hash || '#/';
  for (const [re, fn] of rotas) {
    const m = h.match(re);
    if (m) {
      try { await fn(m); } catch (err) {
        console.error(err);
        mount(`<div class="loading"><div>Algo deu errado ao abrir esta página.</div><div class="small muted">${e(err.message || err)}</div><a class="btn" href="#/">Voltar ao início</a></div>`);
      }
      return;
    }
  }
  mount(`<div class="loading"><h2>Página não encontrada</h2><a class="btn" href="#/">Ir para o início</a></div>`);
}

async function iniciar() {
  loading();
  // Termina o login (Google ou link do e-mail) se a página voltou com ?code=
  await sb.auth.getSession();
  if (location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash);
  const destino = destinoPendente();
  if (destino && destino !== location.hash) { location.hash = destino; return; }
  rotear();
}

window.addEventListener('hashchange', rotear);
sb.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') setTimeout(rotear, 0); });
iniciar();
