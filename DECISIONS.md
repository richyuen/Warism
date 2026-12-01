# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1210 · 2026-12-01 · accepted (the user's decision) · Batch 65: fun and accessible

- **Decision:** of eighteen ideas put to them the user took six (the title's three starts, suggested nations, the captioned
  director, headlines, the played nation's alerts, simple command) and reported two faults of the war indicator. They are R277 to
  R282, taken before R276.
- **The war indicator (R277).** Each side's name is a button: its leader selected, and the camera to that nation's part of
  the war (`warPlace`: its largest battle, else the thick of its front line, else its capital). The rest of a banner is as
  it was (the attacker's leader, the war's largest battle), but goes to a front where the hour has no battle. A war with
  neither leaves the camera where it is, as before. A banner is now a group of buttons, in the type it had.
- **Why a front by its men:** the longest stretch of a front is often the empty one (the Sahara, the Urals); the question
  is "where is it happening".
