# Review of the music and sound effects

As given to the user on 7 December 2026 (ADR-1225 records what was decided from it; Batch 67 in ROADMAP.md is the
work). Its loudness figures are LUFS at the default volumes from a scratch harness; the batch's bars are in
`soundRender`'s measure (RMS at full volume), read again at HEAD. The samples it names are not in git.

7 December 2026, at 69387714 (R309). Nothing in the repo was changed for it: no source, test, ROADMAP or DECISIONS edit, no commit. The four samples were in the gitignored `.cache/soundReview/`.

## How it was judged

I cannot hear, so nothing here is an opinion of how it sounds. Each item says which of these it rests on:

- **measured**: every cue, battle voice, interface sound and music layer rendered through the game's own audio graph (a scratch bundle of `src/app/sound.ts` and `src/app/music.ts`, outside the repo, headless Chrome 153) and measured for loudness (EBU R128, ffmpeg), full range and above 300 Hz. 300 Hz is the repo's own figure for a phone's speaker (ADR-1221, addendum 3). A laptop's speakers reach lower than a phone's, so a laptop loses somewhat less than the "above 300 Hz" figures say. Also the running game (dev build): nine minutes of Watch mode, 90 s at each of three speeds in the replay from 1941 and in random 1938 seed 99, reading `window.__warsim.sound`.
- **read from code**: what the code does, with the place.
- **not heard**: nothing was played on real speakers, a phone or iOS, and the repo's own sound specs were not re-run: what R292 to R309 record stands as recorded.

Default volume throughout: main 50 %, sounds 100 %, music 100 %. Loudness is in LUFS: higher is louder, and 10 less is about half as loud.

## Verdict

