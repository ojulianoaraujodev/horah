import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=202612141522';
import { EN, tr, botaoIdioma } from './i18n.js?v=202612141522';
export { EN, tr };

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

// ---------- utilidades ----------
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const app = () => document.getElementById('app');
export function mount(html) { app().innerHTML = html; window.scrollTo(0, 0); }
export function loading(msg = 'Carregando…') { mount(`<div class="loading"><div class="spin"></div><div>${e(msg)}</div></div>`); }

let toastT;
export function toast(msg, bad = false) {
  const t = document.getElementById('toast');
  t.textContent = tr(msg); t.className = 'on' + (bad ? ' bad' : '');
  clearTimeout(toastT); toastT = setTimeout(() => (t.className = ''), 3800);
}
export function erro(err) {
  console.error(err);
  const m = err?.message || String(err);
  toast(traduz(m), true);
}
function traduz(m) {
  if (/duplicate key.*slug/i.test(m)) return 'Esse link já está em uso. Escolha outro.';
  if (/slug_reservado/i.test(m)) return 'Esse link é reservado. Escolha outro.';
  if (/duplicate key.*email/i.test(m)) return 'Essa pessoa já está na equipe.';
  if (/row-level security|permission denied/i.test(m)) return 'Seu papel não tem permissão para isso.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão. Verifique a internet.';
  return m;
}

