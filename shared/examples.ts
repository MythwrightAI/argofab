// What the front screen's field types out while it is empty: a tool and the person's own purpose for it, short and
// concrete, no product named (the repository is written as if public, and a brand would read as an association).
// The default of `front_examples` in settings.toml, which Help and settings edits. A template that covers an
// example's tool is named beside it (`template`), so a click on one may later pre-pick the template; none yet.

export interface Example {
  text: string;
  template?: string;
}

export const EXAMPLES: Example[] = [
  { text: 'A video editor to manage my video channel…' },
  { text: 'A trading terminal to manage my trades…' },
  { text: 'A game-engine workbench for my tower defense game…' },
  { text: "A spreadsheet to track my craft shop's orders…" },
  { text: 'An image editor for my product photos…' },
  { text: "A music sequencer for my band's demos…" },
  { text: 'A level editor for my platformer…' },
  { text: 'A map editor for my tabletop campaign…' },
  { text: 'A CRM for my plant nursery…' },
  { text: 'A lab notebook for my PCR runs…' },
  { text: 'A dashboard for my home solar panels…' },
  { text: 'A podcast editor with transcripts…' },
  { text: 'A storyboard tool for my short film…' },
  { text: 'A recipe costing sheet for my café…' },
  { text: 'A fleet tracker for my delivery vans…' },
  { text: 'A sprite editor for my pixel-art game…' },
  { text: 'A budget planner for our wedding…' },
  { text: 'A node editor for my shader experiments…' },
  { text: 'An inventory system for my workshop…' },
  { text: 'A script editor for my screenplay…' },
  { text: 'A dialogue editor for my visual novel…' },
  { text: 'A timeline tool for my history lessons…' },
  { text: 'A sample browser for my beat making…' },
  { text: 'A rota planner for my volunteer shifts…' },
  { text: 'A seed tracker for my allotment…' },
  { text: 'A telescope log for my night sessions…' },
  { text: 'A tile-map editor for my roguelike…' },
  { text: 'A quote builder for my roofing jobs…' },
  { text: 'A log viewer for my home servers…' },
  { text: 'A study planner for my exams…' },
  { text: 'A photo culler for my wedding shoots…' },
  { text: 'A course builder for my yoga classes…' },
  { text: 'A dataset labeller for my bird photos…' },
  { text: 'A habit tracker for my running…' },
  { text: 'A floor-plan sketcher for my renovation…' },
  { text: 'A ticket board for my repair shop…' },
  { text: 'A subtitle editor for my lectures…' },
  { text: 'A pattern designer for my knitting…' },
  { text: 'A balance sheet for my side business…' },
  { text: 'A circuit sketcher for my synth builds…' },
];