What is there is well made: nothing clipped in any render, the nuke is the loudest cue on full-range speakers as R292d set, the music follows the nation played, and all of it can be measured by a test. The gaps are in where it is heard (not at the zoom the game is watched at), on what (small speakers lose the low cues), at what speed (fast, the news never stops) and for how long (the war's music is twenty seconds, repeated).

## Flaws a player would hear, most felt first

### 1. The war makes no sound at the zoom the game is watched at [measured, read from code; not heard]

Watching with the director's camera a player hears the music and the news, and nothing of the fighting.

- The guns sound only closer than 450 m a pixel (ADR-1219, R292c). A cut of the director shows a place 1,500 km across the view (`hud.director.go` to `showPlaceClear` and `showPlace`, `PLACE_VIEW_KM`, `src/app/MapView.ts`): 780 m a pixel on a 1920 px screen, 1,071 in my 1400 px window, about 3,850 on a phone held upright. A view would have to be over 3,300 px wide for a cut to reach the guns.
- Measured: six windows of 90 s in Watch mode. The camera stayed between 1,071 and 27,830 m a pixel, and not one battle voice sounded.
- What is left at that zoom is the rumble (R292c: "a front is heard far off"): noise under 110 Hz, at most half its level between 450 and 2,000 m a pixel. At that most it measures -41.5 LUFS, 10 to 16 dB under the music beside it (-26 to -31), and -59.6 above 300 Hz, so on a laptop or a phone it is not there at all. Above 2,000 m a pixel there is none by the rule, and that is every cut on a view under 750 px wide: a phone held upright.
- The guns are one click away: a war's banner or a formation's fight flies to the close view (R277), and that click hands the camera back from the director (R146, `hud.onShowBattle`). So the work of R292c to R296 is heard when the player takes the camera, and not while the game is watched.
- A check by ear, 20 seconds: music at 0 % and "Event sounds" off (the news would mask a faint rumble), Watch history, wait for a cut to a front. Is anything of the battle heard? Then zoom in until the guns begin; a zoom by hand ends the director's turn, and on a window under about 3,300 px wide no cut of its own reaches them.
- Recommend: a far-front layer for the views between the guns' 450 m a pixel and the whole theatre. Distant guns as dull thumps and a crackle with a long echo, in the band a small speaker plays (about 150 to 700 Hz), as many as the formations in contact in view, panned by where the front stands on the screen, under the news and the music. It adds to the rumble's rule; the 450 m a pixel of the shots themselves stays. Size: moderate.
- A decision inside it: for a phone's cut to have it, "far" has to go by how many km the view is across and not by m a pixel. That changes ADR-1219's "nothing above 2,000 m/px" (R292c).

### 2. The low cues and the music fall away on small speakers [measured; not heard]

On a laptop or a phone the death's toll and the capital's drums are nearly gone, the nuclear blast is no louder than a peace, and the music stands far behind the news.

Loudest moment of each cue (momentary LUFS, default volume):

| cue | full range | above 300 Hz | lost |
|---|---|---|---|
| peace | -21.5 | -21.7 | 0.2 dB |
| war | -23.9 | -24.1 | 0.2 dB |
| return | -23.8 | -25.0 | 1.2 dB |
| nuke | -17.8 | -25.6 | 7.8 dB |
| air | -27.6 | -35.0 | 7.4 dB |
| town | -33.6 | -36.8 | 3.2 dB |
| capital | -25.5 | -38.2 | 12.7 dB |
| death | -24.1 | -42.3 | 18.2 dB |

- For scale, a button's click is -42.6. On a small speaker the death cue is at a click's level, and the nuke, the loudest cue on full-range speakers (R292d's bar), is the fourth.
- The music whole (integrated LUFS): peace -28.5, crisis -29.8, war -25.9 full range; above 300 Hz -37.6, -41.9 and -37.0, 9 to 12 dB lost. With the phone's voicing (ADR-1221, addendum 3) -30.3, -32.9 and -30.2, but only a touch screen gets it (`(hover: none) and (pointer: coarse)`): a laptop's speakers get the music 7 to 9 dB quieter above 300 Hz than a phone does. It is your report of 6 December ("On mobile I hear the sound effects but not the music at all") left open for laptops.
- The battles: a tank gun is 12 dB over a rifle burst full range (-20.7 against -32.8) and 3 dB over it above 300 Hz (-29.8 against -32.8). R295 and R296 tell the two apart by more than level (the roll, the room), so this is a figure to listen for, not a finding.
- Recommend (a): a middle layer in each low cue. The bell's upper partials for the death, a stick's click on the capital's drums, a band of roar in the nuke, the engines' harmonics in the air's drone; and a test above 300 Hz for every cue (none loses more than about 6 dB, the nuke still the loudest there: R292d's bar on small speakers too). Size: small.
- Recommend (b), your decision: the music on a laptop. A browser cannot tell a laptop's speakers from a desk's, so either a setting ("Small speakers", a switch beside ADR-1224's volumes) or the voicing's harmonics always on at a lower level, which changes the desk's music a little.
- Sample 1 (headphones or full-range speakers needed: on a laptop both halves sound alike, which is the point).

### 3. At speed the news never stops, and the music is held down under it [measured in the running game; the air cue read from code]

At the default speed the news comes now and then. Two steps faster it is a knock or a drone every second or two, each pushing the music down 9 dB.

| speed | replay from 1941: cues a minute | music ducked | seed 99: cues a minute | music ducked |
|---|---|---|---|---|
| x5, a day a second (the default) | 2.7 | 6 % of the time | 11.3 | 30 % |
| x7, four days a second | 24.6 | 61 % | 33.3 | 87 % |
| Max | 37.9 | 82 % | 50.5 | 99 % |

- These are counts of one 90 s stretch of each world at each speed, not a game's average.
- Most of them are the soft ones: at Max in the replay 51 of 57 were the town's knock or the air's drone, and each ducks the music as a declaration of war does (`MUSIC_DUCK` 0.35; -8.7 dB measured over a run of a cue a second).
- The month's air tally still sounds its drone when the ticker does not show its row: R280 took the tallies off the ticker while a headline is there (`tickerRows`, `src/worker/historyRows.ts`), and `tickerNews` still sends the kind to the sound.
- On 6 December you wrote that the cues were "overpowering" while you tried to listen to the music (ADR-1224). The switch and the sounds' own volume answered that; this is the part that remains with the cues on.
- Recommend: duck by the cue's weight (the town and the air not at all, or a little), at most one soft cue in some seconds of real time whatever the speed, and no sound for a tally the ticker does not show. The loud ones (war, peace, nuke, capital, death) as they are. Size: small.
- Two of these change recorded rules, both yours to change: the duck by weight changes ADR-1220 (4) (every cue ducks the music, to 0.35), and a floor in real seconds changes ADR-1219's cooldown (R292a: by the cue's own length). The tally's silence changes neither.
- Sample 4: a minute of the replay's news at x7 over the music, as logged.

### 4. The war's music is twenty seconds, repeated [read from code, checked by render]

- The war layer's phrase k + 2 is phrase k note for note (98 notes): `musicPhrase`'s war branch takes its chords from the count and never asks the hash that moves the peace's bells and the crisis's high tones (`src/shared/music.ts`). Rendered, one 20 s cycle's spectrum is 0.987 like the next. The crisis changes 4 of its 32 notes a phrase (12 s), the peace 8 of 19 over a 32 s round of chords.
- The replay's 1942 to 1944 is at tension 1.00 (ADR-1220): the war layer alone, 18 minutes at the default speed, the same 20 s 55 times.
- To hear it: the music page (R309), the war layer alone for two minutes.
- Recommend, inside ADR-1220 (no tune, no file, the choices from the hash so a test reads them): more chords and voicings chosen by the hash; the layer in sections that come and go by the phrase (strings alone, with timpani, with brass, a bar of rest); the timpani's figure varied; and between tension 0.75 and 1 (the share of the nation's men on its fronts, ADR-1221) the arrangement thickening, so a quiet front and a great battle are not the same music. Size: moderate.

