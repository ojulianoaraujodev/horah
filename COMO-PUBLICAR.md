# HoraH: como publicar e configurar

## 1. Publicar no GitHub Pages
1. Em github.com, crie um repositório **público** chamado `horah` na conta `ojulianoaraujodev`.
2. Clique em **uploading an existing file** e arraste **tudo que está dentro desta pasta**: `index.html`, a pasta `css` e a pasta `js`.
3. Clique em **Commit changes**.
4. Vá em **Settings → Pages**. Em "Branch", escolha **main** e **/ (root)** e clique em **Save**.
5. Em 1 ou 2 minutos o site fica no ar em: `https://ojulianoaraujodev.github.io/horah/`

## 2. Avisar o Supabase do endereço do site
No Supabase: **Authentication → URL Configuration**
- **Site URL:** `https://ojulianoaraujodev.github.io/horah/`
- **Redirect URLs:** adicione `https://ojulianoaraujodev.github.io/horah/`

Sem isso, o login por e-mail e pelo Google não volta para o site.

## 3. Testar (já funciona com o login por e-mail)
1. Abra o site e clique em **Começar teste grátis**.
2. Entre com o seu e-mail, abra o link que chegar **no mesmo aparelho e navegador**, e crie a sua barbearia.
3. No painel, em **Personalização**, cadastre serviços, preços e horários.
4. Em **Equipe e permissões**, marque quem **Atende** e convide os barbeiros pelo e-mail deles.
5. Copie o **Link dos clientes** (fica no menu do painel) e teste um agendamento como cliente.

O envio de e-mail gratuito do Supabase tem limite de poucos e-mails por hora. Serve para testes; para uso real, o login principal é o Google.

## 4. Ligar o login com Google
1. Acesse **console.cloud.google.com** e crie um projeto chamado "HoraH".
2. **APIs e serviços → Tela de consentimento OAuth:** escolha **Externo**, coloque o nome **HoraH** e o seu e-mail, e salve.
3. **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth:**
   - Tipo: **Aplicativo da Web**
   - URIs de redirecionamento autorizados: `https://hxwrjauganrgqanaognk.supabase.co/auth/v1/callback`
4. Copie o **ID do cliente** e a **Chave secreta do cliente**.
5. No Supabase: **Authentication → Sign In / Providers → Google**. Ative, cole os dois valores e salve.

A chave secreta do Google vai **só** no Supabase. Não coloque em nenhum arquivo do site.

## O que ainda não está nesta versão
- Cobrança automática do plano: hoje o teste de 14 dias termina e a agenda online pausa. A ativação é feita pela HoraH no banco (`assinatura_ativa = true`).
- Código de verificação extra para o Dono.
- Arrastar horários na agenda pelo celular (no computador funciona).
