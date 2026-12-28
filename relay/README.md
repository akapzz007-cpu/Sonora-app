# Relais YouTube pour Sonora (facultatif)

Avec un relais, **tes utilisateurs n'ont aucune clé à créer** : l'appli demande la vidéo d'un titre à ton relais, qui garde ta clé YouTube secrète.
C'est toi qui l'héberges (gratuit chez Cloudflare) et qui es responsable de son quota.

## Combien ça peut servir de monde ?
- Ta clé YouTube a un quota gratuit de **10 000 unités par jour**. Une recherche coûte **101 unités**, soit environ **100 recherches nouvelles par jour** pour tout le monde réuni.
- Le relais mémorise chaque recherche : si cent personnes cherchent le même titre, une seule consomme du quota. Avec la mémoire partagée (étape 5 ci-dessous), cette mémoire est commune à tous les utilisateurs du monde pendant 25 jours : plus il y a de monde, plus les titres populaires sont déjà connus et gratuits en quota.
- Les règles de l'API YouTube interdisent de conserver ses données plus de 30 jours : c'est pour ça que la mémoire s'arrête à 25 jours.
- Ça suffit pour des amis ou une petite communauté. Au-delà, il faut demander une augmentation de quota à Google (formulaire d'audit « YouTube API Services », sans garantie).
- Si le quota est épuisé, l'appli bascule toute seule sur les extraits de 30 s.

## Installation (sans rien installer sur ton PC)
1. Crée un compte gratuit sur [cloudflare.com](https://dash.cloudflare.com/sign-up).
2. Menu **Workers & Pages** → **Create** → **Create Worker** (modèle « Hello World »). Nomme-le `sonora-relay` → **Deploy**.
3. Clique sur **Edit code**, supprime tout le code d'exemple, colle le contenu de [`worker.js`](worker.js), puis **Deploy**.
4. Retourne sur la page du Worker → **Settings** → **Variables and Secrets** → **Add** :
   - Type : **Secret**
   - Nom : `YT_KEY`
   - Valeur : ta clé YouTube Data API v3 (voir le README principal)
   - **Deploy**.
5. **Mémoire partagée (recommandé, gratuit)** :
   - menu **Storage & Databases** → **KV** → **Create a namespace**, nomme-le `sonora-cache` ;
   - retourne sur ton Worker → **Settings** → **Bindings** → **Add** → **KV namespace** ;
   - *Variable name* : `CACHE` (en majuscules), *KV namespace* : `sonora-cache` → **Deploy**.
6. Copie l'adresse de ton Worker, du genre `https://sonora-relay.ton-compte.workers.dev`.
7. Vérifie dans ton navigateur : `https://sonora-relay.ton-compte.workers.dev/yt?q=daft punk` doit afficher une liste de vidéos.

## Brancher l'appli sur le relais
Au choix :
- **Pour tous tes utilisateurs** : dans `main.js`, remplace `const DEFAULT_RELAY = '';` par `const DEFAULT_RELAY = 'https://sonora-relay.ton-compte.workers.dev';`, puis reconstruis l'installateur.
- **Pour toi seul** : dans `sonora.config.json`, ajoute `"relayUrl": "https://sonora-relay.ton-compte.workers.dev"`.

Quelqu'un qui a sa propre clé YouTube dans `sonora.config.json` l'utilise en priorité (son propre quota).

## Sécurité
- Ne mets jamais ta clé dans le code ni sur GitHub : elle ne doit être que dans le secret `YT_KEY`.
- Dans Google Cloud, restreins la clé à « YouTube Data API v3 » et surveille son utilisation.
- L'adresse du relais est publique par nature : la limite de 60 recherches par heure et par IP et le cache protègent ton quota, sans l'interdire à quelqu'un de mal intentionné.

## Comptes Sonora (pseudo / e-mail / mot de passe)
Le même Worker gère les comptes : la mémoire KV `CACHE` (étape 5) est **obligatoire** pour ça.
- Mots de passe : jamais stockés, seulement une empreinte PBKDF2 salée. E-mails : stockés uniquement sous forme d'empreinte SHA-256.
- Données sauvegardées avec le compte : titres aimés, playlists, bibliothèque, réglages, historique de recherche, goûts. Après une réinstallation, « J'ai déjà un compte » les restaure.
- 20 essais de connexion/création par heure et par adresse IP.
- Pas de vérification de l'e-mail ni de « mot de passe oublié » (il faudrait un service d'envoi d'e-mails) : un mot de passe perdu = compte perdu.
- Pour activer : colle l'adresse du Worker dans `DEFAULT_RELAY` (haut de la section « Relais » de `main.js`) avant de compiler l'appli, afin que tes amis l'aient aussi. Sans relais configuré, l'appli garde l'ancien profil local.
