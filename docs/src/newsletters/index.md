# Newsletters

A newsletter is a mailing list of an organization, for example to announce next
year's events to past participants. Newsletters are under _Newsletters_ in the
[workspace switcher](../concepts/how-inscriva-is-organized#the-workspace-switcher).

## Creating a newsletter

_New Newsletter_ asks for the organization, a name, an optional description and
an optional reply-to address. Only the organization's **admins** can create
one; you become its owner.

**The organization must be verified** before the newsletter can send or take
subscribers. Until then, the newsletter is marked _Cannot send_.

## Subscribers

Nobody is subscribed without confirming by email (**double opt-in**): every new
subscriber first gets an email with a confirmation link, and only confirmed
subscribers receive newsletters. Until they confirm, they're listed as
_Awaiting confirmation_.

There's no public sign-up page. Subscribers are added in two ways:

- **Add Subscriber**: one person by email, optionally with name and the date
  they consented. Tick that this person agreed to receive the newsletter; only
  add people who did.
- **Import from Event**: everyone who agreed to the newsletter in an event's
  registration form, optionally only one group. Registrations without an email
  address and existing subscribers are skipped. This needs a
  [newsletter consent](../events/form/privacy#newsletter-consent) in the form.

If someone didn't get or lost their confirmation email, use _Resend
confirmation email_; it can be resent again after a waiting time. The list
shows when consent was given, the confirmation sent, and the subscription
confirmed.

## Sending

The _Compose_ tab has a subject, the message and optional attachments, and
says how many confirmed subscribers it goes to. _Send Newsletter_ asks for
confirmation and sends it to all of them.

_History_ lists what was sent; _Use as template_ starts a new newsletter from
an old one.

Every newsletter email has a link to unsubscribe. One click removes the person;
they're gone from the list.

## Team & roles

_Managers_ lists who runs the newsletter. Add people by email, with a role:

| Role       | Can                                                              |
| ---------- | ---------------------------------------------------------------- |
| **Owner**  | Everything, including the team and deleting the newsletter       |
| **Editor** | Edit the newsletter, write and send messages, manage subscribers |
| **Viewer** | See the newsletter and its sent messages, not the subscribers    |

A newsletter always keeps at least one owner. The organization's admins can see
the newsletter and its managers without being on the list, but not its
subscribers.

## Good to know

- **Deleting a newsletter removes all its subscribers.** It asks you to type
  its name.
- **A newsletter is written once for everyone**: there's no per-language
  version, so write it in the language of your audience, or in several.
- **Confirmation links expire.** Someone whose link no longer works can be sent
  a new one with _Resend confirmation email_.