// ---------- país da barbearia: moeda, telefone, datas ----------
export const REG = { pais: EN ? 'US' : 'BR' };
export function definirPais(p) { REG.pais = p === 'US' ? 'US' : 'BR'; }
export const SIM = () => (REG.pais === 'US' ? '$' : 'R$');
export const money = (v) => (Number(v) < 0 ? '-' : '') + SIM() + (REG.pais === 'US' ? '' : ' ') + Math.abs(Number(v || 0)).toLocaleString(EN || REG.pais === 'US' ? 'en-US' : 'pt-BR', { minimumFractionDigits: Number.isInteger(Math.abs(Number(v || 0))) ? 0 : 2, maximumFractionDigits: 2 });
// dia/mês no formato do país (EUA: mês/dia)
export const dm = (d) => (REG.pais === 'US' ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())}` : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`);
export const dmy = (d, curto) => dm(d) + '/' + (curto ? String(d.getFullYear()).slice(2) : d.getFullYear());
export const telPlaceholder = () => (REG.pais === 'US' ? '(000) 000-0000' : '(00) 0 0000-0000');
export const FUSOS = {
  BR: [['America/Sao_Paulo', 'Brasília (SP, RJ, MG, Sul, Nordeste)'], ['America/Manaus', 'Amazonas (Manaus)'], ['America/Cuiaba', 'Mato Grosso'], ['America/Porto_Velho', 'Rondônia'], ['America/Rio_Branco', 'Acre'], ['America/Noronha', 'Fernando de Noronha']],
  US: [['America/New_York', 'Eastern (New York, Miami)'], ['America/Chicago', 'Central (Chicago, Dallas)'], ['America/Denver', 'Mountain (Denver)'], ['America/Phoenix', 'Arizona (Phoenix)'], ['America/Los_Angeles', 'Pacific (Los Angeles)'], ['America/Anchorage', 'Alaska'], ['Pacific/Honolulu', 'Hawaii']]
};
export const pad = (n) => String(n).padStart(2, '0');
export const hhmm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
export const WD = EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WDL = EN ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const MO = EN ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const dataLonga = (d) => (EN ? WDL[d.getDay()] + ', ' + MO[d.getMonth()] + ' ' + d.getDate() : WDL[d.getDay()] + ', ' + d.getDate() + ' de ' + MO[d.getMonth()]);
export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const sameDay = (a, b) => a.toDateString() === b.toDateString();
export const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const iniciais = (nome) => String(nome || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
export const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export const soDigitos = (s) => String(s || '').replace(/\D/g, '');
// mensagens de WhatsApp no idioma do país da barbearia
const MSG_US = [
  [/^Olá! Agendei (.+) para (.+) às (\d\d:\d\d)\.$/, (m) => `Hi! I booked ${m[1]} for ${m[2]} at ${m[3]}.`],
  [/^Olá! Preciso falar sobre meu horário de (.+) às (\d\d:\d\d)\.$/, (m) => `Hi! I need to talk about my appointment on ${m[1]} at ${m[2]}.`],
  [/^Olá! Vim pelo link de agendamento\.$/, () => 'Hi! I came through the booking link.'],
  [/^Olá, (.*?)! Aqui é da (.+), sobre seu horário de (.+) às (\d\d:\d\d) \((.+)\)\.$/, (m) => `Hi ${m[1]}! This is ${m[2]}, about your appointment ${m[3] === 'hoje' ? 'today' : 'on ' + m[3]} at ${m[4]} (${m[5]}).`],
  [/^Olá, (.*?)! Aqui é da (.+)\. Obrigado por ser nosso cliente!$/, (m) => `Hi ${m[1]}! This is ${m[2]}. Thank you for being our client!`],
  [/^Olá, (.*?)! Sentimos sua falta aqui na (.+)\. Que tal agendar seu horário\? (.+)$/, (m) => `Hi ${m[1]}! We miss you at ${m[2]}. How about booking your next appointment? ${m[3]}`],
  [/^Feliz aniversário, (.*?)! 🎉 A (.+) preparou um presente para você\. Agende seu horário: (.+)$/, (m) => `Happy birthday, ${m[1]}! 🎉 ${m[2]} has a gift for you. Book your appointment: ${m[3]}`],
  [/^Olá, (.*?)! Aqui é da (.+)\.$/, (m) => `Hi ${m[1]}! This is ${m[2]}.`],
];
export function msgPais(texto) {
  if (REG.pais !== 'US') return texto;
  for (const [re, fn] of MSG_US) { const m = String(texto).match(re); if (m) return fn(m); }
  return texto;
}
export function waLink(telefone, texto) {
  texto = msgPais(texto);
  let n = soDigitos(telefone);
  if (REG.pais === 'US') { if (n.length === 10) n = '1' + n; }
  else if (n.length >= 10 && n.length <= 11) n = '55' + n;
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(texto);
}
export function mascaraTel(v) {
  if (REG.pais === 'US') {
    const u = soDigitos(v).replace(/^1(?=\d{10})/, '').slice(0, 10);
    if (u.length <= 3) return u;
    if (u.length <= 6) return `(${u.slice(0, 3)}) ${u.slice(3)}`;
    return `(${u.slice(0, 3)}) ${u.slice(3, 6)}-${u.slice(6)}`;
  }
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
}

// ---------- login ----------
const NEXT = 'horah_next';
export function lembrarDestino(hash) { try { localStorage.setItem(NEXT, hash); } catch (_) {} }
export function destinoPendente() { try { const h = localStorage.getItem(NEXT); localStorage.removeItem(NEXT); return h; } catch (_) { return null; } }
const voltaPara = () => location.origin + '/';
// Link curto do cliente: agendahorah.shop/nome-da-barbearia
export const SLUGS_RESERVADOS = ['ajuda', 'termos', 'politica', 'index', 'img', 'supabase', 'favicon', 'manifest', 'admin', 'painel', 'entrar', 'criar', 'planos', 'app', 'api', 'www', 'login', 'b', 'horah', 'icon', 'ver', 'perto', 'cidade', 'buscar'];
export const linkBarbearia = (slug) => location.origin + '/' + slug;
export function slugDoCaminho() {
  const m = location.pathname.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  return m && !SLUGS_RESERVADOS.includes(m[1]) ? m[1] : null;
}
export function rotaAtual() {
  const h = location.hash;
  if (h && h !== '#' && h !== '#/') return h;
  if (/^\/(perto|cidade|buscar)\/?$/.test(location.pathname)) return '#/perto';
  const s = slugDoCaminho();
  return s ? '#/b/' + s : '#/';
}

export async function entrarGoogle() {
  lembrarDestino(rotaAtual());
  import('./metrica.js?v=202612141522').then((m) => m.evento('login_start', { method: 'google' }));
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: voltaPara() } });
  if (error) erro(error);
}
export async function entrarEmail(email) {
  lembrarDestino(rotaAtual());
  import('./metrica.js?v=202612141522').then((m) => m.evento('login_start', { method: 'email' }));
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: voltaPara() } });
  if (error) { erro(error); return false; }
  return true;
}
export async function usuario() { const { data } = await sb.auth.getSession(); return data.session?.user || null; }
export async function sair() { await sb.auth.signOut(); }
export const nomeDoUsuario = (u) => u?.user_metadata?.full_name || u?.user_metadata?.name || (u?.email || '').split('@')[0];
export const fotoDoUsuario = (u) => u?.user_metadata?.avatar_url || u?.user_metadata?.picture || '';

