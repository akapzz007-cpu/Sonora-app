# Sonora pour Android

Cette version réutilise l'interface de bureau (`../renderer`) dans une appli Android (Capacitor).
Rien n'est dupliqué : à chaque `npm run sync`, le dossier `www/` est reconstruit à partir de `../renderer`,
plus les fichiers propres au téléphone (`shim.js`, `mobile.js`, `mobile.css`).

## À installer une fois
- **Android Studio** (https://developer.android.com/studio) : il contient Java et le SDK Android.
- Sur le téléphone : **Options pour les développeurs** puis **Débogage USB** (Paramètres > À propos > appuyer 7 fois sur « Numéro de build »).

## Première fois (PowerShell, dans `F:\sonora\sonora\mobile`)
```
npm install
npx cap add android
npm run sync
npm run ouvrir
```
Android Studio s'ouvre. Branche ton téléphone en USB, choisis-le en haut, puis clique sur le bouton ▶ (Run).

## Ensuite, à chaque modification de l'appli
```
npm run sync
```
puis ▶ dans Android Studio (ou `Build > Build Bundle(s) / APK(s) > Build APK(s)` pour obtenir un fichier `.apk`
à envoyer à tes amis : `android/app/build/outputs/apk/debug/app-debug.apk`).

## À savoir
- Les amis doivent autoriser « Installer des applications inconnues » pour installer l'APK.
- Pas de mise à jour automatique : il faut renvoyer le nouvel APK.
- Fonctions de bureau retirées : overlay, Discord Rich Presence, égaliseur, import de fichiers locaux.
