# RetrouveMoi

Plateforme web mobile-first de badges QR anti-perte avec preuve photo et mise en relation respectueuse de la vie privée.

## Espace propriétaire

L'inscription et la connexion utilisent Supabase Auth. Les mots de passe restent gérés par Supabase et ne sont pas enregistrés dans la base applicative.

1. Renseigner `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` et `NEXT_PUBLIC_SITE_URL` dans `.env`. En local, l'URL du site est `http://127.0.0.1:3000`.
2. Dans Supabase Auth, activer le fournisseur e-mail et ajouter `http://127.0.0.1:3000/auth/callback` aux URL de redirection autorisées. Ajouter également l'URL de production au déploiement.
3. Appliquer les migrations avec `npx prisma migrate deploy`.

Utiliser uniquement la clé publique/anon de Supabase dans `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Ne jamais exposer une clé `service_role`.

Chaque inscription crée un espace propriétaire et un tenant associé. La création et l'activation des packs et QR restent réservées au Super Admin.