// ---------- ícones (traço simples) ----------
export const IC = {
  tesoura: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/></svg>',
  navalha: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17 15 5l4 4-9 9H5z"/><path d="M10 18l3 3M15 5l2-2 4 4-2 2"/></svg>',
  brilho: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
  check: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  ok: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color:var(--gold)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  google: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 12h8"/></svg>',
  mail: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  wa: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 .8c-.3 1.3-1.2 2-2.5 1.8-3-.6-5.6-3.2-6.2-6.2C7.6 7.9 8.4 7 9.6 6.8l.8 2z"/></svg>',
  lock: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color:var(--gold)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  pente: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v4H3z"/><path d="M5 11v7M8 11v7M11 11v7M14 11v7M17 11v7M20 11v5"/></svg>',
  pincel: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4l6 6-8 8-6-6z"/><path d="M6 12l-2 2c-1.5 1.5-1 4 1 6 1.2-1.6 3.4-1.4 4-3"/><path d="M17 7l3-3"/></svg>',
  sobrancelha: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11c4-5 11-5.5 18-1"/><path d="M5 16c2.5-2 5-2.6 7.5-2.6S17 14 19 16"/><circle cx="12" cy="16.5" r="1.2"/></svg>',
  cilios: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 13c3-4 6.5-6 10-6s7 2 10 6c-3 3-6.5 5-10 5s-7-2-10-5z"/><circle cx="12" cy="12.5" r="2.8"/><path d="M12 7V4M7 8.2 5.5 5.6M17 8.2l1.5-2.6M3.6 10.6 1.5 9M20.4 10.6 22.5 9"/></svg>',
  secador: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h10a4.5 4.5 0 0 1 0 9H3z"/><circle cx="7" cy="9.5" r="1.6"/><path d="M8 14l-1 7h3l1.2-7"/><path d="M19 7h3M19 10h2.5M19 13h3"/></svg>',
  cachos: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12.5a1.5 1.5 0 1 1 1.5-1.5 3.5 3.5 0 1 1-3.5 3.5 5.5 5.5 0 1 1 5.5-5.5A7.5 7.5 0 1 1 8 16"/></svg>',
  unhas: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="10" width="11" height="11" rx="2.5"/><path d="M9.5 10V7h5v3"/><path d="M10.5 7V3h3v4"/><path d="M9.5 14h5"/></svg>',
  gota: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.8 6 11a6 6 0 0 1-12 0c0-4.2 6-11 6-11z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/></svg>',
  maquiagem: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 21h7v-9h-7z"/><path d="M8.5 12V8.5L15.5 4v8"/><path d="M8.5 15h7"/></svg>',
  raio: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color:var(--gold)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>'
};

