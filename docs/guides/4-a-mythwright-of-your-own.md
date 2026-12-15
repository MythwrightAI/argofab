<!-- public -->
# Building in a Mythwright of your own

ArgoFab is powered by Mythwright, which is inside it: started and stopped with the panel, with nothing for you to run,
sign in to or grant. From the plan on, your project, its board and its team are there. You need this page only if you
run Mythwright yourself already and would rather build there.

1. Write its address in the data folder's `settings.toml` (Help and settings, Profile, says where that folder is):

   ```toml
   factory_url = "http://127.0.0.1:7700"
   ```

2. Give the panel a key to it, once, in a terminal:

   ```sh
   ./argofab grant
   ```

- **Your own `mw` makes it**, signed in as you. The key is named after ArgoFab and holds only what the panel needs:
  no admin, no shell, no secrets. Mythwright names everything the panel does as that key.
- **It is kept in a file only you can read**, in ArgoFab's settings folder, and never shown. The panel never reads
  your own Mythwright sign-in.
- **`mw keys` lists it, and `mw key revoke` takes it away.** The panel stops at once and says how to grant another.
- **What takes more than the key holds** (an environment, another id for a project) is handed to you as the command
  to run as yourself.

Help and settings, Connectors and extensions, says whether it answers and takes the key. Take the line out of
`settings.toml` to build with the one inside again. A project stays in the Mythwright it was made in.