## Smaller flaws

5. **Every shot is the same shot** [measured]. Two plays of a voice are the same sound: rifle bursts 0.95 to 1.00 alike sample for sample (median 0.98), flak 0.99 to 1.00, levels within 1.5 dB. The variation is 30 cents and 15 % of level, and the noise is cut from the same place each time (`playNotes`: its place depends on the note alone). Recommend three or four variants a voice (single shots, bursts of other lengths, a shell's other landing), the noise's place from the play's hash, wider pitch and timing. Small. Sample 3.
6. **The main volume changes the mix** [measured; read from code]. It stands before the compressor, so loud and quiet sounds do not follow it alike: from 100 % down to 25 % the music and the cues fall 12 dB and a close fight 6.7 dB. A battle is 13 dB over the music at the default and 9 at 100 %, and the specs pin the battle's balance at full volume only (`renderBattleMix` makes its graph at volume 1). The steps are uneven too: 25, 50, 75 and 100 % are -12, -6, -2.5 and 0 dB. Recommend the volume after the dynamics, one balance at every volume, and steps even in dB; ADR-1224's five steps and their names stay. Small to build, but it has a price: one of the two balances goes. Keep full volume's (the one the specs pin) and at the default a close fight comes down about 4 dB against the music and the cues. Keep the default's and at 100 % either the music and the cues are about 4 dB quieter than today's, or the fight 4 dB louder, past where the limiter holds it now. I would keep full volume's: it moves the default toward the music, the direction of your report of 6 December ("the music is too quiet, even on PC"). Which balance you have been hearing depends on your own main volume, which I do not know.

## Yours to decide

7. **The blast for news with no blast** [read from code; a choice its comments record, R133 and PLAN 7.37i]. A new nuclear power and a bomber stopped (`NuclearPower`, `NukeIntercepted`) play the nuke's cue, the loudest there is. Another cue for the two would keep the blast for a blast.
8. **The heartbeat and the timpani are in two tempos** [read from code; taste]. The crisis's heartbeat comes every 1.20 s, the war's timpani every 1.25 s; both sound between tension 0.55 and 0.84, and drift through each other every 30 s. It may read as unease or as a mistake. Two constants lock them (a heartbeat of 1.25 s, a crisis phrase of 12.5 s). Sample 2 (the heartbeat is under 90 Hz: headphones).
9. **The music answers in days of the game** [computed from `easeTension`; a change of ADR-1220 (2)]. War coming to a nation played in a quiet world (its tension from 0.05 to between 0.75 and 1 by the share of its men on its fronts, ADR-1221): the crisis leads after about 9 to 13 days and the war after 36 to 90 (49 with half its men on the fronts). That is 9 to 13 s and 36 to 90 s at the default speed, 3.5 to 5 min and 14 to 36 min at an hour a second. A war not fought within ten days stays the crisis, as decided. ADR-1220 eased it over game months "so a short war does not swing it"; the nation's own change (ADR-1221's rules) could ease in real seconds and the world's stay as it is.
10. **In a hidden tab the news goes on** [read from code]. The music and the battles stop on a hidden page (ADR-1220 (5), ADR-1219); `Sound.play` asks nothing of it. With the page's hidden flag forced, 8 and 17 cues sounded in 20 s at Max; not tried in a real background tab. Silence them, or keep them as word that something happened?
11. **No sound of your own nation's** [read from code]. The played nation's alerts (R281) have no sound of their own: a war declared on you is the same cue as any war's, your nation's end the death cue any nation gets, and an army massing on your border the town's knock (soft by R122's choice, whoever's border).
12. **No sound at all**: the title screen, pause and the speed's keys.

