// HoraH · recebe os avisos (webhooks) da Kiwify e libera ou pausa a barbearia.
// A Kiwify manda ?signature=<HMAC-SHA1 do corpo, com o token do webhook>.
// O token fica no segredo KIWIFY_TOKEN (Edge Functions → Secrets), nunca no código.
import { createClient } from 'npm:@supabase/supabase-js@2';

async function hmacSha1Hex(chave: string, corpo: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(chave), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(corpo));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('HoraH · webhook da Kiwify ativo', { status: 200 });
  const corpo = await req.text();
  const assinatura = (new URL(req.url).searchParams.get('signature') || '').toLowerCase();
  const token = Deno.env.get('KIWIFY_TOKEN') || '';
  const valido = !!token && !!assinatura && iguais(await hmacSha1Hex(token, corpo), assinatura);

  let payload: unknown;
  try { payload = JSON.parse(corpo); } catch { return new Response('JSON inválido', { status: 400 }); }

  let chave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!chave) { try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); chave = k.default || Object.values(k)[0] || ''; } catch { /* sem chave */ } }
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, chave as string, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc('kiwify_receber', { p_payload: payload, p_valido: valido });
  if (error) return new Response(JSON.stringify({ ok: false, erro: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify({ ok: true, valido, resultado: data }), { headers: { 'content-type': 'application/json' } });
});
