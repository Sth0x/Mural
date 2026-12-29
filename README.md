# Mural

Quadro privado para você e seus amigos: fotos, textos, checklists e respostas, protegido por senha mestre. Sem salas e sem cadastro.

## Local

```bash
npm install
# copie .env.example para .env.local e preencha URL/chave do Supabase
npm run dev
```

Configuração do banco e da senha mestre: `SUPABASE.md`.

## GitHub (grátis)

1. Crie um repositório em **github.com** (público ou privado). `.env.local` está no `.gitignore` e não sobe.
2. Na pasta do projeto:

```bash
git init
git add .
git commit -m "Mural"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/SEU-REPO.git
git push -u origin main
```

## Deploy grátis

1. Na **Vercel** (ou **Netlify**), entre com o GitHub → **Add New Project** → importe o repositório.
2. Em *Environment Variables*, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (os mesmos de `.env.local`).
3. Clique em **Deploy**. A cada `git push`, o site atualiza sozinho.
4. Compartilhe a URL `*.vercel.app` e a senha mestre só com seus amigos.

A senha mestre fica somente no Supabase, nunca no repositório.
