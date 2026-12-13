// HoraH · métricas (Google Analytics 4 + Pixel da Meta). Sem ID = desligado.
export const GA_ID = 'G-SE0ZS9GX2C';       // ex.: 'G-XXXXXXXXXX'
export const PIXEL_ID = '';    // ex.: '1234567890123456'

const ativo = () => !!(GA_ID || PIXEL_ID);
let iniciado = false;

function carregar() {
  if (iniciado || !ativo()) return; iniciado = true;
  if (GA_ID) {
    const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID; document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { send_page_view: false });
  }
  if (PIXEL_ID) {
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', PIXEL_ID);
  }
}

// nome legível de cada tela (a página da barbearia vira /agendar, sem o nome dela)
function nomeTela(h) {
  if (/^#?\/?$/.test(h)) return ['/', 'HoraH · Página de vendas'];
  const m = h.match(/^#\/([a-z]+)/); const r = m ? m[1] : 'outra';
  const T = { planos: 'Planos', entrar: 'Entrar', criar: 'Cadastro da barbearia', painel: 'Painel', admin: 'Admin', perto: 'Barbearias na minha cidade', b: 'Agendamento do cliente' };
  return ['/' + (r === 'b' ? 'agendar' : r), 'HoraH · ' + (T[r] || r)];
}

let ultima = '';
export function tela(h) {
  carregar(); if (!ativo()) return;
  const [path, titulo] = nomeTela(h); if (path === ultima) return; ultima = path;
  if (window.gtag) window.gtag('event', 'page_view', { page_path: path, page_title: titulo, page_location: location.origin + path + location.search });
  if (window.fbq) window.fbq('track', 'PageView');
}

// eventos: cta_click, login_start, sign_up, find_city_view
export function evento(nome, dados = {}) {
  carregar(); if (!ativo()) return;
  try {
    if (window.gtag) window.gtag('event', nome, dados);
    if (window.fbq) {
      const M = { sign_up: 'CompleteRegistration', login_start: 'Lead', cta_click: 'ViewContent' };
      if (M[nome]) window.fbq('track', M[nome], dados); else window.fbq('trackCustom', nome, dados);
    }
  } catch (_) {}
}

// cliques em qualquer elemento com data-ev="nome" (e data-ev-local="onde")
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ev]'); if (a) evento(a.dataset.ev, { local: a.dataset.evLocal || '' });
}, true);