export const PERMS = [
  ['agenda_todos', 'Ver a agenda de todos'], ['editar_agenda', 'Criar e remarcar horários'],
  ['clientes', 'Ver e cadastrar clientes'], ['servicos', 'Editar serviços e preços'],
  ['personalizar', 'Personalizar a barbearia'], ['equipe', 'Gerenciar equipe'],
  ['caixa', 'Ver o caixa'], ['relatorios', 'Ver relatórios e exportar dados'], ['whatsapp', 'Mandar mensagem no WhatsApp']
];
export const PAPEIS = { dono: 'Dono', admin: 'Administrador', barbeiro: 'Barbeiro', recepcao: 'Recepção' };
// Nome do papel "quem atende" conforme o tipo de negócio (o valor interno continua 'barbeiro')
const PRO_CENA = { barbearia: 'Barbeiro', salao: 'Cabeleireiro(a)', unhas: 'Manicure', estetica: 'Esteticista' };
export const nomePapel = (p, cena) => (p === 'barbeiro' ? PRO_CENA[cena] || 'Profissional' : PAPEIS[p] || p);
// Nome que aparece para a pessoa: a função personalizada, se houver, ou o papel
export const funcaoDe = (m, cena) => (m?.funcao && m.papel !== 'dono' ? m.funcao : nomePapel(m?.papel, cena));
// Plano único "Completo": tudo liberado, até 10 profissionais (+ adicional por profissional)
export const PRECOS = { BR: { mes: 59, tri: 139, extra: 5 }, US: { mes: 29, tri: 69, extra: 5 } };
export const LIMITE_PROFS = 10;
const PLANO = { nome: 'Completo', get preco() { return PRECOS[REG.pais].mes; }, get tri() { return PRECOS[REG.pais].tri; }, limite: 'Até 10 profissionais' };
// os dois nomes antigos apontam para o mesmo plano (contas criadas antes da mudança)
export const PLANOS = { profissional: PLANO, essencial: PLANO };
export const ehPro = (b) => !!b;
export const FUNCOES = {
  todas: ['Link de agendamento próprio', 'Agenda da equipe', 'Permissões por cargo', 'Caixa e comissões', 'Clientes e aniversários', 'Suas cores e galeria',
    'Aviso de clientes que pararam de agendar', 'Cartão fidelidade', 'Relatórios completos e exportação']
};
export const DIAS_TESTE = 7;
// links de pagamento da Kiwify (cole aqui o link do checkout de cada plano)
export const CHECKOUT = {
  BR: { mes: 'https://pay.kiwify.com.br/Erc8g1e', tri: 'https://pay.kiwify.com.br/rhG04tM' },
  US: { mes: 'https://pay.kiwify.com/pc13Z91', tri: 'https://pay.kiwify.com/9pPtuhR' }
};
// linkPagar() = mensal; linkPagar(null, 'tri') = 3 meses
export const linkPagar = (_plano, periodo = 'mes') => (CHECKOUT[REG.pais] || CHECKOUT.BR)[periodo] || '';

export const ICONES = [['tesoura', 'Tesoura'], ['navalha', 'Navalha'], ['pente', 'Pente'], ['secador', 'Secador'], ['pincel', 'Pincel (cor)'],
  ['cachos', 'Cachos'], ['gota', 'Gota (tratamento)'], ['sobrancelha', 'Sobrancelha'], ['cilios', 'Cílios'], ['unhas', 'Unhas'],
  ['maquiagem', 'Maquiagem'], ['brilho', 'Brilho']];
export const CATEGORIAS = ['Cabelo', 'Barba', 'Química e cor', 'Tratamentos', 'Sobrancelha', 'Cílios', 'Unhas', 'Limpeza de pele', 'Estética', 'Outros'];
// Lista pronta: [nome, minutos, ícone]
export const CATALOGO = {
  'Cabelo': [['Corte masculino', 45, 'tesoura'], ['Corte feminino', 60, 'tesoura'], ['Corte infantil', 30, 'tesoura'], ['Escova', 45, 'secador'], ['Penteado', 60, 'pente'], ['Lavagem', 20, 'gota']],
  'Barba': [['Barba', 30, 'navalha'], ['Corte + Barba', 75, 'navalha'], ['Pigmentação de barba', 40, 'pincel'], ['Pezinho', 15, 'navalha']],
  'Química e cor': [['Pintura / coloração', 120, 'pincel'], ['Luzes / mechas', 180, 'pincel'], ['Platinado', 180, 'pincel'], ['Progressiva', 180, 'secador'], ['Selagem', 120, 'secador'], ['Permanente', 150, 'cachos'], ['Relaxamento', 120, 'pente']],
  'Tratamentos': [['Hidratação', 45, 'gota'], ['Nutrição', 60, 'gota'], ['Reconstrução', 60, 'gota'], ['Cronograma capilar', 60, 'gota'], ['Finalização de cachos', 60, 'cachos'], ['Corte para cachos', 90, 'cachos']],
  'Sobrancelha': [['Design de sobrancelha', 30, 'sobrancelha'], ['Ajuste de sobrancelha', 15, 'sobrancelha'], ['Sobrancelha com henna', 45, 'sobrancelha'], ['Brow lamination', 60, 'sobrancelha'], ['Micropigmentação', 120, 'pincel']],
  'Cílios': [['Extensão de cílios', 120, 'cilios'], ['Manutenção de cílios', 60, 'cilios'], ['Lash lifting', 60, 'cilios'], ['Remoção de cílios', 30, 'cilios']],
  'Unhas': [['Manicure', 45, 'unhas'], ['Pedicure', 45, 'unhas'], ['Mão e pé', 90, 'unhas'], ['Esmaltação em gel', 60, 'unhas'], ['Alongamento de unhas', 150, 'unhas'], ['Manutenção do alongamento', 90, 'unhas'], ['Spa dos pés', 60, 'gota']],
  'Limpeza de pele': [['Limpeza de pele', 60, 'gota'], ['Limpeza de pele profunda', 90, 'gota'], ['Peeling', 45, 'brilho'], ['Hidratação facial', 45, 'gota'], ['Máscara facial', 30, 'brilho']],
  'Estética': [['Maquiagem', 60, 'maquiagem'], ['Depilação', 30, 'brilho'], ['Dia da noiva', 240, 'brilho']]
};

