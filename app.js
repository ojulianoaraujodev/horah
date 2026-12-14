import { tela } from './metrica.js?v=202612141541';
import { sb, destinoPendente, loading, mount, e, iniciarTema, rotaAtual } from './lib.js?v=202612141541';
import { iniciarIdioma } from './i18n.js?v=202612141541';
iniciarTema();
iniciarIdioma();

const rotas = [
  [/^#?\/?$/, () => import('./landing.js?v=202612141541').then((m) => m.landing())],
  [/^#\/planos$/, () => import('./landing.js?v=202612141541').then((m) => m.landing())],
  [/^#\/entrar$/, () => import('./negocio.js?v=202612141541').then((m) => m.entrar())],
  [/^#\/criar(?:\?plano=(\w+))?$/, (p) => import('./negocio.js?v=202612141541').then((m) => m.criar(p[1]))],
  [/^#\/painel$/, () => import('./painel.js?v=202612141541').then((m) => m.painel())],
  [/^#\/perto$/, () => import('./diretorio.js?v=202612141541').then((m) => m.diretorio())],
  [/^#\/admin$/, () => import('./admin.js?v=202612141541').then((m) => m.admin())],
  [/^#\/b\/([a-z0-9-]+)(\?ver=1)?$/, (p) => import('./cliente.js?v=202612141541').then((m) => m.cliente(p[1], !!p[2]))]
];

// Favicon: dourado na página de vendas, preto com anel no sistema (painel, login, agendamento do cliente)
function trocarIcone(h) {
  const site = /^#?\/?$|^#\/planos$/.test(h);
  const ico = document.getElementById('fvIco'), svg = document.getElementById('fvSvg'), ap = document.getElementById('fvApple');
  if (!ico || !svg || !ap) return;
  ico.href = site ? '/favicon.ico' : '/icon-app-32.png';
  ico.type = site ? '' : 'image/png';
  svg.href = site ? '/icon-site.svg' : '/icon-app.svg';
  ap.href = site ? '/apple-touch-icon.png' : '/icon-app-180.png';
  let mf = document.getElementById('fvMf');
  if (/^#\/(painel|admin|entrar|criar)/.test(h)) {
    if (!mf) { mf = document.createElement('link'); mf.id = 'fvMf'; mf.rel = 'manifest'; mf.href = '/manifest.webmanifest'; document.head.appendChild(mf); }
  } else if (mf) mf.remove();
}

async function rotear() {
  const h = rotaAtual();
  tela(h);
  trocarIcone(h);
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
  if (destino && destino !== rotaAtual()) { location.hash = destino; return; }
  rotear();
}

window.addEventListener('hashchange', rotear);
sb.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') setTimeout(rotear, 0); });
iniciar();
