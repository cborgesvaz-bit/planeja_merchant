# Planeja Merchant

App em um único arquivo: `index.html` (React + Babel standalone via CDN, Supabase JS).
Não há build — o `index.html` é o que vai para produção.

## Rodar local

```bash
npm install
npm run dev     # Vite serve o index.html em http://localhost:5173
```

## Segurança

- **Login**: Supabase Auth (e-mail/senha). Nenhuma senha fica no front nem no `pm_data`.
- **Papel** (admin/editor/viewer): lido de `app_metadata.role` do JWT, gravável só pelo `service_role`.
  O "Gerenciar Usuários" é só um cadastro informativo — **não concede permissão**.
- **Chave do Supabase** no HTML é a *publishable* (pública por design). A proteção real é o RLS.
- `canEdit` / `isAdmin` são checagens de UI; a regra que vale é a policy no Postgres.

Atribuir papel (SQL Editor, que já roda como `service_role`):

```sql
update auth.users
set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'::jsonb
where email = 'email@exemplo.com';
```

## SQL

- `sql/rls.sql` — RLS das tabelas principais (qualquer usuário autenticado).
- `sql/one_on_ones.sql` — tabela de 1:1, visível só para o autor.

## Pendências conhecidas

- Babel standalone compila no navegador (sem build). Migrar para Vite exigiria voltar a ter `src/`.
- `saveTasks` faz upsert de todas as tarefas do time a cada alteração; com edição simultânea pode haver corrida.
