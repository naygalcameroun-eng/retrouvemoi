# RetrouveMoi

Plateforme web mobile-first de badges QR anti-perte avec preuve photo et mise en relation respectueuse de la vie privée.

## Espace propriétaire

L'inscription et la connexion utilisent Supabase Auth. Les mots de passe restent gérés par Supabase et ne sont pas enregistrés dans la base applicative.

1. Renseigner `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` et `NEXT_PUBLIC_SITE_URL` dans `.env`. En local, l'URL du site est `http://127.0.0.1:3000`.
2. Dans Supabase Auth, activer le fournisseur e-mail et ajouter `http://127.0.0.1:3000/auth/callback` aux URL de redirection autorisées. Ajouter également l'URL de production au déploiement.
3. Appliquer les migrations avec `npx prisma migrate deploy`.

Utiliser uniquement la clé publique/anon de Supabase dans `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Ne jamais exposer une clé `service_role`.

Pour les signalements Finder, ajouter `SUPABASE_SERVICE_ROLE_KEY` comme variable secrète côté serveur (jamais avec un préfixe `NEXT_PUBLIC_`) et créer dans Supabase Storage un bucket privé nommé `finder-reports`. Les photos sont limitées à 3 Mo; seul le propriétaire authentifié reçoit un lien temporaire pour les consulter. Ne rendez pas ce bucket public.

Chaque inscription crée un espace propriétaire et un tenant associé. Le Super Admin prépare et attribue les packs; le propriétaire active ensuite tout un pack en scannant l'un de ses QR et en saisissant le code secret fourni avec le pack. Le code doit être généré et son hash bcrypt enregistré dans `packs.secret_hash`.

Les QR actifs ouvrent le formulaire public de signalement. Ce formulaire accepte aussi les QR de packs non activés, afin qu'un objet égaré avant activation puisse quand même être signalé.
