# Inventaire IT

Application web en français pour suivre le matériel informatique partagé entre plusieurs départements, enregistrer les mouvements de stock et gérer un compte individuel par technicien.

## Démarrage

Prérequis : Node.js 22.13 ou supérieur et npm.

```powershell
npm install
npm run dev
```

Ouvrez ensuite <http://localhost:5173>. Au premier lancement, créez le compte administrateur avec son matricule, son nom complet, son poste et son mot de passe. L'administrateur peut changer son propre mot de passe depuis son profil, après confirmation du mot de passe actuel. Depuis l'onglet **Équipe**, il peut créer, désactiver et supprimer les comptes techniciens, ainsi que définir leurs mots de passe. Après cinq mots de passe incorrects, un compte technicien est désactivé ; seul l'administrateur peut le réactiver depuis **Équipe**. La suppression désactive définitivement le compte et masque les données personnelles, tout en conservant les mouvements dans l'historique sous le nom « Compte supprimé ». Le mot de passe initial d'un technicien est son matricule. Les techniciens peuvent gérer les fiches de matériel et enregistrer les entrées/sorties ; la suppression des matériels et la gestion des comptes restent réservées à l'administrateur. Les imprimantes s'enregistrent et se gèrent séparément dans la page **Imprimantes**. Leur formulaire contient uniquement le nom, le modèle, la prochaine date de maintenance préventive, le numéro de série/code-barres et l'emplacement. Elles n'apparaissent pas dans la liste générale de l'inventaire ni dans son export Excel. Un rappel apparaît dans la vue d'ensemble et la page **Imprimantes** dès la semaine précédant la maintenance prévue, y compris si la date est dépassée. Les rappels se mettent à jour automatiquement pendant que l'application est ouverte. Modifiez la date après chaque maintenance pour planifier la prochaine. Pour un matériel de catégorie **Toner**, choisissez une seule couleur parmi **BK**, **C**, **M** et **Y** ; la sélection est enregistrée dans la fiche et dans l'export Excel. La catégorie **Cartouche d'encre** n'est plus proposée. Dans l'onglet **Inventaire**, utilisez **Exporter Excel** pour télécharger le stock hors imprimantes au format `.xlsx`. Le fichier exporté sert aussi de modèle : modifiez ou ajoutez des lignes puis utilisez **Importer Excel**. L'import ajoute les nouvelles fiches sans modifier les matériels existants, accepte jusqu'à 500 lignes valides par fichier et enregistre le stock initial dans l'historique ; une ligne invalide annule l'import entier. Le fournisseur, le prix d'achat et le numéro de facture sont facultatifs à la création du matériel et aux entrées de stock. Le formulaire de matériel permet également de scanner un code-barres avec une caméra compatible ou de saisir le code manuellement comme numéro de série. L'accès caméra nécessite un navigateur compatible et une origine sécurisée (HTTPS ou localhost). Choisissez parmi les catégories proposées (ordinateurs, toners, casques, accessoires PC et autres) ou ajoutez une catégorie personnalisée. Les fournisseurs déjà utilisés sont proposés dans la liste ; vous pouvez également en saisir un nouveau. Le thème clair/sombre est mémorisé sur l'appareil.

Pour une version de production :

```powershell
npm run build
npm start
```

Le serveur écoute sur le port `3001` par défaut et sert les fichiers compilés. `PORT` permet de choisir un autre port. Configurez `APP_ORIGIN` avec l'origine exacte du site lors d'un déploiement (par exemple `https://inventaire.exemple.fr`) et terminez TLS au niveau du serveur mandataire HTTPS. En production, `NODE_ENV=production` active l'attribut `Secure` du cookie de session.

## Démarrage avec Docker

Prérequis : Docker Engine avec le plugin Docker Compose sur Linux, ou Docker Desktop démarré en mode conteneurs Linux sur Windows. Placez-vous dans le dossier contenant `compose.yaml` et `Dockerfile`, puis lancez :

```powershell
docker compose up -d --build
```

Ouvrez <http://localhost:3001> et créez le compte administrateur au premier lancement. L'image compile React et démarre le serveur Node.js 24 qui sert l'interface et l'API.

Si vous travaillez depuis `Z:\12.IT\Amen Allah\Amen Dev Apps\System D'inventaire`, copiez aussi les nouveaux fichiers et le dossier `server` mis à jour vers ce dossier avant de lancer la commande. L'erreur `no configuration file provided` signifie que Compose ne trouve pas son fichier de configuration dans le dossier courant. L'option correcte est `--build`.

