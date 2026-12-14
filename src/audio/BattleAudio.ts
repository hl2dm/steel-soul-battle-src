/**
 * Synthesizes the hero unit's Heroic Battle Theme ("original heroic" inspired brass & overdrive lead)
 * plus frame-accurate greatsword Sakuga Sound Effects!
 */

export type SfxId =
  | 'katana_gleam'
  | 'blade_extend'
  | 'cutin_slash'
  | 'eye_glint'
  | 'demon_roar'
  | 'violet_lightning'
  | 'light_pillar'
  | 'genga_roar'
  | 'colossal_cleave'
  | 'critical_ring'
  | 'golden_eruption'
  | 'grand_explosion'
  | 'arm_cross'
  // N+M cut-in layer (played on top of the Grok clips)
  | 'blade_swing'
  | 'wave_crescent'
  | 'beam_hum'
  | 'missile_salvo'
  | 'rifle_burst'
  | 'plasma_dash'
  | 'cut_whoosh'
  | 'impact_crunch'
  | 'energy_impact'
  | 'shield_clang'
  | 'evade_whoosh'
  | 'boom_cascade'
  | 'railgun_fire'
  | 'gravity_cannon'
  | 'funnel_pods'
  | 'shuriken_spin'
  | 'lava_cannon'
  | 'axe_cleave'
  // tactical map UI blips
  | 'ui_tick'
  | 'ui_select'
  | 'ui_confirm'
  | 'ui_move'
  | 'ui_cancel'
  | 'ui_engage'
  | 'ui_heal';

export class BattleAudio {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private ensureCtx(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.8;
        this.sfxBus.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  /** Called from every user gesture: unlocks Web Audio and starts the battle BGM on the first one. */
  public unlock(): void {
    this.ensureCtx();
    this.startBgm();
  }

  // ---- ACE 1.5 battle BGM: gapless Web Audio loop with sidechain ducking under the pilot voices ----
  public static readonly BGM_URL = './audio/srw_battle_bgm.mp3';
  private bgmBuf: AudioBuffer | null = null;
  private bgmLoading = false;
  private bgmSrc: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  /** BGM on/off (master mute also silences it) */
  public bgmOn = true;
  /** true while a battle cut-in is on screen (BGM 0.36), false on the map (0.30) */
  public battleMix = false;
  private bgmLevel = 0;
  private bgmTarget = 0;

  private loadBgm(): void {
    if (this.bgmLoading || !this.ctx) return;
    this.bgmLoading = true;
    const ctx = this.ctx;
    fetch(BattleAudio.BGM_URL)
      .then((r) => {
        if (!r.ok) throw new Error('bgm ' + r.status);
        return r.arrayBuffer();
      })
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => {
        this.bgmBuf = buf;
        this.startBgm();
      })
      .catch(() => {
        this.bgmLoading = false;
      });
  }

  /** Per-frame mix: map 0.30 / battle 0.36, ducked to 0.20 while a pilot line is speaking. */
  public tick(dt: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const target = !this.enabled || !this.bgmOn || !this.bgmSrc ? 0 : this.voiceBusy() ? 0.2 : this.battleMix ? 0.36 : 0.3;
    this.bgmTarget = target;
    // fast duck (~0.1 s) when a voice starts, gentle glide back up (~0.5 s) when it ends
    const speed = target < this.bgmLevel ? 1.6 : 0.32;
    const step = speed * Math.min(0.05, dt);
    this.bgmLevel = target > this.bgmLevel ? Math.min(target, this.bgmLevel + step) : Math.max(target, this.bgmLevel - step);
    this.bgmGain.gain.setValueAtTime(this.bgmLevel, this.ctx.currentTime);
  }

  public bgmState(): { loaded: boolean; playing: boolean; level: number; target: number; ctx: string } {
    return {
      loaded: !!this.bgmBuf,
      playing: !!this.bgmSrc,
      level: Number(this.bgmLevel.toFixed(3)),
      target: this.bgmTarget,
      ctx: this.ctx ? this.ctx.state : 'none',
    };
  }

