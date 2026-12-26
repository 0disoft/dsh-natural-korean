# Natural Korean

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Plugin DeepSeek Harness permettant de configurer le style rédactionnel, le ton et la terminologie en coréen par projet ou par session.

Natural Korean ajoute des instructions au prompt système avant que le modèle ne réponde et lui demande de préserver le code, les commandes, les citations, les nombres et les termes techniques. Il n’effectue aucun appel supplémentaire au modèle et ne modifie pas la réponse générée.

## Fonctionnalités

- **Préréglages de style** : modifiez le ton, la longueur de réponse et le type de document par défaut sans écraser les instructions personnelles, le glossaire ni les réglages par projet.
- **Configuration par portée** : superposez les valeurs globales, profils réutilisables, projets (par chemin absolu), préréglages de tâches et sessions avec héritage et délégation aux sous-agents.
- **Glossaires et budgets** : conservez des termes d’origine ou indiquez une formulation coréenne préférée, avec les modes d’allocation `all`, `styleFirst` et `priority`.
- **Options de précision** : activez de manière facultative les consignes sur les rôles, l’ordre et le sujet de comparaison ainsi que les phrases complètes, globalement ou par portée, avec aperçu du budget.
- **Exemples locaux** : comparez les styles et scénarios à l’aide d’exemples coréens rédigés à l’avance qui n’appellent pas le modèle et ne modifient pas le brouillon.
- **Diagnostic, CLI et API** : inspectez les règles actives, les coûts et l’origine des paramètres dans le chat, ou validez, prévisualisez, comparez, archivez et migrez vos configurations hors ligne via la CLI `natural-korean` et l’API JavaScript.

## Installation

Prérequis : Node.js 22.18 ou ultérieur, `pnpm` dans votre `PATH` et DeepSeek Harness `0.2.2-rc.5` ou ultérieur (aucune limite supérieure). Avant toute mise à niveau, sauvegardez le package précédent et le fichier `cordis.patch.yml` du profil.

```sh
dsh plugin --profile web add dsh-natural-korean@latest
```

La vérification de l’installation depuis npm est indépendante de la mise à jour du catalogue. Si le catalogue tarde à se mettre à jour, utilisez la commande ci-dessus après validation de l’installation.

