import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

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
  t.textContent = msg; t.className = 'on' + (bad ? ' bad' : '');
  clearTimeout(toastT); toastT = setTimeout(() => (t.className = ''), 3800);
}
export function erro(err) {
  console.error(err);
  const m = err?.message || String(err);
  toast(traduz(m), true);
}
function traduz(m) {
  if (/duplicate key.*slug/i.test(m)) return 'Esse link já está em uso. Escolha outro.';
  if (/duplicate key.*email/i.test(m)) return 'Essa pessoa já está na equipe.';
  if (/row-level security|permission denied/i.test(m)) return 'Seu papel não tem permissão para isso.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão. Verifique a internet.';
  return m;
}

export const money = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const pad = (n) => String(n).padStart(2, '0');
export const hhmm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
export const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WDL = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const MO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const dataLonga = (d) => WDL[d.getDay()] + ', ' + d.getDate() + ' de ' + MO[d.getMonth()];
export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const sameDay = (a, b) => a.toDateString() === b.toDateString();
export const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const iniciais = (nome) => String(nome || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
export const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export const soDigitos = (s) => String(s || '').replace(/\D/g, '');
export function waLink(telefone, texto) {
  let n = soDigitos(telefone);
  if (n.length >= 10 && n.length <= 11) n = '55' + n;
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(texto);
}
export function mascaraTel(v) {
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
const voltaPara = () => location.origin + location.pathname;

export async function entrarGoogle() {
  lembrarDestino(location.hash || '#/');
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: voltaPara() } });
  if (error) erro(error);
}
export async function entrarEmail(email) {
  lembrarDestino(location.hash || '#/');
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
  ok: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C9A45C" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  google: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 12h8"/></svg>',
  mail: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  wa: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 .8c-.3 1.3-1.2 2-2.5 1.8-3-.6-5.6-3.2-6.2-6.2C7.6 7.9 8.4 7 9.6 6.8l.8 2z"/></svg>',
  lock: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C9A45C" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  raio: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C9A45C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>'
};

export const PERMS = [
  ['agenda_todos', 'Ver a agenda de todos'], ['editar_agenda', 'Criar e remarcar horários'],
  ['clientes', 'Ver e cadastrar clientes'], ['servicos', 'Editar serviços e preços'],
  ['personalizar', 'Personalizar a barbearia'], ['equipe', 'Gerenciar equipe'],
  ['caixa', 'Ver o caixa'], ['whatsapp', 'Mandar mensagem no WhatsApp']
];
export const PAPEIS = { dono: 'Dono', admin: 'Administrador', barbeiro: 'Barbeiro', recepcao: 'Recepção' };
export const PLANOS = {
  essencial: { nome: 'Essencial', preco: 79, limite: 'Até 6 profissionais' },
  profissional: { nome: 'Profissional', preco: 99, limite: '7 ou mais profissionais' }
};
export const DIAS_TESTE = 14;