// ---------- tema claro / escuro ----------
const TEMA = 'horah_tema';
export function temaAtual() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
export function aplicarTema(t) {
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#F7F4EE' : '#0B0B0C';
}
export function iniciarTema() {
  let t = null; try { t = localStorage.getItem(TEMA); } catch (_) {}
  if (!t) t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  aplicarTema(t);
}
const SOL = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const LUA = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
export function botaoTema(soTema = false) {
  const claro = temaAtual() === 'light';
  const b = `<button class="theme-btn" data-tema aria-label="${claro ? 'Usar tema escuro' : 'Usar tema claro'}" title="${claro ? 'Tema escuro' : 'Tema claro'}">${claro ? LUA : SOL}</button>`;
  return soTema ? b : `<span style="display:inline-flex;align-items:center;gap:6px">${botaoIdioma()}${b}</span>`;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-tema]'); if (!b) return;
  const novo = temaAtual() === 'light' ? 'dark' : 'light';
  aplicarTema(novo); try { localStorage.setItem(TEMA, novo); } catch (_) {}
  document.querySelectorAll('[data-tema]').forEach((x) => { x.outerHTML = botaoTema(true); });
});

// ---------- figuras 3D flutuando no fundo ----------
const FIG_ICONES = ['tesoura', 'pente', 'secador', 'navalha', 'unhas', 'cilios', 'pincel', 'cachos', 'sobrancelha', 'maquiagem', 'gota', 'brilho'];
export function figuras(qtd = 9) {
  const r = (a, b) => a + Math.random() * (b - a);
  const lista = [...Array(qtd)].map((_, i) => {
    const ic = FIG_ICONES[i % FIG_ICONES.length];
    return `<div class="fig" style="left:${r(2, 92).toFixed(1)}%;top:${r(4, 90).toFixed(1)}%;--d:${r(16, 30).toFixed(1)}s;--dl:-${r(0, 20).toFixed(1)}s;--sd:${r(12, 26).toFixed(1)}s;--s:${Math.round(r(30, 64))}px">${IC[ic]}</div>`;
  }).join('');
  return `<div class="figs" aria-hidden="true"><div class="orb" style="width:340px;height:340px;left:-80px;top:10%;background:var(--gold)"></div><div class="orb" style="width:280px;height:280px;right:-60px;bottom:8%;background:var(--gold2);animation-delay:-9s"></div><div class="layer">${lista}</div></div>`;
}
document.addEventListener('pointermove', (ev) => {
  const l = document.querySelector('.figs .layer'); if (l) {
    l.style.setProperty('--px', ((ev.clientX / innerWidth - 0.5) * -24).toFixed(1) + 'px');
    l.style.setProperty('--py', ((ev.clientY / innerHeight - 0.5) * -24).toFixed(1) + 'px');
  }
  // cartões 3D seguem o mouse, com brilho
  const t = ev.target.closest && ev.target.closest('.tilt');
  if (t) {
    const b = t.getBoundingClientRect();
    const x = (ev.clientX - b.left) / b.width, y = (ev.clientY - b.top) / b.height;
    t.style.setProperty('--ry', ((x - 0.5) * 16).toFixed(1) + 'deg');
    t.style.setProperty('--rx', ((0.5 - y) * 12).toFixed(1) + 'deg');
    t.style.setProperty('--gx', (x * 100).toFixed(0) + '%');
    t.style.setProperty('--gy', (y * 100).toFixed(0) + '%');
  }
}, { passive: true });

