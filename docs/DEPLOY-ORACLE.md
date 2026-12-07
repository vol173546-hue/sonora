# Déployer SONORA sur Oracle Cloud Free (gratuit à vie)

## Étape 1 — Créer le compte Oracle Cloud (10 min, à faire une fois)

1. Allez sur <https://www.oracle.com/cloud/free/> → **Start for free**.
2. Choisissez **Home Region = France Central (Paris)** ou la plus proche (les serveurs gratuits ne sont disponibles que dans votre région).
3. Une carte bancaire est demandée **uniquement pour vérifier votre identité** — aucun prélèvement (ne activez rien de payant et rien ne sera facturé).
4. Une fois connecté à la console, notez votre **nom d'utilisateur** et votre **région**.

> Si l'inscription échoue (carte refusée, région sans serveurs gratuits), dites-le moi : les options de secours sont Render Free ou Cloudflare Tunnel.

## Étape 2 — Créer le serveur gratuit (5 min)

1. Console Oracle → **Compute → Instances → Create instance**.
2. Réglages importants :
   - **Image** : Ubuntu 22.04 (ou 24.04).
   - **Shape** : cliquez « Edit », cochez **Ampere** (ARM), puis **VM.Standard.A1.Flex** avec **2 OCPU et 12 Go de RAM** (le quota gratuit autorise jusqu'à 4 OCPU / 24 Go — le double de ce dont SONORA a besoin).
   - **Clé SSH** : « Generate a key pair » → téléchargez la clé **privée** (`*.key`) et gardez-la précieusement.
3. Créez. Notez l'**IP publique** de l'instance (ex. `140.238.xx.xx`).

## Étape 3 — Ouvrir les ports web (2 min)

Par défaut, Oracle bloque tout. Il faut ouvrir les ports 80 et 443 à DEUX endroits :

1. **Dans le cloud** : Console → Networking → Virtual Cloud Networks → votre VCN → Security Lists → Default Security List → **Add Ingress Rule** :
   - Source CIDR : `0.0.0.0/0`, IP Protocol : `TCP`, Destination Port : `80`
   - Refaire une règle avec port `443`.
2. **Sur le serveur** (après connexion SSH, étape 4) :
   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```

## Étape 4 — Un domaine gratuit (DuckDNS)

Un nom de domaine est **obligatoire** pour le HTTPS (dont Telegram a besoin).

1. Connectez-vous sur <https://www.duckdns.org> (avec GitHub ou Google).
2. Créez un sous-domaine, ex. `monsonora` → votre domaine est `monsonora.duckdns.org`.
3. Dans la liste, mettez l'**IP publique** de votre VPS comme adresse. ✅

## Étape 5 — Installation sur le serveur (5 min)

Depuis un terminal (PowerShell) sur votre PC :

```bash
ssh -i chemin/vers/cle.key ubuntu@VOTRE_IP
```

Puis sur le serveur :

```bash
# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu   # puis déconnexion/reconnexion SSH

# Le code
git clone https://github.com/vol173546-hue/sonora.git sonora
cd sonora

# Configuration
cp .env.example .env
nano .env   # remplissez : SONORA_DOMAIN, ACME_EMAIL, TELEGRAM_* (copiez depuis votre .env local), ADMIN_EMAILS (votre email de compte admin)

# Démarrage
docker compose up -d --build
```

Le site est en ligne sur `https://votre-domaine.duckdns.org` (le certificat HTTPS est émis automatiquement dans la minute).

## Étape 6 — Récupérer vos données actuelles (base + musiques)

Depuis votre PC (PowerShell, dans le dossier du projet) :

```bash
scp -i chemin/vers/cle.key -r data ubuntu@VOTRE_IP:~/sonora-data-backup
```

Puis sur le serveur :

```bash
docker cp ~/sonora-data-backup/. sonora-app-1:/data/sonora/
docker compose restart
```

⚠️ **Important** : une fois les bots actifs sur le VPS, **arrêtez-les sur votre PC** (sinon les deux se battent pour lire les mêmes messages Telegram). Dites-le moi et je vous indique comment couper proprement le superviseur local.

## Étape 7 — Mises à jour

Pour déployer une nouvelle version du code :

```bash
cd ~/sonora
git pull
docker compose up -d --build
```

---

### Coût total : 0 €

| Ressource | Quota gratuit Oracle | Utilisé par SONORA |
|---|---|---|
| CPU ARM Ampere | 4 OCPU | 2 OCPU |
| RAM | 24 Go | 12 Go |
| Disque | 200 Go | ~50 Go par défaut |
| HTTPS | inclus (Caddy) | inclus |
