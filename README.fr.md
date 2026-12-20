# Natural Korean

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Définissez le style d'écriture de DeepSeek Harness en coréen. Utilisez un ton conversationnel pour le chat, une formulation concise pour les revues de code et un langage formel pour les communications clients. Enregistrez ces choix par projet ou par session.

Natural Korean ajoute des instructions au prompt système avant que le modèle ne réponde. Il demande au modèle de préserver le code, les commandes, les citations, les nombres et les termes techniques. Le plugin n'effectue aucun appel supplémentaire au modèle et laisse la réponse générée intacte.

## Installation

Vous avez besoin de Node.js 22.18 ou ultérieur, de pnpm dans votre PATH et de DeepSeek Harness 0.2.2-rc.5 ou ultérieur. Le plugin ne fixe aucune limite de version supérieure. Avant de mettre à niveau, conservez une copie de votre package précédent et du fichier `cordis.patch.yml` du profil.

```sh
dsh plugin --profile web add dsh-natural-korean@latest
```

Si votre gestionnaire de packages retarde les nouvelles versions, téléchargez l'archive depuis [GitHub Releases](https://github.com/0disoft/dsh-natural-korean/releases) et exécutez la commande suivante depuis le répertoire de téléchargement.

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.63.0.tgz
```

## Choisir un style

1. Redémarrez DeepSeek Harness et ouvrez **Plugins → Natural Korean**.
2. Choisissez un **Préréglage de style** et comparez les exemples intégrés. Changer la langue de l'interface laisse intactes les instructions et les exemples en coréen.
3. Sélectionnez **Appliquer les paramètres**. Dans un nouveau chat, exécutez `/natural-korean` pour inspecter les instructions de cette session.

Dans **Situation illustrée**, comparez cinq styles pour annoncer une maintenance, faire vérifier un devis, signaler une panne aux clients ou rendre compte d’une vérification. Les exemples sont rédigés à l’avance. Changer de situation préserve le brouillon sans appeler le modèle.

Dans **Demander la vérification d’un devis**, changez séparément le destinataire et le canal. Comparez le message et l’e-mail pour un collègue ou un partenaire commercial. Le délai de vérification des quantités et des prix unitaires reste le même.

Dans l’exemple de panne, indiquez si la cause est en cours de recherche ou si un nouvel avis est prévu après le rétablissement. Chaque fait sélectionné apparaît dans la demande et dans l’avis. Les réglages restent inchangés.

Dans **Exemple de rapport**, comparez les deux étapes de validation. À 7 h, le premier exemple signale que la validation est en attente. Dans le second, l’équipe a validé les fichiers à 7 h.

Dans **Alléger les formulations**, changez l’**État de l’action**. Comparez le renvoi effectué et le renvoi prévu. Les exemples évitent les répétitions tout en précisant qui renvoie les avis et à quelle heure.

Dans **Options de précision**, activez séparément le rôle des personnes, l’ordre de comparaison et les phrases complètes. Ces trois options sont désactivées par défaut. Vérifiez les omissions dans l’aperçu global. Le bouton de budget augmente la limite pour inclure toutes les consignes globales. Désélectionner les options conserve cette limite.

Dans **Version de la consigne**, choisissez selon votre objectif. Chaque libellé indique la version d’origine. Les options d’ordre de comparaison et de phrases complètes utilisent v1.49 à l’activation. Vous pouvez revenir à v1.48. Vos choix enregistrés sont conservés.

Dans l’éditeur de projets et de sessions, ouvrez **Consignes facultatives pour cette portée**. Sélectionnez **Hériter** pour rétablir la valeur héritée de cette seule consigne. Vérifiez dans l’aperçu quelles consignes tiennent dans le budget du projet et de la session réunis.

Pour les comparaisons, v1.50 propose les termes imposés, le sujet de la comparaison ou les deux. Dépliez un exemple en coréen dans le tableau des budgets avant de choisir. Les exemples restent sur votre appareil et ne sont pas envoyés au modèle.

Choisissez le sujet de la comparaison pour changer de point de vue. L’ordre de sortie reste incertain. Précisez quel attribut vient en premier et si l’ordre de la liste est obligatoire.

Ouvrez **Comparer les budgets des consignes** pour vérifier si chaque option tient dans le budget, les règles perdues par rapport au brouillon, le nombre de termes omis et le budget requis pour tout inclure. Choisir une ligne change uniquement la consigne du brouillon.

Dans l’aperçu du budget, ouvrez **Ordre de trois éléments**. Comparez le résultat obtenu en fixant les deux premières positions avec celui qui suit l’ordre explicite de la liste.

Ouvrez **Chiffres et sujet de la comparaison** puis choisissez **Changer de sujet**. Le sens de la comparaison change. Le nombre de candidats de chaque classe reste le même et les capacités restent égales. Cet exemple ne modifie pas vos réglages.

![Paramètres de Natural Korean dans DeepSeek Harness](docs/images/settings-fr.png)

| Préréglage | Ton | Longueur de réponse | Type de document |
| --- | --- | --- | --- |
| Naturel | Automatique | Automatique | Général |
| Conversation amicale | Conversationnel poli | Automatique | Général |
| Développement concis | Automatique | Concis | Développement |
| Correspondance professionnelle | Formel poli | Automatique | Entreprise |
| Rédaction naturelle | Automatique | Détaillé | Rédaction |

Un préréglage ne modifie que ces trois valeurs par défaut. Vos instructions personnelles, votre glossaire et vos remplacements par projet restent en place. Choisissez **Recharger** pour abandonner un brouillon non enregistré. **Charger les paramètres précédents** ouvre la dernière sauvegarde enregistrée pour examen. Appliquez-la pour créer une nouvelle révision.

Après une mise à jour, ouvrez **Importer des réglages** pour vérifier une ancienne sauvegarde JSON avec les règles actuelles. Vérifiez les exclusions et les portées concernées. **Remplacer le brouillon** ne modifie que l’éditeur. Appliquez les réglages pour les enregistrer.

## Personnaliser un projet

Sous **Paramètres avancés**, ouvrez **Projets, sessions et profils**. Ajoutez le chemin absolu d'un projet et choisissez un profil ou définissez des règles individuelles. Par exemple, conservez `Codex` non traduit et utilisez un terme coréen préféré pour `Repository`. Par défaut, le glossaire est inclus en entier s’il tient dans le budget. Choisissez **Règles de style en premier** pour préserver le style ou **Termes importants en premier** pour inclure les entrées qui tiennent par ordre de priorité. Vérifiez les omissions et le budget supplémentaire avant d’enregistrer.

Avant d’enregistrer, développez un périmètre concerné pour comparer les règles enregistrées et proposées. Sélectionnez le sous-agent et renseignez la session parente de premier niveau pour vérifier la délégation. Le budget supplémentaire estimé couvre toutes les consignes applicables.

Pour voir quels paramètres ont pris effet, exécutez ces commandes dans le chat.

| Commande | Ce qu'elle affiche |
| --- | --- |
| `/natural-korean detail` | Instructions sélectionnées et omises |
| `/natural-korean cost` | Coût estimé du prompt par règle |
| `/natural-korean sources` | Origine des paramètres actifs |

Ces commandes reconstruisent le prompt actuel. Elles ne peuvent pas confirmer si le modèle l'a suivi.

## Confidentialité et coût

Le plugin ne collecte pas les transcriptions de chat. Les instructions sélectionnées et les termes du glossaire peuvent parvenir à votre fournisseur de modèle via le prompt de l'hôte. N'incluez pas de secrets dans les paramètres ni dans les sauvegardes. Les instructions comptent dans l'utilisation en entrée.

## Supprimer

```sh
dsh plugin --profile web remove dsh-natural-korean
```

## Documentation

[Premiers pas et dépannage](docs/getting-started.md) · [Configuration et migration](docs/migration.md) · [Architecture](docs/architecture.md) · [Vérification](docs/verification.md) · [Projets en amont](docs/upstream.md) · [Journal des modifications](CHANGELOG.md) · [Licence MIT](LICENSE)
