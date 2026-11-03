# Chemato

Marketplace source files for the Chemato B2B chemical platform.

Database schema additions and safe rollout notes are in [DATABASE_OPTIMIZATION.md](DATABASE_OPTIMIZATION.md).

## Product sitemap on Vercel

The dynamic sitemap at `/api/sitemap` lists public pages and every active product, so newly published products can be discovered without manually editing `sitemap.xml`. Configure these Vercel Environment Variables for the deployment:

- `SUPABASE_URL`: the Supabase project URL
- `SUPABASE_ANON_KEY`: the project's public anon key (never use the `service_role` key)

The function reads only product IDs with `status = active` through the public Supabase REST API. After setting the variables, redeploy and verify that `/api/sitemap` returns XML.