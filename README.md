# SONORA

**SONORA** est une plateforme musicale personnelle et communautaire : chaque utilisateur importe et organise sa propre bibliothèque, écoute sa musique avec un lecteur complet persistant, crée des playlists et partage sa passion avec la communauté. Une intégration Telegram réaliste permet de récupérer les fichiers reçus d'un bot.

> L'application n'est **pas une maquette** : base de données SQLite, authentification serveur, import audio réel avec extraction des métadonnées, streaming HTTP avec support Range, permissions strictes par utilisateur.

---

## Démarrage rapide

Prérequis : **Node.js 20+** (Node 22 recommandé) et npm.

```bash
npm install
npm run seed      # crée data/sonora.db + comptes de démo + morceaux d'exemple
npm run dev       # http://localhost:3000
```

### Comptes de démonstration (mot de passe : `demo1234`)

| Utilisateur | Rôle |
|---|---|
| `admin` | Administrateur (`/admin`) |
| `demo` | Utilisateur standard |
| `nova` | Utilisateur standard |
| `riffs` | Utilisateur standard |

Le seed génère 12 morceaux réels (WAV synthétisés), des pochettes, playlists, publications et interactions communautaires. Le seed est **idempotent** : relancer `npm run seed` n'écrase rien. Pour repartir de zéro : supprimez le dossier `data/` puis relancez le seed.

### Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement (http://localhost:3000) |
| `npm run build` / `npm start` | Build et serveur de production |
| `npm run typecheck` | Vérification TypeScript stricte |
| `npm run seed` | Initialisation de la base + données de démonstration |
| `npm run telegram:poll` | Worker Telegram (long-polling, voir plus bas) |
| `npm run smoke` | Tests de fumée end-to-end (serveur dev requis sur :3000) |

---

## Fonctionnalités