  /** True once a user gesture has let the browser start audio. */
  public get unlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  // ---- Generated voice lines (public/voice/*.mp3) ----
  private voices = new Map<string, HTMLAudioElement>();
  private currentVoice: HTMLAudioElement | null = null;

  public loadVoices(ids: string[]): void {
    for (const id of ids) {
      if (this.voices.has(id)) continue;
      const a = new Audio('./voice/' + id + '.mp3');
      a.preload = 'auto';
      this.voices.set(id, a);
    }
  }

  /** Voice-line switch (board top bar 🔊 / 🔇); independent of the clip sound. */
  public voiceEnabled = true;

  public playVoice(id: string): void {
    const log = ((window as unknown as Record<string, unknown>).__VOICE_LOG__ ??= []) as { id: string; t: number; played: boolean; why?: string }[];
    const why = !this.voiceEnabled ? 'voice-off' : !this.enabled ? 'sound-off' : !this.unlocked ? 'locked' : '';
    if (why) {
      log.push({ id, t: performance.now(), played: false, why });
      return;
    }
    if (!this.voices.has(id)) this.loadVoices([id]);
    const a = this.voices.get(id)!;
    this.stopVoice();
    a.muted = false;
    a.currentTime = 0;
    a.volume = 1;
    const entry: { id: string; t: number; played: boolean; ended?: boolean; stopped?: boolean; dur?: number } = { id, t: performance.now(), played: true };
    a.onended = () => {
      entry.ended = true;
      entry.dur = Number(((performance.now() - entry.t) / 1000).toFixed(2));
    };
    a.play().catch(() => {});
    this.currentVoice = a;
    this.currentEntry = entry;
    log.push(entry);
  }

  private currentEntry: { stopped?: boolean; ended?: boolean } | null = null;

  /** A voice line is still audibly playing. */
  public voiceBusy(): boolean {
    const a = this.currentVoice;
    return !!a && !a.paused && !a.ended;
  }

  public stopVoice(): void {
    if (this.currentVoice) {
      if (!this.currentVoice.ended && !this.currentVoice.paused && this.currentEntry) this.currentEntry.stopped = true;
      this.currentVoice.pause();
      this.currentVoice = null;
      this.currentEntry = null;
    }
  }