## A risk, not something heard

13. **A close fight's sound is costly to make** [measured on one desktop, i7-13700KF, a made-up worst case; no phone tried]. A fight at the cap of 24 voices a second takes 21 % of one core's time to render and the music 4 %. Played live, four such fights at once were clean, six broke up (8.65 s of gaps in 10 s by Chrome's own count), four with four musics lost 2.2 s. So this desktop has four times what the worst case needs; a phone has a fraction of that core, and how small a fraction I did not measure. Have you heard a crackle or a stutter zoomed into a big fight on a phone? If so: the battle voices rendered once into buffers. A sketch of that was 4.4 times cheaper (4.8 % against 21 %) at the same loudness, and buffers are also where variants (5) would live.

## Small points

- The music is nearly one channel: left and right 0.67 (peace), 0.78 (crisis) and 0.91 (war) alike. The detuned pairs could be panned apart.
- Between the layers the mix dips about 3 dB (-31.4 at tension 0.25 and -31.0 at 0.65, against -28.5 at 0 and -25.9 at 1): the cross-fades are straight lines, and the war alone is 3 to 4 dB over the others.
- All three layers are made all the time, heard or not (4.1 % of a core at tension 0 and at 1).
- The music is scheduled 0.4 s ahead: a 1 s hold of the page made 11 notes up to 0.5 s late, a 0.3 s hold none. The longest hold in nine minutes of the game here was 0.18 s, so it is safe on this machine; a longer look-ahead costs nothing.
- With "Event sounds" off, choosing the main or the sounds' volume plays nothing to judge it by (the preview is the peace cue).
- `unlock` resumes a context that is `suspended`; iOS Safari also has `interrupted` (after a call or a lock). Worth a look on an iPhone; not verifiable here.
- The phone's voicing goes by the pointer, so headphones on a phone get it too, and a laptop's speakers do not (2 (b)).

## Not checked

Real speakers, a real phone, iOS, a real background tab, Firefox and Safari; how any of it sounds. The repo's sound specs were read and not re-run.

## Samples

In `.cache/soundReview/`:

1. `1-war-death-capital-nuke-then-on-a-small-speaker.mp3` (26 s): four cues as rendered, then above 300 Hz. Headphones or full-range speakers.
2. `2-music-at-tension-0.65-heartbeat-against-timpani.mp3` (40 s). Headphones.
3. `3-four-tank-guns-then-four-rifle-bursts.mp3` (20 s): the sameness of 5.
4. `4-a-minute-of-news-at-x7-over-the-music.mp3` (64 s): 3.

## What I would take

The four at the top as a batch, the two small ones first: 2 (a) and 3, then 1, then 4. With them 5 and 6, which are small (6 with its choice of balance). 7 to 12 are yours to decide one by one, and 13 waits on what you have heard on a phone. 1 and 3 each hold a change of a recorded rule, named in the item.
