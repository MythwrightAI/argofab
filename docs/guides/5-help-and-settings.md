<!-- public -->
# Help and settings

F1 (or Alt+, or Help and settings at the foot of the column) opens Help and settings. Each change holds at once.

- **Profile.** Your name and a few words about you, which your agent reads at the start of every new interview and
  does not ask again. Below them, how long your agent may work without a word before it reads as inactive, and how
  long what you send may sit unread before the panel offers a nudge to copy to it. **Developer tools** puts a view
  after Prototype (Alt+7) of what runs the interview under the hood, read only.
- **Appearance.** Turn off animations (Alt+A), or follow the system; the background behind the front screen and the
  interview; and the layout, the usual one or Golden ratio, an experiment.
- **Keyboard shortcuts.** Every key, as ? shows them.
- **Guides.** These guides, and everything your agent is told.
- **About.** The panel's commit, the Mythwright inside it and the moon glass it was checked with.
- **Connectors and extensions.** What the panel is connected to, your agent and, if you want it, a Mythwright of your
  own, each with its state and what to do. Then the extensions of the panel, each off until you turn it on, and those
  chosen for the editor you are making.

The profile is kept in the data folder's `profile.toml`, and how the panel looks and feels in its `look.toml`: a
change made in either file is taken up at once, with no reload.

Each interview is a folder of plain files in the data folder's `sessions`, which you may read, keep or delete. With
`interview = "channel"` in `settings.toml`, new interviews are held in a channel of their own Mythwright project instead,
where Mythwright can also start an agent for you.
