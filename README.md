# Rappels du Bloc-notes Football Venue

Ce module JavaScript traite jusqu’à 20 rappels échus par exécution. Le verrouillage en base empêche deux exécutions concurrentes de réclamer le même rappel. Le résultat contient uniquement les compteurs `due`, `accepted`, `failed`, `unconfirmed` et `queued`.

```js
import { sendDuePersonalDeskReminders } from './reminders.mjs';

const counters = await sendDuePersonalDeskReminders({
  db: env.DB,
  authorize: getMailToken,
  send: sendReminder,
  validEmail: isValidEmail,
}, true);
```

Le dernier argument active l’aperçu. Passez `false` pour traiter les échéances. `db` utilise l’API D1 et la table `records` de Football Venue. `authorize()` fournit le jeton du service de messagerie. `send(address, token)` envoie un message générique et retourne un objet avec un statut HTTP. Le statut 202 marque l’acceptation, 429 remet le rappel en file et une issue incertaine exige une vérification avant toute relance.

L’hôte fournit les accès et le déclencheur planifié. Le module est sous licence MIT.