### Bibliothèque personnelle
- Import par glisser-déposer ou sélection multiple (MP3, FLAC, WAV, AAC, M4A, OGG selon les capacités d'analyse), barre de progression, gestion des erreurs, détection de doublons (empreinte SHA-256 du contenu).
- Extraction automatique des métadonnées (titre, artiste, album, durée) et de la pochette intégrée ; tout reste modifiable.
- Recherche, tri (titre / artiste / ajout), filtres par album et artiste, vue liste ou grille, favoris, suppression, édition.
- Catégories : tous, récemment ajoutés, récemment écoutés, favoris, albums, artistes, playlists.
- Quota de stockage par utilisateur (configurable dans le panneau admin).

### Lecteur audio
- Mini-lecteur fixe présent sur toutes les pages : lecture/pause, précédent/suivant, progression cliquable, volume, aléatoire, répétition (morceau/file), file d'attente consultable, pochette et titre/album.
- **La lecture continue entre les navigations** (moteur audio monté dans le layout applicatif, file d'attente persistée).
- Vue « en lecture » agrandie, intégration Media Session (contrôles système), comptage des écoutes.
- Interface mobile adaptée (mini-lecteur + vue plein écran).

### Playlists
- Création, édition (nom, description, pochette), ajout/suppression/réordonnancement des morceaux, suppression.
- Trois visibilités : **privée**, **publique**, **par lien** ; partage par lien (`/share/<slug>`), enregistrement d'une playlist publique dans sa bibliothèque.

### Communauté
- Profils publics : avatar, bio, date d'inscription, abonnés/abonnements, playlists publiques, publications.
- Abonnements (suivre / ne plus suivre), découverte d'utilisateurs aux goûts similaires.
- Publications (morceau, playlist, album, découverte) avec likes et commentaires.
- Fil communautaire centré musique : nouvelles playlists, partages, tendances.
- Signalements de contenu, traités dans le panneau admin.

### Recherche globale
- Résultats organisés par catégories : morceaux (bibliothèque + partages), albums, artistes, playlists, utilisateurs.

### Authentification et sécurité
- Inscription, connexion, déconnexion, mot de passe oublié (jeton), changement de mot de passe, édition de profil, suppression de compte (fichiers personnels purgés).
- Mots de passe hachés (bcrypt), sessions serveur avec cookies `httpOnly` (token haché SHA-256 côté base), expiration et révocation à la déconnexion.
- Validation Zod côté serveur, protection CSRF (vérification d'origine sur les mutations), limitation de débit sur les endpoints sensibles (connexion, inscription, réinitialisation).
- **Aucun fichier n'est servi directement** : l'audio, les pochettes et les avatars passent par des endpoints API qui vérifient la session et les permissions, avec support HTTP Range pour le seek. Bibliothèques strictement séparées par utilisateur.
- Middleware Next protégeant les routes applicatives.

### Panneau d'administration (`/admin`, réservé aux admins)
- Liste des utilisateurs (suspendre, réactiver, supprimer, réinitialiser un mot de passe).
- Statistiques : comptes, morceaux importés, playlists publiques, publications, stockage utilisé.
- Modération des publications, gestion des signalements, journal des erreurs techniques, réglages (limite de taille d'import, quota par utilisateur).

---

## Intégration Telegram

### Ce qui est réel / ce qui est impossible

**Fait important, respecté par l'architecture :** un bot Telegram ne peut **pas** lire les conversations privées entre un utilisateur et **un autre bot** (bot tiers sans accès). SONORA ne prétend donc pas synchroniser automatiquement votre bot existant. La solution proposée :

1. **Lier son compte** : depuis `Paramètres → Telegram` (ou la page `/telegram`), l'utilisateur appuie sur **« Se connecter avec Telegram »** : SONORA génère un code à usage unique (valable 24 h) et ouvre directement le bot dans Telegram (`https://t.me/<bot>?start=<code>`). L'utilisateur appuie sur **DÉMARRER** dans Telegram ; la liaison se fait automatiquement et la page se met à jour seule (un code manuel `/start CODE` reste disponible en secours). La page affiche l'état de la liaison et permet de la révoquer.
2. **Recevoir les fichiers** : l'utilisateur **transfère** (ou partage) un fichier audio au bot SONORA depuis n'importe quelle conversation Telegram. Le bot télécharge l'audio via l'API Bot, l'importe dans la bibliothèque du compte lié (métadonnées extraites, doublons détectés) et confirme. Les messages sans audio reçoivent une réponse explicative.
3. **Rechercher des musiques dans le bot** : envoyez un nom de musique au bot SONORA — il propose jusqu'à 5 résultats ; répondez avec un numéro (1-5) pour recevoir le MP3 dans la conversation **et** l'ajouter automatiquement à votre bibliothèque. Source des résultats : **Jamendo** (musique libre, si `JAMENDO_CLIENT_ID` est configuré) sinon **Internet Archive** (domaine public, sans clé). Ces sources légales ne couvrent pas le catalogue commercial ; pour brancher une autre source, étendez `src/lib/music-source.ts` (point d'extension prévu).
4. **Import manuel** : les fichiers MP3 reçus de votre bot existant peuvent aussi être glissés dans la page d'import SONORA.
5. **Pont automatique depuis votre bot de recherche** (local, `npm run telegram:bridge`) : deux bots ne peuvent pas se parler sur Telegram (règle de la plateforme), mais **votre compte** peut faire le pont. Le bridge se connecte une fois à votre compte Telegram (code de vérification, session locale sauvegardée), puis **transfère automatiquement au bot SONORA chaque fichier audio reçu de votre bot de recherche** — il est importé dans la bibliothèque sans aucun geste. Configuration : `TELEGRAM_BRIDGE_API_ID` et `TELEGRAM_BRIDGE_API_HASH` (gratuits sur [my.telegram.org](https://my.telegram.org) → API development tools), `TELEGRAM_BRIDGE_PHONE` (votre numéro) et `TELEGRAM_BRIDGE_FROM` (identifiant du bot source ; vide = tous les audios privés reçus). Le programme ne fait que relayer **vos propres fichiers** — il n'accède à rien d'autre et se limite au transfert vers le bot SONORA.

### Limites réelles (documentées, non contournables)

- **L'API Bot limite le téléchargement des fichiers à 20 Mo.** Un fichier Telegram plus lourd est refusé avec un message clair ; utilisez alors l'import manuel. (Une évolution possible : serveur local avec MTProto/client utilisateur, non implémenté ici.)
- Le bot doit être créé par vous avec [@BotFather](https://t.me/BotFather) — il ne s'agit pas de votre bot de recherche existant.

### Configuration

1. Copiez `.env.example` en `.env`.
2. Créez un bot via @BotFather, copiez le token dans `TELEGRAM_BOT_TOKEN` et son nom d'utilisateur dans `TELEGRAM_BOT_USERNAME`.
3. Choisissez l'un des deux modes de réception :
   - **Long-polling (recommandé en local, zéro configuration réseau)** :
     ```bash
     npm run telegram:poll
     ```
     Laissez ce worker tourner à côté du serveur.
   - **Webhook (production avec HTTPS)** : lancez `npm run telegram:webhook` (il transmet `secret_token` correctement) et renseignez `TELEGRAM_WEBHOOK_SECRET` — obligatoire, la route refuse tout webhook sans secret.
4. Définissez `APP_URL` pour que les liens (partage, Telegram) pointent vers votre domaine.

**Sans configuration Telegram**, tout le reste de SONORA fonctionne : la page Telegram affiche les instructions et l'import manuel reste disponible.

---

## Configuration externe nécessaire

| Fonctionnalité | État | Ce qu'il faut |
|---|---|---|
| Telegram (liaison + réception) | Fonctionnelle après configuration | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, worker ou webhook |
| Réinitialisation de mot de passe par e-mail | **Sans SMTP**, le jeton est journalisé et l'admin peut réinitialiser un mot de passe depuis `/admin` | Brancher un service SMTP dans `src/app/api/auth/forgot` pour l'envoi réel |
| Catalogue musical externe (streaming, recherche en ligne) | Non implémenté volontairement | Aucune source configurée → la recherche ne porte que sur les données SONORA |

**Droits d'auteur** : SONORA n'héberge que les fichiers que les utilisateurs importent eux-mêmes. Seuls les fichiers que vous possédez ou êtes autorisé à utiliser peuvent être importés et partagés ; le partage public ne expose jamais un fichier privé sans action explicite de son propriétaire.

---

## Architecture

Détails complets dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). En résumé :

```
sonora/
├── src/
│   ├── app/                  # Next.js App Router
│   │   ├── (auth)/           # login, register, forgot, reset
│   │   ├── (app)/            # home, library, upload, search, community,
│   │   │                     # playlists, profils, telegram, settings, admin
│   │   └── api/              # endpoints REST (auth, tracks, playlists, users,
│   │                         # posts, feed, telegram, admin…)
│   ├── components/           # UI, shell, player, tracks, community, telegram
│   ├── db/                   # schéma SQLite (17 tables) + accès better-sqlite3
│   ├── lib/                  # session, password, api helpers, import, metadata,
│   │                         # permissions, fichiers (Range), config, logs
│   ├── stores/               # Zustand (lecteur, notifications)
│   └── middleware.ts         # protection des routes
├── scripts/                  # seed, telegram-poll, smoke tests
├── data/                     # base SQLite + fichiers audio (non versionné)
└── docs/ARCHITECTURE.md
```

**Stack** : Next.js 15 (App Router, React 19) · TypeScript strict · SQLite (better-sqlite3, mode WAL) · Tailwind CSS v4 · Zustand · music-metadata · Zod · bcryptjs.

- **Données** : SQLite en mode WAL (requêtes indexées, pagination serveur sur toutes les listes → supporte plusieurs milliers de morceaux), migrations par incrément de `PRAGMA user_version`.
- **Fichiers** : stockés sous `data/audio`, `data/covers`, `data/avatars` (émulé système de fichiers local, interchangeable avec S3).
- **Séparation des responsabilités** : interface (composants React), logique métier (`src/lib`), accès données (`src/db`), lecture audio (moteur isolé `components/player/audio-engine.tsx`) — aucune page ne fait tout dans un seul fichier.
- **Design** : thème sombre par défaut (noir profond, accent violet/fuchsia, pochettes mises en valeur) avec thème clair, typographie Outfit + Inter, animations discrètes, navigation latérale desktop / navigation basse mobile.

---

## Vérification

```bash
npm run typecheck        # TypeScript strict : 0 erreur
npm run build            # build de production
npm run smoke            # 47 tests de fumée (serveur dev lancé sur :3000)
```

Les tests de fumée couvrent : inscription/connexion, import WAV avec métadonnées, détection de doublons, streaming Range, favoris, playlists + partage par lien, publications/likes/commentaires, abonnements, permissions inter-utilisateurs et endpoints admin.
