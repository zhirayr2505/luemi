# LUEMI Daylight — registration and brand

This iteration supersedes the earlier dark registration experiment. It uses
a Daylight semantic palette, a custom vector lockup, and a fictional
international lifestyle cover. Neither illustration nor QA photos belong
to the production user feed.

Production registration now routes to a separate five-step component:
identity and consent, location, preferences, photos, and preview. Biography
is optional in preview. The form retains the shared validators, draft
contract, Telegram entry, geolocation consent, exact-duplicate check, and
existing publish/save callback. UI probes use synthetic identities only.

The main app shell, navigation, and shared brand use Daylight. Individual
existing Discovery, profile, likes, and chat screens are not fully redesigned
in this slice. No profile motion, server flags, migration, or deployment is
part of this change. Test the live flow on both Android and iOS before release.