  public setVoicePaused(paused: boolean): void {
    const a = this.currentVoice;
    if (!a || a.ended) return;
    if (paused && !a.paused) a.pause();
    else if (!paused && a.paused && this.enabled) a.play().catch(() => {});
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) {
      this.stopVoice();
      this.stopBgm();
    } else {
      this.startBgm();
    }
  }

  /** The oscillator BGM is disabled: sound now comes from the generated clips and voice lines. */
  private static readonly SYNTH_BGM = false;

  public startBgm(): void {
    if (!this.enabled || !this.bgmOn) return;
    this.ensureCtx();
    const ctx = this.ctx;
    if (ctx && !this.bgmSrc) {
      if (!this.bgmBuf) this.loadBgm();
      else {
        if (!this.bgmGain) {
          this.bgmGain = ctx.createGain();
          this.bgmGain.gain.value = 0;
          this.bgmGain.connect(ctx.destination);
        }
        const src = ctx.createBufferSource();
        src.buffer = this.bgmBuf;
        src.loop = true;
        src.connect(this.bgmGain);
        src.start();
        this.bgmSrc = src;
        this.bgmLevel = 0;
      }
    }
    this.startSynthBgm();
  }

  private startSynthBgm(): void {
    if (!BattleAudio.SYNTH_BGM) return;
    if (!this.enabled) return;
    this.unlock();
    if (this.bgmTimer !== null) return;

    this.bgmStep = 0;
    const tempoMs = 128;

    // Heroic Symphonic Brass / Samurai Super-Robot Motif (D minor -> Bb -> C -> D!)
    const leadNotes = [
      293.7, 0, 440.0, 0, 392.0, 349.2, 329.6, 0,
      349.2, 392.0, 440.0, 0, 523.3, 0, 466.2, 440.0,
      392.0, 0, 587.3, 0, 523.3, 466.2, 440.0, 0,
      466.2, 440.0, 392.0, 329.6, 293.7, 0, 220.0, 0,
    ];
    const bassNotes = [
      146.8, 146.8, 293.7, 146.8, 174.6, 174.6, 349.2, 174.6,
      196.0, 196.0, 392.0, 196.0, 110.0, 110.0, 220.0, 138.6,
    ];

    this.bgmTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const lead = leadNotes[this.bgmStep % leadNotes.length];
      const bass = bassNotes[this.bgmStep % bassNotes.length];
      const dur = (tempoMs / 1000) * 0.86;

      if (lead > 0) {
        this.osc('sawtooth', lead, lead, dur, 0.048, now);
        this.osc('square', lead * 0.5, lead * 0.5, dur * 0.9, 0.026, now);
      }
      if (bass > 0) {
        this.osc('triangle', bass, bass, dur * 0.95, 0.07, now);
      }
      if (this.bgmStep % 4 === 0) {
        this.noiseBurst(0.045, 0.03, now, 1800);
      }
      this.bgmStep++;
    }, tempoMs);
  }

  public stopBgm(): void {
    if (this.bgmSrc) {
      try {
        this.bgmSrc.stop();
      } catch {
        /* already stopped */
      }
      this.bgmSrc.disconnect();
      this.bgmSrc = null;
      this.bgmLevel = 0;
      if (this.bgmGain && this.ctx) this.bgmGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public playSfx(id: SfxId): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const slog = ((window as unknown as Record<string, unknown>).__SFX_LOG__ ??= []) as { id: string; t: number }[];
    if (slog.length > 400) slog.splice(0, 200);
    slog.push({ id, t: performance.now() });

    switch (id) {
      // ---------- N+M cut-in layer ----------
      case 'blade_swing':
        this.osc('sawtooth', 1400, 180, 0.26, 0.15, now);
        this.noiseBurst(0.32, 0.2, now, 5200);
        this.osc('sine', 2600, 2500, 0.32, 0.06, now + 0.06);
        break;
      case 'wave_crescent':
        this.osc('sine', 300, 1300, 0.36, 0.13, now);
        this.noiseBurst(0.42, 0.16, now + 0.05, 3600);
        this.osc('triangle', 1760, 1760, 0.3, 0.05, now + 0.1);
        break;
      case 'beam_hum':
        this.osc('sawtooth', 110, 160, 0.95, 0.1, now);
        this.osc('sine', 880, 1760, 0.85, 0.07, now);
        this.noiseBurst(0.7, 0.07, now + 0.45, 6500);
        this.osc('square', 220, 330, 0.5, 0.05, now + 0.45);
        break;
      case 'missile_salvo':
        for (let i = 0; i < 6; i++) {
          this.noiseBurst(0.09, 0.2, now + i * 0.07, 2600);
          this.osc('square', 640, 120, 0.11, 0.08, now + i * 0.07);
        }
        this.noiseBurst(0.7, 0.06, now + 0.1, 1400);
        break;
      case 'rifle_burst':
        for (let i = 0; i < 3; i++) {
          this.osc('square', 1800, 300, 0.08, 0.13, now + i * 0.14);
          this.noiseBurst(0.1, 0.2, now + i * 0.14, 4200);
        }
        break;
      case 'plasma_dash':
        this.osc('sawtooth', 200, 900, 0.46, 0.13, now);
        this.noiseBurst(0.5, 0.16, now, 2300);
        this.osc('sine', 1500, 400, 0.42, 0.07, now + 0.05);
        break;
      case 'cut_whoosh':
        this.noiseBurst(0.17, 0.15, now, 6500);
        this.osc('sine', 2100, 500, 0.13, 0.05, now);
        break;
      case 'impact_crunch':
        this.osc('square', 180, 40, 0.26, 0.24, now);
        this.noiseBurst(0.24, 0.28, now, 3300);
        this.osc('sawtooth', 3200, 900, 0.09, 0.09, now);
        break;
      case 'energy_impact':
        this.osc('sine', 1300, 200, 0.3, 0.2, now);
        this.noiseBurst(0.3, 0.26, now, 5200);
        this.osc('square', 120, 40, 0.32, 0.2, now);
        break;
      case 'shield_clang':
        this.noiseBurst(0.06, 0.2, now, 7500);
        this.osc('triangle', 1320, 1300, 0.55, 0.18, now);
        this.osc('sine', 2640, 2600, 0.45, 0.1, now);
        this.osc('sine', 1980, 1900, 0.65, 0.08, now + 0.01);
        break;
      case 'evade_whoosh':
        this.noiseBurst(0.34, 0.18, now, 4600);
        this.osc('sine', 600, 1900, 0.3, 0.06, now);
        break;
      case 'boom_cascade':
        for (let i = 0; i < 3; i++) {
          const t0 = now + [0, 0.12, 0.25][i];
          this.osc('sawtooth', 130, 34, 0.5, 0.2, t0);
          this.noiseBurst(0.55, 0.24, t0, 760);
          this.osc('sine', 62, 30, 0.6, 0.26, t0);
        }
        break;
      case 'railgun_fire':
        // twin rail charge whine then two heavy kinetic cracks
        this.osc('sawtooth', 300, 2400, 0.55, 0.06, now);
        for (let i = 0; i < 2; i++) {
          const t0 = now + 0.55 + i * 0.12;
          this.osc('square', 900, 60, 0.28, 0.22, t0);
          this.noiseBurst(0.3, 0.26, t0, 4200);
          this.osc('sine', 80, 35, 0.4, 0.22, t0);
        }
        break;
      case 'gravity_cannon':
        // low dark-matter charge rumble rising into a wide warbling discharge
        this.osc('sawtooth', 55, 110, 1.0, 0.16, now);
        this.osc('sine', 40, 30, 1.2, 0.2, now);
        this.osc('triangle', 220, 660, 0.9, 0.06, now + 0.2);
        this.noiseBurst(0.9, 0.12, now + 0.6, 900);
        break;
      case 'funnel_pods':
        // six pods whirring out, each with a little ping
        for (let i = 0; i < 6; i++) {
          this.osc('sine', 1600 + i * 120, 900 + i * 60, 0.16, 0.05, now + i * 0.11);
          this.noiseBurst(0.12, 0.05, now + i * 0.11, 6000);
        }
        break;
      case 'shuriken_spin':
        // five electric stars whirring past, each with a bright zip
        for (let i = 0; i < 5; i++) {
          const t0 = now + i * 0.09;
          this.osc('sawtooth', 2400 - i * 80, 700, 0.14, 0.05, t0);
          this.osc('sine', 3200, 1800, 0.1, 0.04, t0);
          this.noiseBurst(0.1, 0.06, t0, 7000);
        }
        break;
      case 'lava_cannon':
        // molten core charge roar into a thick bubbling discharge
        this.osc('sawtooth', 70, 160, 0.9, 0.16, now);
        this.osc('sine', 45, 32, 1.3, 0.22, now);
        this.noiseBurst(1.0, 0.16, now + 0.5, 650);
        this.osc('square', 180, 60, 0.6, 0.08, now + 0.6);
        break;
      case 'axe_cleave':
        // heavy burning swing whoosh and a crushing low thud
        this.noiseBurst(0.4, 0.14, now, 1800);
        this.osc('sawtooth', 240, 50, 0.45, 0.16, now + 0.25);
        this.osc('sine', 70, 28, 0.6, 0.26, now + 0.3);
        this.noiseBurst(0.5, 0.2, now + 0.3, 900);
        break;
      // ---------- tactical map UI ----------
      case 'ui_tick':
        this.osc('sine', 2400, 2300, 0.03, 0.025, now);
        break;
      case 'ui_select':
        this.osc('sine', 1320, 1320, 0.09, 0.07, now);
        this.osc('sine', 1980, 1980, 0.13, 0.06, now + 0.06);
        break;
      case 'ui_confirm':
        this.osc('sine', 1760, 1760, 0.07, 0.05, now);
        break;
      case 'ui_move':
        this.noiseBurst(0.32, 0.07, now, 1800);
        this.osc('sawtooth', 180, 420, 0.3, 0.035, now);
        break;
      case 'ui_cancel':
        this.osc('square', 660, 330, 0.13, 0.045, now);
        break;
      case 'ui_engage':
        this.osc('square', 1320, 1320, 0.08, 0.07, now);
        this.osc('square', 1320, 1320, 0.08, 0.07, now + 0.13);
        this.osc('sawtooth', 220, 440, 0.3, 0.05, now + 0.26);
        break;
      case 'ui_heal':
        [1046.5, 1318.5, 1568].forEach((f, i) => this.osc('sine', f, f, 0.22, 0.06, now + i * 0.08));
        break;
      case 'katana_gleam':
        this.osc('sine', 1760, 3520, 0.28, 0.14, now);
        this.osc('triangle', 2637, 2637, 0.35, 0.1, now + 0.03);
        break;
      case 'blade_extend':
        for (let i = 0; i < 6; i++) {
          this.osc('sawtooth', 420 + i * 140, 980 + i * 180, 0.09, 0.12, now + i * 0.055);
        }
        this.noiseBurst(0.35, 0.1, now, 2400);
        break;
      case 'cutin_slash':
        this.osc('sawtooth', 980, 220, 0.22, 0.18, now);
        this.noiseBurst(0.18, 0.14, now, 3200);
        break;
      case 'eye_glint':
        this.osc('sine', 2093, 4186, 0.42, 0.16, now);
        this.osc('sine', 3136, 3136, 0.48, 0.12, now + 0.04);
        break;
      case 'demon_roar':
        this.osc('sawtooth', 165, 72, 0.65, 0.24, now);
        this.osc('square', 220, 98, 0.6, 0.16, now + 0.04);
        this.noiseBurst(0.55, 0.14, now, 650);
        break;
      case 'violet_lightning':
        for (let i = 0; i < 5; i++) {
          this.noiseBurst(0.11, 0.16, now + i * 0.09, 2800);
          this.osc('sawtooth', 1320 - i * 160, 240, 0.1, 0.13, now + i * 0.09);
        }
        break;
      case 'light_pillar':
        this.osc('sine', 220, 880, 0.85, 0.16, now);
        this.osc('triangle', 440, 1320, 0.9, 0.13, now + 0.06);
        break;
      case 'genga_roar':
        this.osc('sawtooth', 280, 95, 0.55, 0.25, now);
        this.osc('sawtooth', 560, 180, 0.5, 0.2, now);
        this.noiseBurst(0.45, 0.22, now, 1100);
        break;
      case 'colossal_cleave':
        this.osc('sawtooth', 720, 42, 0.65, 0.28, now);
        this.noiseBurst(0.55, 0.26, now, 900);
        break;
      case 'critical_ring':
        this.osc('sine', 1568, 3136, 0.35, 0.18, now);
        this.osc('triangle', 2349, 2349, 0.45, 0.15, now + 0.05);
        break;
      case 'golden_eruption':
        this.osc('sawtooth', 130, 520, 0.75, 0.2, now);
        this.noiseBurst(0.7, 0.2, now, 1400);
        break;
      case 'grand_explosion':
        this.osc('sawtooth', 110, 32, 1.1, 0.3, now);
        this.noiseBurst(1.15, 0.28, now, 520);
        break;
      case 'arm_cross':
        this.osc('triangle', 190, 58, 0.26, 0.26, now);
        this.osc('sine', 1760, 2640, 0.32, 0.12, now + 0.12);
        break;
    }
  }

  private osc(
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    peak: number,
    t0: number
  ): void {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(22, f1), t0 + dur);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(this.sfxBus ?? this.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  private noiseBurst(dur: number, peak: number, t0: number, cutoffHz: number): void {
    if (!this.ctx) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoffHz, t0);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peak, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxBus ?? this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }
}