Pour accéder à l'application depuis d'autres postes, copiez `.env.example` vers `.env` et remplacez `APP_ORIGIN` par l'adresse exacte utilisée dans le navigateur, par exemple `http://192.168.1.100:3001`. `APP_PORT` permet de modifier le port publié ; adaptez aussi `APP_ORIGIN`. Recréez le conteneur après modification avec `docker compose up -d`. Pour un déploiement derrière un reverse proxy HTTPS, définissez `APP_ORIGIN=https://inventaire.exemple.fr` et `COOKIE_SECURE=true`. Par défaut, Compose permet HTTP avec `COOKIE_SECURE=false` ; hors Compose, les cookies restent sécurisés par défaut avec `NODE_ENV=production`.

```powershell
docker compose ps
docker compose logs -f app
docker compose down
```

Les données SQLite sont conservées dans le volume Docker `inventory-data`, y compris après `docker compose down` ou une reconstruction de l'image. `docker compose down -v` supprime ce volume et ses données. La base locale `data/inventory.db` n'est pas copiée dans l'image : le premier démarrage Docker utilise une nouvelle base.

Pour reprendre une base existante, arrêtez d'abord l'application locale afin que SQLite termine ses écritures, puis :

```powershell
docker compose create app
docker compose cp ./data/inventory.db app:/app/data/inventory.db
docker compose run --rm --user root --no-deps app chown -R node:node /app/data
docker compose up -d
```

Effectuez cette reprise uniquement avant le premier démarrage Docker, sans écraser une base Docker déjà utilisée. Pour sauvegarder la base Docker, arrêtez temporairement le service pendant la copie :

```powershell
docker compose stop app
docker compose cp app:/app/data/inventory.db ./inventory-backup.db
docker compose start app
```

### Déploiement sur une VM Linux existante

Le seul port publié par cette application est `3001` par défaut. Le projet Compose `inventaire-it` utilise son propre réseau et son propre volume SQLite ; aucun port MySQL ou PostgreSQL n'est nécessaire.

Avant le démarrage, vérifiez sur la VM les ports des conteneurs et des autres services :

```bash
docker ps --format 'table {{.Names}}\t{{.Ports}}'
sudo ss -ltnp 'sport = :3001'
```

Si `ss` affiche un processus en écoute sur `3001`, choisissez un autre port libre et vérifiez-le de la même façon. Depuis le dossier de cette application (distinct des autres projets), préparez la configuration :

```bash
cp .env.example .env
nano .env
```

Exemple de configuration, en remplaçant `192.168.1.100` par l'adresse IP réelle de la VM :

```dotenv
APP_PORT=3001
APP_ORIGIN=http://192.168.1.100:3001
COOKIE_SECURE=false
```

Puis démarrez et vérifiez :

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl -f http://localhost:3001/api/session
```

Accès depuis les autres postes : `http://192.168.1.100:3001`. Si vous choisissez un autre port, modifiez à la fois `APP_PORT`, le port dans `APP_ORIGIN` et l'adresse de test. Le port interne du conteneur reste `3001`. Autorisez le port choisi dans le pare-feu de la VM si nécessaire.

## Données et accès

Les données sont enregistrées dans `data/inventory.db` (SQLite) ; cette base est créée automatiquement. Sauvegardez ce fichier régulièrement. Le fournisseur, le prix unitaire et le numéro de facture sont associés à chaque achat initial et à chaque entrée de stock. Lors d'une mise à jour, les bases existantes sont conservées et migrées automatiquement ; l'ancienne colonne d'état du matériel est supprimée, le titre de poste, l'état de suppression et le compteur d'échecs de connexion des comptes ainsi que le modèle, les couleurs des toners et la date préventive des imprimantes sont ajoutés. Les mots de passe sont hachés avec scrypt, les sessions sont stockées côté serveur et les mots de passe ne sont jamais affichés après la création d'un compte. Le mot de passe initial d'un nouveau technicien correspond à son matricule ; un nouveau mot de passe défini par l'administrateur doit contenir au moins 12 caractères.

Cette application est conçue pour être déployée sur un réseau de confiance derrière HTTPS. Pour la production, prévoyez également des sauvegardes testées et une procédure de rotation des mots de passe administrateur.
