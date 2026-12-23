# lume-brand

The brand of Canja, lume's new name: its logo, icon, rules and design canvas. Every app and document
takes them from here.

| | |
|---|---|
| `RULES.md` | Every rule: name, voice, logo, icon, colours, typeface |
| `logo/` | The logo, main and small, for each background |
| `icon/` | The icon for squares, small sizes and circles |
| `canvas/canja-boards.pdf` | Every board in one PDF, A to S, with a bookmark for each |
| `canvas/boards/` | The design canvas, one page and one picture per board, A to S in order; S is the final one |
| `canvas/source/` | The canvas's own files, to import again |
| `motion/launch/` | The launch video, picture and music, as code: `npm ci`, then `npm run render` writes it to `out/` (not in git) |

The Brand document (doc-47, in `lume-backlog`) is the reference for the rules. The apps' colours and type
come from `lume-tokens`.

The boards are kept as they were, including what was turned down: they show how the brand was made.
Their pages take the fonts from Google Fonts; the pictures and the PDF need nothing.

## Setup

After cloning, run `git config core.hooksPath .githooks` once, so commitlint checks every commit
message. The `commit-msg` hook runs it through `npx`, so it needs Node.
