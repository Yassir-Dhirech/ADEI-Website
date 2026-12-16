# Détection des secrets

Le workflow `Secret scan` examine tout l’historique Git présent dans le clone pour chaque push et pull request. Le clone est complet (`fetch-depth: 0`). Il utilise Gitleaks et les règles de `.gitleaks.toml`; les valeurs détectées sont masquées dans les journaux. Après une réécriture d’historique, vérifier toutes les branches distantes et refaire un scan complet.

Pour vérifier localement avec Gitleaks installé :

```powershell
gitleaks git --redact=100 .
gitleaks dir --redact=100 .
```

Le contrôle `dir` peut aussi examiner des fichiers locaux ignorés par Git. Les rapports complets peuvent contenir des valeurs sensibles : ne les partage pas et utilise toujours `--redact`.

Des secrets ont été présents dans l’historique. Leur suppression des exemples actuels ne les invalide pas. Vérifier les secrets de production et renouveler ceux qui ont été exposés. Une réécriture de l’historique demande une coordination séparée avec les collaborateurs.
