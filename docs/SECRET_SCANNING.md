# Détection des secrets

Le workflow `Secret scan` examine les nouveaux commits des push et des pull requests. Il utilise Gitleaks et les règles de `.gitleaks.toml`. Les valeurs détectées sont masquées dans les journaux.

Pour vérifier localement avec Gitleaks installé :

```powershell
gitleaks git --redact=100 --log-opts="-1 HEAD" .
gitleaks dir --redact=100 .
```

Le second contrôle peut aussi examiner des fichiers locaux ignorés par Git. Ses résultats doivent rester privés.

Des secrets ont été présents dans l’historique. Leur suppression des exemples actuels ne les invalide pas. Vérifier les secrets de production et renouveler ceux qui ont été exposés. Une réécriture de l’historique demande une coordination séparée avec les collaborateurs.