Si votre gestionnaire de packages n’a pas encore indexé la dernière version, téléchargez l’archive depuis [GitHub Releases](https://github.com/0disoft/dsh-natural-korean/releases) et lancez la commande depuis le dossier de téléchargement :

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.71.0.tgz
```

## Démarrage rapide

1. Redémarrez DeepSeek Harness et ouvrez **Settings → Natural Korean**.
2. Choisissez un **Préréglage de style** et comparez les exemples intégrés en coréen. Changer la langue de l’interface laisse les instructions et exemples en coréen inchangés.
3. Sélectionnez **Appliquer les paramètres**, puis exécutez `/natural-korean` dans un nouveau chat pour inspecter les instructions assemblées pour cette session.

![Paramètres de Natural Korean dans DeepSeek Harness](docs/images/settings-fr.png)

| Préréglage | Ton | Longueur de la réponse | Type de document |
| --- | --- | --- | --- |
| Naturel | Automatique | Automatique | Général |
| Conversation amicale | Conversationnel poli | Automatique | Général |
| Développement concis | Automatique | Concis | Développement |
| Correspondance professionnelle | Poli formel | Automatique | Professionnel |
| Rédaction naturelle | Automatique | Détaillé | Rédaction |

Les préréglages ne modifient que le ton, la longueur de réponse et le type de document. Vos instructions personnelles, votre glossaire et vos réglages par projet sont conservés.

Utilisez **Recharger** pour abandonner un brouillon non enregistré, **Charger les paramètres précédents** pour examiner la dernière sauvegarde avant de créer une nouvelle révision, et **Importer des réglages** pour vérifier une ancienne archive JSON avec les règles actuelles (**Remplacer le brouillon** la charge dans l’éditeur, puis **Appliquer les paramètres** enregistre).

## Configuration

### Projets, sessions et glossaires

Ouvrez **Portée → Projets, sessions et profils** pour ajouter des chemins absolus de projet, associer des profils réutilisables, lier des préréglages de tâches ou remplacer des règles par portée.

Dans **Aperçu des instructions**, choisissez un projet ou une session puis la cible sous **Comparer les consignes par contexte**. Vérifiez la source effective et les termes omis avant de modifier le brouillon. Enregistrez ensuite les réglages.

Choisissez **Conserver l'original** pour des termes comme `Codex`. **Traduction préférée** exige une traduction, par exemple `저장소` pour `Repository`. Trois modes de répartition du budget sont disponibles.

- **Glossaire complet en premier (par défaut)** : inclut tout le glossaire avant les règles de style facultatives s’il tient dans le budget.
- **Règles de style en premier** : alloue d’abord les règles de style facultatives, puis inclut tout le glossaire si l’espace restant suffit.
- **Termes importants en premier** : retient dans l’ordre de la liste les entrées marquées comme importantes qui tiennent, puis les autres entrées qui tiennent.

Si une seule portée change, la comparaison apparaît directement. Si plusieurs portées changent, ouvrez la ligne à examiner. Passez l’aperçu en sous-agent avec un parent racine pour vérifier la délégation. Le budget supplémentaire estimé couvre toutes les consignes applicables.

### Options de précision

Dans **Options de précision**, les trois groupes facultatifs sont désactivés par défaut :

- **Préserver le rôle de chaque personne** : conserve propriétaires, dépositaires, expéditeurs et destinataires sans les inverser.
- **Respecter l’ordre de comparaison demandé** : préserve le sens de la comparaison et les termes demandés. **Version de la consigne** permet de choisir d’autres modèles tels que **Termes imposés**, **Sujet de la comparaison** et **Les deux**. **Sujet de la comparaison** change de point de vue sans garantir l’ordre de sortie ; précisez l’ordre dans le prompt si nécessaire.
- **Rédiger des phrases complètes sur demande** : impose un prédicat pour les notes ou mesures lorsqu’une phrase complète est demandée (d’autres formulations sont disponibles sous **Version de la consigne**).

Consultez **Comparer les budgets des consignes** pour voir si chaque modèle tient dans le budget, quelles règles seraient perdues par rapport au brouillon, combien de termes seraient omis et le budget requis pour tout inclure. Relever la limite avec le bouton de budget conserve cette valeur même si vous désactivez ensuite les options.

Dans l’éditeur de projet ou de session, utilisez **Consignes facultatives pour cette portée** pour remplacer un élément précis ou sélectionnez **Hériter** afin de rétablir la valeur parente.

### Exemples locaux

Le sélecteur **Situation illustrée** (maintenance du serveur, vérification d’un devis, panne client, suivi de vérification, allègement des formulations) et ses contrôles de destinataire, canal, faits, état d’approbation, état de l’action, ordre de trois éléments et changement de sujet affichent uniquement du texte coréen préécrit en local. Ils ne modifient jamais le brouillon, n’appellent pas le modèle et n’entrent pas dans les prompts.

## Diagnostic

Exécutez ces commandes dans le chat pour examiner les instructions assemblées pour la session en cours :

| Commande | Ce qu’elle affiche |
| --- | --- |
| `/natural-korean` | Résumé du plan actif, utilisation du budget et état d’assemblage |
| `/natural-korean detail` | Consignes sélectionnées et omises avec origines et coûts |
| `/natural-korean cost` | Décision par règle et coût estimé du prompt |
| `/natural-korean sources` | Chaîne d’héritage et origine de chaque paramètre actif |

Ces commandes reconstruisent le prompt localement et ne permettent pas de confirmer si le modèle l’a suivi.

Pour valider, prévisualiser, comparer, analyser l’impact, migrer, archiver, restaurer ou importer des sauvegardes entre ensembles de règles hors ligne, utilisez la CLI `natural-korean` (`validate`, `preview`, `diff`, `impact`, `migrate`, `archive`, `restore`, `import-preview`, `import-settings`, etc.) ou l’API JavaScript exportée par `dsh-natural-korean`. Consultez [Configuration et migration](docs/migration.md) pour les détails et exemples.

## Confidentialité et coût

Le plugin ne collecte pas les transcriptions de chat. Les instructions sélectionnées et les entrées du glossaire peuvent parvenir à votre fournisseur de modèle via le prompt système de l’hôte et comptent dans la consommation en entrée. Ne placez aucun secret dans les paramètres ni dans les sauvegardes.

## Supprimer

```sh
dsh plugin --profile web remove dsh-natural-korean
```

## Documentation

Consultez le [guide de contribution](https://github.com/0disoft/dsh-natural-korean/blob/main/CONTRIBUTING.md) pour les règles de rédaction en anglais et le processus de publication.

[Premiers pas et dépannage](docs/getting-started.md) · [Configuration et migration](docs/migration.md) · [Architecture](docs/architecture.md) · [Vérification](docs/verification.md) · [Projets en amont](docs/upstream.md) · [Journal des modifications](CHANGELOG.md) · [Licence MIT](LICENSE)
