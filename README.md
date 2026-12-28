# RetrouveMoi

Plateforme web mobile-first de badges QR anti-perte avec preuve photo et mise en relation respectueuse de la vie privée.

## Espace propriétaire

L'inscription et la connexion utilisent Supabase Auth. Les mots de passe restent gérés par Supabase et ne sont pas enregistrés dans la base applicative.

1. Renseigner `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` et `NEXT_PUBLIC_SITE_URL` dans `.env`. En local, l'URL du site est `http://127.0.0.1:3000`.
2. Dans Supabase Auth, activer le fournisseur e-mail et ajouter `http://127.0.0.1:3000/auth/callback` aux URL de redirection autorisées. Ajouter également l'URL de production au déploiement.
3. Appliquer les migrations avec `npx prisma migrate deploy`, notamment avant de déployer les contrôles anti-abus Finder.

Pour Vercel, configurer `DATABASE_URL` avec la chaîne Supabase **Transaction pooler** (port `6543`) et garder le pool Prisma de l'application à une connexion par instance. Pour les migrations CLI, `DIRECT_URL` peut contenir la connexion directe ou une connexion de session; Prisma utilise `DIRECT_URL` en priorité dans `prisma7.config.ts`.

Utiliser uniquement la clé publique/anon de Supabase dans `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Ne jamais exposer une clé `service_role`.

Pour les signalements Finder, ajouter `SUPABASE_SERVICE_ROLE_KEY` comme variable secrète côté serveur (jamais avec un préfixe `NEXT_PUBLIC_`) et créer dans Supabase Storage un bucket privé nommé `finder-reports`. Les photos sont limitées à 3 Mo; seul le propriétaire authentifié reçoit un lien temporaire pour les consulter. Ne rendez pas ce bucket public.

Chaque inscription crée un espace propriétaire et un tenant associé. Le Super Admin prépare et attribue les packs; le propriétaire active ensuite tout un pack en scannant l'un de ses QR et en saisissant le code secret fourni avec le pack. Le code doit être généré et son hash bcrypt enregistré dans `packs.secret_hash`.

Les QR actifs ouvrent le formulaire public de signalement. Ce formulaire accepte aussi les QR de packs non activés, afin qu'un objet égaré avant activation puisse quand même être signalé.

Après activation, le propriétaire doit assigner chaque QR actif à un type d'objet et à un détail secret. Il consulte les signalements et leurs photos privées, puis peut les confirmer ou les refuser. Un refus supprime le contenu et la photo; trois refus sur un même numéro le bannissent. Les adresses IP de signalement sont stockées sous forme de HMAC et limitées à 100 signalements par heure.

Après un signalement, le Finder reçoit une page de conversation privée accessible sur le même appareil pendant 30 jours. Le propriétaire répond depuis son espace et peut choisir d'y partager son numéro. Aucune notification e-mail/SMS automatique n'est envoyée tant qu'un fournisseur d'envoi n'est pas configuré; les nouveaux signalements et messages sont consultables dans le tableau de bord.

## Administration globale

La route `/administration` est réservée aux profils dont le rôle est `SUPER_ADMIN`. Pour promouvoir le compte autorisé sans modifier directement la base:

1. Dans Vercel Production, ajoute `SUPER_ADMIN_BOOTSTRAP_EMAIL` avec l'adresse confirmée du compte qui doit devenir administrateur.
2. Génère un secret aléatoire dans un terminal Node avec `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` et ajoute-le comme variable secrète `SUPER_ADMIN_BOOTSTRAP_TOKEN`. Ne le mets jamais dans le code.
3. Redéploie, connecte-toi avec le compte autorisé, puis ouvre `/administration/initialiser` et saisis le secret.
4. Après la confirmation, supprime les deux variables d'amorçage de Vercel et redéploie. Le compte autorisé ne peut être promu qu'une fois; le verrou transactionnel empêche les soumissions simultanées.

Le tableau de bord affiche les tenants liés à un utilisateur `TENANT_ADMIN` comme clients B2B. Il permet de consulter les indicateurs globaux, inviter un nouveau contact professionnel, modifier le plan/statut d'abonnement et vérifier les paiements des commandes. Une invitation crée un tenant suspendu en attente d'activation; son contact reçoit un lien Supabase Auth et accède à `/espace-client`, où il peut définir son mot de passe et consulter les indicateurs et commandes de son tenant. L'activation d'un abonnement active l'accès du tenant; les autres statuts le suspendent. Les invitations nécessitent `SUPABASE_SERVICE_ROLE_KEY` côté serveur, une URL `NEXT_PUBLIC_SITE_URL` valide et l'URL `/auth/callback` autorisée dans les paramètres Supabase Auth.
