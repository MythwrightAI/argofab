# 0005: Web, desktop or both is the person's choice

## Status

accepted

## Date

2026-12-11

## Context

The owner, 2026-12-11 (@-topics-1272): "A user should be able to say if they want a dedicated desktop app or if they
want it support both web and desktop."

## Decision

A brief says whether the editor is a dedicated desktop app, runs on the web, or both. It is the person's choice,
asked in the interview, never assumed by a recipe.

## Reasons

- The owner's word, quoted above.
- The same canvas serves very different editors: a debugging dashboard beside a running game and a web client over
  a daemon want different windows.

## Alternatives considered

- **Web only, with a desktop shell.** Rules out native editors (Dear ImGui) the recipes are meant to offer.
- **Desktop only.** Rules out the end goal of something like Mythwright, a web client.

## Consequences

- Each recipe says which of the three it offers, and its checks build each one it offers.
- A choice of web and desktop carries the fallbacks of both (0006).

## Where it lives

- The spec @-topics-1272, *Settled* and *What a brief can choose* (Windows, Rendering); `carmack.toml`, once the
  brief's format is written.
