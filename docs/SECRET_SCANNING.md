# Détection des secrets

Le workflow `Secret scan` examine les commits ajoutés par les push et les pull requests. Il récupère l’historique Git complet pour calculer la plage à analyser, mais le contrôle automatisé porte sur les nouveaux commits, pas sur tout l’historique. Il utilise Gitleaks et les règles de `.gitleaks.toml`; les valeurs détectées sont masquées dans les journaux.

Pour vérifier localement avec Gitleaks installé :

```powershell
gitleaks git --redact=100 --log-opts="-1 HEAD" .
gitleaks dir --redact=100 .
```

Pour rechercher dans tout l’historique Git, lancer séparément :

```powershell
gitleaks git --redact=100 .
```

Le contrôle `dir` peut aussi examiner des fichiers locaux ignorés par Git. Les rapports complets peuvent contenir des valeurs sensibles : ne les partage pas et utilise toujours `--redact`.

Des secrets ont été présents dans l’historique. Leur suppression des exemples actuels ne les invalide pas. Vérifier les secrets de production et renouveler ceux qui ont été exposés. Une réécriture de l’historique demande une coordination séparée avec les collaborateurs.
