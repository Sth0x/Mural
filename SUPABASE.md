# Configurar Supabase (grátis)

1. Crie um projeto gratuito em **supabase.com**.
2. **Authentication → Providers → Anonymous Sign-Ins**: ative.
3. **SQL Editor → New query**: cole `supabase/schema.sql` e rode (pode reexecutar sem apagar dados).
4. Ainda no **SQL Editor**, defina a senha mestre (mínimo 8 caracteres):

```sql
select public.set_master_password('SUA_SENHA_MESTRE');
```

Para trocar a senha depois, rode o mesmo comando com a nova senha.

5. **Project Settings → API**: copie *Project URL* e a chave *publishable/anon* para `.env.local` (modelo em `.env.example`) e reinicie `npm run dev`.

A senha fica apenas como hash bcrypt no banco; nunca aparece no código do site. O acesso é lembrado por navegador por 30 dias e liberado também para quem já entrou.