// ---------- comemoração (confete dourado com figuras) ----------
export function celebrar() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cores = ['#C9A45C', '#E2C27E', '#F4EFE6', '#8C6B2A'];
  const icones = ['tesoura', 'pente', 'secador', 'brilho', 'unhas', 'cilios'];
  for (let i = 0; i < 46; i++) {
    const el = document.createElement('div');
    el.className = 'confete';
    const fig = i < 8;
    el.style.left = Math.random() * 100 + 'vw';
    el.style.color = cores[i % cores.length];
    if (fig) { el.innerHTML = IC[icones[i % icones.length]]; el.style.width = el.style.height = '26px'; }
    else { const s = 6 + Math.random() * 8; el.style.width = s + 'px'; el.style.height = s * (Math.random() > .5 ? 1 : .45) + 'px'; el.style.background = el.style.color; el.style.borderRadius = Math.random() > .5 ? '50%' : '2px'; }
    document.body.appendChild(el);
    const dx = (Math.random() - .5) * 220, dur = 1800 + Math.random() * 1600;
    el.animate([
      { transform: 'translate3d(0,0,0) rotateX(0) rotateY(0)', opacity: 1 },
      { transform: `translate3d(${dx}px,${innerHeight + 60}px,0) rotateX(${720 + Math.random() * 720}deg) rotateY(${360 + Math.random() * 540}deg)`, opacity: .9 }
    ], { duration: dur, delay: Math.random() * 350, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' }).onfinish = () => el.remove();
  }
}

// ---------- números que sobem contando ----------
export function contar(raiz = document) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tb = document.getElementById('tab'); if (tb && !tb.classList.contains('anim')) return;
  raiz.querySelectorAll('[data-contar]').forEach((el) => {
    const txt = el.textContent.trim(), us = REG.pais === 'US';
    const m = us ? txt.match(/^(-?\$)?([\d,]+)(\.\d+)?$/) : txt.match(/^(-?R\$\s?)?([\d.]+)(,\d+)?$/);
    if (!m) return;
    const alvo = Number(m[2].replace(/[.,]/g, '')), pre = m[1] || '';
    if (!alvo) return;
    const t0 = performance.now(), dur = 900;
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / dur), v = Math.round(alvo * (1 - Math.pow(1 - p, 3)));
      el.textContent = pre + v.toLocaleString(us ? 'en-US' : 'pt-BR') + (p === 1 && m[3] ? m[3] : '');
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}

// ---------- cor da marca de cada barbearia ----------
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const misturar = (c, alvo, t) => c.map((v, i) => v + (alvo[i] - v) * t);
const luz = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
export const CORES_MARCA = ['#C9A45C', '#D4AF37', '#E8664A', '#E25C8A', '#B07CE8', '#4F8CF7', '#2FB5A5', '#5FB04F', '#F2F2F2'];
export function aplicarMarca(hex) {
  const r = document.documentElement;
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex) || hex.toUpperCase() === '#C9A45C') { r.removeAttribute('data-marca'); return; }
  let c = hexRgb(hex);
  const fundoEsc = [11, 11, 12], fundoCl = [247, 244, 238];
  let d = c; for (let i = 0; i < 8 && contraste(d, fundoEsc) < 4.5; i++) d = misturar(d, [255, 255, 255], .15);   // legível no escuro
  let l = c; for (let i = 0; i < 8 && contraste(l, fundoCl) < 4.5; i++) l = misturar(l, [0, 0, 0], .15);         // legível no claro
  const tinta = (x) => (contraste(x, [11, 11, 12]) >= contraste(x, [255, 255, 255]) ? '#0B0B0C' : '#FFFFFF');
  const s = r.style;
  s.setProperty('--m-d', rgbHex(d)); s.setProperty('--m-d2', rgbHex(misturar(d, [255, 255, 255], .25)));
  s.setProperty('--m-l', rgbHex(l)); s.setProperty('--m-l2', rgbHex(misturar(l, [0, 0, 0], .2)));
  s.setProperty('--m-bg', `rgba(${d.map(Math.round).join(',')},.14)`); s.setProperty('--m-bgl', `rgba(${l.map(Math.round).join(',')},.12)`);
  s.setProperty('--m-ink', tinta(d)); s.setProperty('--m-inkl', tinta(l));
  r.setAttribute('data-marca', '');
}
export function temaSalvo() { try { return localStorage.getItem(TEMA); } catch (_) { return null; } }

export const VERSAO = '202612141522';
