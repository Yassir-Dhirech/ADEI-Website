# Séparation des accès PostgreSQL

Le serveur utilise `DATABASE_URL`. En production, le CLI Sequelize exige `MIGRATION_DATABASE_URL` et refuse de réutiliser `DATABASE_URL`. En développement, il conserve le fallback pour faciliter la configuration locale. Les tests utilisent leur configuration de test. La variable dédiée aux migrations ne doit pas être ajoutée à l’environnement du backend public.

## Audit

Depuis `server`, avec les variables appropriées dans un environnement sécurisé :

```powershell
npm run db:audit
npm run db:audit -- --migrations
```

La deuxième commande exige `MIGRATION_DATABASE_URL`. L’audit ouvre une transaction en lecture seule et consulte les métadonnées du schéma `public`. Il affiche les noms de rôles et de tables, les droits effectifs et les droits de propriété hérités. Il ne lit pas les données des étudiants. Les droits sur les fonctions, les autres schémas, les politiques RLS et les droits par défaut demandent une vérification complémentaire.

## Préparation sur une branche Neon de test

1. Faire une sauvegarde et créer une branche de test depuis la branche concernée. Vérifier que les URL ciblent cette branche.
2. Dans Neon, créer deux rôles de connexion, par exemple `adei_app` et `adei_migrator`. Vérifier leurs attributs et appartenances dans PostgreSQL avec l’audit. Un rôle créé dans la console peut recevoir des droits supplémentaires. Retirer les appartenances excessives uniquement après vérification.

   Dans Neon avec PostgreSQL 16 ou plus récent, un rôle créé par SQL par un rôle disposant de `CREATEROLE` peut apparaître dans `pg_auth_members` avec `admin_option = true`, mais `set_option = false` et `inherit_option = false`, accordé par `cloud_admin`. C’est l’adhésion administrative automatique du créateur : elle ne donne pas directement au rôle créateur les privilèges du nouveau rôle, mais lui permet d’en gérer les adhésions. Ce comportement n’est pas à lui seul une anomalie; le point essentiel est que `adei_app` ne reçoive aucune adhésion vers `adei_migrator`, et que `adei_db_owner` reste réservé à l’administration, jamais à la connexion runtime de l’application.
3. Avec un administrateur autorisé, examiner les propriétaires des tables, séquences et types existants. Le rôle de migration doit pouvoir modifier les objets existants. Les droits `GRANT` sur les tables ne transfèrent pas leur propriété. Préparer des transferts ciblés vers le rôle de migration pour les objets de l’application, en incluant les types et séquences concernés. Éviter de transférer tous les objets d’un compte administrateur.
4. Sur cette branche, accorder au rôle applicatif `CONNECT` sur la base, `USAGE` sur le schéma et les droits nécessaires sur les tables et séquences de l’application. Exemple à adapter aux noms réels et aux propriétaires :

```sql
GRANT CONNECT ON DATABASE nom_base TO adei_app;
GRANT USAGE ON SCHEMA public TO adei_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.users TO adei_app;
GRANT USAGE, SELECT ON SEQUENCE public.nom_sequence TO adei_app;
GRANT USAGE, CREATE ON SCHEMA public TO adei_migrator;
```

Répéter les autorisations pour les objets réellement utilisés. Le rôle applicatif ne doit pas posséder les objets ni hériter du rôle de migration. Vérifier aussi les droits accordés à `PUBLIC`. Pour les futurs objets, configurer `ALTER DEFAULT PRIVILEGES FOR ROLE adei_migrator` selon les besoins. Les droits par défaut concernent toutes les nouvelles tables du schéma. Si les métadonnées de migration reçoivent ces droits, les retirer explicitement avec `REVOKE ALL ON TABLE public."SequelizeMeta" FROM adei_app;`. Les droits par défaut s’appliquent aux objets créés par le rôle indiqué.

5. Tester les parcours du site avec le compte applicatif et les migrations avec le compte de migration. Vérifier que le compte applicatif ne peut pas créer ou modifier la structure des tables.
6. Après validation et accord explicite pour la production, configurer `DATABASE_URL` du backend avec le compte applicatif et `MIGRATION_DATABASE_URL` uniquement dans l’environnement de migration. Vérifier les deux URL et les droits avant de basculer. Conserver un accès administrateur sécurisé pour le retour arrière.

## Migrations de production avec GitHub Actions

Le workflow `.github/workflows/migrate-production.yml` applique les migrations uniquement après un lancement manuel depuis `main`. Il utilise l’environnement GitHub `production`, sérialise les exécutions et échoue si `MIGRATION_DATABASE_URL` est absente.

Avant son premier lancement, dans **GitHub → Settings → Environments** :

1. Créer l’environnement `production` et exiger l’approbation d’un mainteneur avant l’exécution.
2. Ajouter `MIGRATION_DATABASE_URL` comme secret de cet environnement. Sa valeur doit être l’URL directe Neon (sans `-pooler`), pour la branche `production`, la base `adei_db` et le rôle `adei_migrator`.
3. Dans **Actions → Production database migrations → Run workflow**, sélectionner la branche `main` et lancer le workflow. Vérifier que l’étape `Apply pending migrations` réussit.

Ne pas ajouter `MIGRATION_DATABASE_URL` aux variables Vercel de l’API publique, à `DATABASE_URL` ou aux secrets de dépôt partagés. Le mot de passe migrateur doit rester dans le secret de l’environnement GitHub `production`.

Ne jamais enregistrer les mots de passe ou les URL de connexion dans Git. Une migration de production échoue volontairement si la variable dédiée est absente. Confirmer sa présence et ses droits avant toute migration de production.

[Documentation PostgreSQL sur les droits](https://www.postgresql.org/docs/current/ddl-priv.html) et [les droits par défaut](https://www.postgresql.org/docs/current/sql-alterdefaultprivileges.html).
