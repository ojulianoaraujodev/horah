// HoraH · Barbearias na minha cidade (diretório público)
import { sb, e, mount, loading, botaoTema, figuras, aplicarMarca, definirPais, EN, REG, linkBarbearia, iniciais, tr } from './lib.js?v=202612141530';

const CHAVE = 'horah_cidade';
const D = { pais: 'BR', cidades: [], uf: '', cidade: '' };

export async function diretorio() {
  aplicarMarca(null);
  document.title = EN ? 'HoraH · Barbershops in my city' : 'HoraH · Barbearias na minha cidade';
  loading();
  try { Object.assign(D, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch (_) {}
  if (!D.pais || !['BR', 'US'].includes(D.pais)) D.pais = EN ? 'US' : 'BR';
  await carregarCidades();
  desenhar();
}

async function carregarCidades() {
  definirPais(D.pais);
  const { data, error } = await sb.rpc('diretorio_cidades', { p_pais: D.pais });
  D.cidades = error ? [] : data || [];
  if (D.uf && !D.cidades.some((c) => c.uf === D.uf)) { D.uf = ''; D.cidade = ''; }
  if (D.cidade && !D.cidades.some((c) => c.uf === D.uf && c.cidade.toLowerCase() === D.cidade.toLowerCase())) D.cidade = '';
}

function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify({ pais: D.pais, uf: D.uf, cidade: D.cidade })); } catch (_) {} }

function desenhar() {
  const ufs = [...new Set(D.cidades.map((c) => c.uf))];
  const cids = D.cidades.filter((c) => c.uf === D.uf);
  mount(`${figuras(6)}<div class="wrap" style="gap:22px;max-width:880px">
    <header class="row" style="justify-content:space-between">
      <a class="wordmark" href="#/">Hora<span>H</span></a>
      <div class="row" style="gap:8px">${botaoTema()}</div>
    </header>
    <section class="stack" style="gap:8px">
      <div class="eyebrow">Encontre e agende</div>
      <h1 style="font-size:clamp(28px,5vw,40px);line-height:1.1">Barbearias na minha cidade</h1>
      <p class="muted" style="margin:0;max-width:560px">Escolha onde você está para ver as barbearias e salões que agendam pela HoraH.</p>
    </section>
    <div class="card row" style="gap:12px;align-items:flex-end">
      <div class="field" style="flex:1 1 150px"><label for="dpais">País</label><select class="inp" id="dpais"><option value="BR" ${D.pais === 'BR' ? 'selected' : ''}>Brasil</option><option value="US" ${D.pais === 'US' ? 'selected' : ''}>Estados Unidos</option></select></div>
      <div class="field" style="flex:1 1 130px"><label for="duf">Estado</label><select class="inp" id="duf" ${ufs.length ? '' : 'disabled'}><option value="">${ufs.length ? 'Escolha' : 'Nenhum ainda'}</option>${ufs.map((u) => `<option ${D.uf === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
      <div class="field" style="flex:2 1 200px"><label for="dcid">Cidade</label><select class="inp" id="dcid" ${D.uf ? '' : 'disabled'}><option value="">Escolha a cidade</option>${cids.map((c) => `<option value="${e(c.cidade)}" ${D.cidade.toLowerCase() === c.cidade.toLowerCase() ? 'selected' : ''}>${e(c.cidade)} (${c.total})</option>`).join('')}</select></div>
    </div>
    <div id="dLista" class="stack" style="gap:12px"></div>
    <div class="card stack" style="gap:8px;align-items:flex-start">
      <div style="font-weight:600">Tem uma barbearia ou salão?</div>
      <div class="small muted">Cadastre grátis, receba agendamentos pelo seu link e apareça aqui para os clientes da sua cidade.</div>
      <a class="btn btn-sm btn-gold" href="#/planos">Conhecer a HoraH</a>
    </div>
    <footer class="small muted" style="text-align:center"><a href="#/">HoraH</a> · agendamento para barbearias e salões</footer>
  </div>`);
  $$('#dpais').onchange = async (ev) => { D.pais = ev.target.value; D.uf = ''; D.cidade = ''; salvar(); loading(); await carregarCidades(); desenhar(); };
  $$('#duf').onchange = (ev) => { D.uf = ev.target.value; D.cidade = ''; salvar(); desenhar(); };
  $$('#dcid').onchange = (ev) => { D.cidade = ev.target.value; salvar(); lista(); };
  lista();
}

async function lista() {
  const box = document.getElementById('dLista');
  if (!D.uf || !D.cidade) {
    box.innerHTML = D.cidades.length ? `<p class="muted" style="margin:0">Escolha o estado e a cidade.</p>`
      : `<div class="card"><p class="muted" style="margin:0">Ainda não há barbearias listadas neste país. Volte em breve!</p></div>`;
    return;
  }
  box.innerHTML = '<div class="loading" style="min-height:120px"><div class="spin"></div></div>';
  const { data, error } = await sb.rpc('diretorio_barbearias', { p_pais: D.pais, p_uf: D.uf, p_cidade: D.cidade });
  const itens = error ? [] : data || [];
  box.innerHTML = itens.length ? `<div class="small muted">${itens.length} ${itens.length === 1 ? 'opção' : 'opções'} em ${e(D.cidade)}/${e(D.uf)}</div>
    <div class="dir-grid stagger">${itens.map((b) => `<a class="dir-card tilt" href="${e(linkBarbearia(b.slug))}" style="--cor:${e(b.cor || '#C9A45C')}">
      <div class="dir-capa">${b.capa_url ? `<img src="${e(b.capa_url)}" alt="" loading="lazy">` : ''}<div class="dir-logo">${b.logo_url ? `<img src="${e(b.logo_url)}" alt="">` : e(iniciais(b.nome))}</div></div>
      <div class="dir-txt"><div class="dir-nm">${e(b.nome)}</div><div class="small muted">${e(b.bairro || b.endereco || '')}</div><span class="btn btn-sm btn-gold" style="margin-top:10px;align-self:flex-start">Agendar horário</span></div>
    </a>`).join('')}</div>`
    : `<div class="card"><p class="muted" style="margin:0">Nenhuma barbearia listada nessa cidade ainda.</p></div>`;
}

function $$(s) { return document.querySelector(s); }
