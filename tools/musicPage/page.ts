// The music page (tools/musicPage, R309): the game's own music code played in a page of its own; `build.ts` bundles this.
import { makeBus, playNotes, type Bus } from '../../src/app/sound';
import { Music } from '../../src/app/music';
import { layerLevels, warWeight, type MusicLayer } from '../../src/shared/music';
import { CUE_NOTES, CUE_WET, notesSeconds, volumeGain, type Cue } from '../../src/shared/sound';

type Rec = 'peace' | 'crisis' | 'war' | 'adaptive';
const RECS: { id: Rec; name: string; text: string }[] = [
  { id: 'peace', name: 'Peace', text: 'Slow chords in D major with stray bells. What a world at peace hears.' },
  { id: 'crisis', name: 'Crisis', text: 'A low drone, a heartbeat, high tones that beat. A world close to war, or a war not yet fought.' },
  { id: 'war', name: 'War', text: 'Low strings in eighths at 96 bpm, phrase by phrase alone over a held bass, with timpani, or in full with a snare roll and brass; no two phrases running alike (R314). Fuller with the tension lever above 75 %.' },
  { id: 'adaptive', name: 'Following the world', text: 'All three mixed by the tension lever, as the game mixes them.' },
];

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const range = (id: string): number => Number(($(id) as HTMLInputElement).value) / 100;

let ctx: AudioContext | null = null;
let bus: Bus;
let music: Music;
let analyser: AnalyserNode;
let playing: Rec | null = null;

function solo(r: Rec): Record<MusicLayer, number> {
  return { peace: r === 'peace' ? 1 : 0, crisis: r === 'crisis' ? 1 : 0, war: r === 'war' ? 1 : 0 };
}

async function boot(): Promise<void> {
  if (!ctx) {
    ctx = new AudioContext();
    bus = makeBus(ctx, range('vol'));
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    bus.out.connect(analyser);
    music = new Music(bus, range('mvol'), range('tension'));
    setInterval(() => music.step(playing !== null && !document.hidden), 100);
  }
  if (ctx.state !== 'running') await ctx.resume();
}

function start(r: Rec): void {
  playing = r;
  if (r === 'adaptive') music.setTension(range('tension'), true);
  else music.setLevels(solo(r), warWeight(range('tension')));
  music.step(true, true);
  render();
}

function stop(): void {
  playing = null;
  music.step(false);
  render();
}

function cue(c: Cue): void {
  const t = bus.ctx.currentTime + 0.02;
  playNotes(bus, CUE_NOTES[c], t, bus.cues, CUE_WET[c]);
  music.duckFor(t, notesSeconds(CUE_NOTES[c]));
}

function render(): void {
  $('recs').innerHTML = RECS.map(
    (r) => `<button class="rec" data-id="${r.id}" aria-pressed="${playing === r.id}"><span class="dot" aria-hidden="true"></span><span><h2>${r.name}</h2><p>${r.text}</p></span></button>`,
  ).join('');
  const r = RECS.find((x) => x.id === playing);
  $('nowName').textContent = r ? r.name : 'nothing';
  $('nowNote').textContent = playing === 'adaptive' ? mixText() : playing === 'war' ? fullText() : r ? 'Plays until stopped' : 'Press a record to start';
  ($('stop') as HTMLButtonElement).disabled = !playing;
}

function mixText(): string {
  const l = layerLevels(range('tension'));
  return `peace ${Math.round(l.peace * 100)} %, crisis ${Math.round(l.crisis * 100)} %, war ${Math.round(l.war * 100)} %`;
}

/** The war alone: how full its phrases are made at the tension lever (R314). */
function fullText(): string {
  const w = warWeight(range('tension'));
  return w > 0 ? `Plays until stopped; fullness ${Math.round(w * 100)} %, by the tension lever` : 'Plays until stopped; fuller with the tension lever above 75 %';
}

const cv = $('scope') as HTMLCanvasElement;
function draw(): void {
  const W = cv.clientWidth;
  const H = cv.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.strokeStyle = 'rgba(169,208,142,.12)';
  g.lineWidth = 1;
  for (let x = 0; x <= W; x += W / 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y <= H; y += H / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  if (analyser) {
    const f = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(f);
    const bins = 64;
    const bw = W / bins;
    g.fillStyle = 'rgba(169,208,142,.18)';
    for (let i = 0; i < bins; i++) {
      const v = f[Math.floor((i / bins) ** 2 * 400)]! / 255;
      g.fillRect(i * bw + 1, H - v * H * 0.6, bw - 2, v * H * 0.6);
    }
    const d = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(d);
    g.strokeStyle = playing ? '#c6f08f' : 'rgba(169,208,142,.5)';
    g.lineWidth = 2;
    g.shadowColor = '#a9d08e';
    g.shadowBlur = 8;
    g.beginPath();
    for (let i = 0; i < d.length; i++) {
      const x = (i / (d.length - 1)) * W;
      const y = H / 2 - d[i]! * H * 1.6;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
    g.shadowBlur = 0;
  } else {
    g.strokeStyle = 'rgba(169,208,142,.5)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  }
  requestAnimationFrame(draw);
}

$('recs').addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest<HTMLElement>('.rec');
  if (!b) return;
  const id = b.dataset['id'] as Rec;
  boot().then(() => (playing === id ? stop() : start(id))).catch(() => {});
});
$('stop').addEventListener('click', () => { if (ctx) stop(); });
for (const c of ['war', 'peace', 'death'] as const) $(`cue-${c}`).addEventListener('click', () => { boot().then(() => cue(c)).catch(() => {}); });
$('vol').addEventListener('input', () => {
  $('volVal').textContent = `${Math.round(range('vol') * 100)}%`;
  if (ctx) bus.out.gain.value = volumeGain(range('vol'));
});
$('mvol').addEventListener('input', () => {
  $('mvolVal').textContent = `${Math.round(range('mvol') * 100)}%`;
  if (ctx) music.volume = range('mvol');
});
$('tension').addEventListener('input', () => {
  $('tensionVal').textContent = `${Math.round(range('tension') * 100)}%`;
  if (playing === 'adaptive') { music.setTension(range('tension')); $('nowNote').textContent = mixText(); }
  if (playing === 'war') { music.setLevels(solo('war'), warWeight(range('tension'))); $('nowNote').textContent = fullText(); }
});
render();
draw();
