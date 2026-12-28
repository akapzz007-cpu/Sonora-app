# Sonora : installe le module "musique du telephone" (LocalMusic) dans le projet Android.
# 1) copie LocalMusicPlugin.java dans le bon dossier  2) l'enregistre dans MainActivity.java
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$pkg  = Join-Path $here 'android\app\src\main\java\com\perso\sonora'
$src  = Join-Path $here 'LocalMusicPlugin.java'
if (-not (Test-Path $pkg)) { throw "Dossier introuvable : $pkg" }
Copy-Item $src (Join-Path $pkg 'LocalMusicPlugin.java') -Force
$ma = Join-Path $pkg 'MainActivity.java'
$code = [IO.File]::ReadAllText($ma)
if ($code -match 'LocalMusicPlugin') { Write-Host "MainActivity : deja fait." }
elseif ($code -match 'super\.onCreate') {
  $code = ([regex]'super\.onCreate').Replace($code, "registerPlugin(LocalMusicPlugin.class);`r`n        super.onCreate", 1)
  [IO.File]::WriteAllText($ma, $code); Write-Host "MainActivity : plugin ajoute."
} else {
  $code = ([regex]'extends BridgeActivity\s*\{').Replace($code, "extends BridgeActivity {`r`n    @Override`r`n    public void onCreate(android.os.Bundle savedInstanceState) {`r`n        registerPlugin(LocalMusicPlugin.class);`r`n        super.onCreate(savedInstanceState);`r`n    }`r`n", 1)
  [IO.File]::WriteAllText($ma, $code); Write-Host "MainActivity : plugin ajoute (onCreate cree)."
}
Write-Host "OK. Reconstruis maintenant l APK comme d habitude."
