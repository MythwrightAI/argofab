# The ArgoFab package for Mythwright

The place of ArgoFab's own package for Mythwright. You do not need it to use ArgoFab, and it does not ship with
Mythwright.

It is a skeleton: `extension.yaml` names the package and brings nothing. Mythwright refuses a package that brings
nothing, so it cannot be added yet. With Mythwright installed, from the repository's folder:

```sh
mw package check mythwright
```

It says that `the manifest` brings nothing.

[Decision 0041](../docs/decisions/0041-a-process-is-a-blueprint-small-ones-composed.md) says what it will hold.
