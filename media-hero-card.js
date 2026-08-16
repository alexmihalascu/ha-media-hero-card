/**
 * Media Hero Card — card de redare pentru Home Assistant
 *
 * Coperta devine fundalul cardului. Butoanele afișate se aleg din masca
 * supported_features a entității, deci nu apar comenzi pe care aparatul nu le
 * acceptă. Când nu se redă nimic, cardul se strânge la o stare de repaus.
 */

const VERSION = '1.1.0';

/* MediaPlayerEntityFeature, din backend-ul Home Assistant. */
const F = {
  PAUSE: 1, SEEK: 2, VOLUME_SET: 4, VOLUME_MUTE: 8,
  PREVIOUS_TRACK: 16, NEXT_TRACK: 32, TURN_ON: 128, TURN_OFF: 256,
  VOLUME_STEP: 1024, SELECT_SOURCE: 2048, STOP: 4096, PLAY: 16384,
  SHUFFLE_SET: 32768, REPEAT_SET: 262144,
};

const ACTIV = ['playing', 'paused', 'buffering', 'on', 'idle'];

const timp = (s) => {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${m}:${String(ss).padStart(2, '0')}`;
};

class MediaHeroCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._built = false;
    this._raf = null;
    this._visible = true;
  }

  setConfig(config) {
    if (!config || !config.entity || !config.entity.startsWith('media_player.')) {
      throw new Error('Trebuie o entitate media_player. Exemplu: entity: media_player.chromecast');
    }
    this._config = {
      name: null,
      idle_text: 'Nimic în redare',
      ...config,
    };
    this._built = false;
  }

  getCardSize() { return 7; }

  static getStubConfig() {
    return { type: 'custom:media-hero-card', entity: 'media_player.chromecast' };
  }

  connectedCallback() {
    this._io = new IntersectionObserver((e) => {
      this._visible = e[0].isIntersecting;
      this._pump();
    }, { threshold: 0.01 });
    this._io.observe(this);
  }

  disconnectedCallback() {
    if (this._io) this._io.disconnect();
    this._stop();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._built) this._build();
    this._update();
  }

  /* ---------- utilitare ---------- */

  get _s() { return this._hass ? this._hass.states[this._config.entity] : undefined; }

  _are(bit) {
    const s = this._s;
    return !!s && (Number(s.attributes.supported_features || 0) & bit) === bit;
  }

  _call(service, data = {}) {
    this._hass.callService('media_player', service, { entity_id: this._config.entity, ...data });
    if (navigator.vibrate) navigator.vibrate(8);
  }

  get _reduced() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* Pozitia raportata are un moment de referinta. Intre actualizari o extrapolez,
     altfel bara ar sari din 10 in 10 secunde. */
  _pozitie() {
    const s = this._s;
    if (!s) return null;
    const a = s.attributes;
    if (a.media_position == null) return null;
    let p = Number(a.media_position);
    if (s.state === 'playing' && a.media_position_updated_at) {
      const de_atunci = (Date.now() - Date.parse(a.media_position_updated_at)) / 1000;
      if (Number.isFinite(de_atunci) && de_atunci > 0) p += de_atunci;
    }
    const d = Number(a.media_duration);
    return Number.isFinite(d) && d > 0 ? Math.min(p, d) : p;
  }

  /* ---------- structura ---------- */

  _build() {
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }

        ha-card {
          position: relative;
          overflow: hidden;
          padding: 0;
          --fg: var(--primary-text-color);
          --fg-soft: var(--secondary-text-color);
        }
        ha-card.reda { --fg: #fff; --fg-soft: rgba(255,255,255,0.76); }

        /* coperta, marita si neclara, tine loc de fundal */
        .fundal {
          position: absolute; inset: -30px;
          background-size: cover; background-position: center;
          filter: blur(28px) saturate(1.5);
          transform: scale(1.12);
          opacity: 0;
          transition: opacity 700ms ease, background-image 400ms ease;
        }
        ha-card.reda .fundal { opacity: 1; }
        ha-card.reda.misca .fundal { animation: deriva 26s ease-in-out infinite alternate; }
        @keyframes deriva {
          from { transform: scale(1.12) translate3d(0,0,0); }
          to   { transform: scale(1.22) translate3d(-14px,-10px,0); }
        }

        .voal {
          position: absolute; inset: 0;
          background: linear-gradient(180deg, rgba(0,0,0,0.28), rgba(0,0,0,0.62));
          opacity: 0;
          transition: opacity 700ms ease;
        }
        ha-card.reda .voal { opacity: 1; }

        .continut {
          position: relative;
          padding: 16px;
          display: flex; flex-direction: column; gap: 12px;
          color: var(--fg);
        }
        ha-card.reda .continut { text-shadow: 0 1px 10px rgba(0,0,0,0.4); }

        /* ---- rand principal ---- */

        .rand { display: flex; gap: 14px; align-items: center; }

        .coperta {
          width: 88px; height: 88px; flex: none;
          border-radius: 10px;
          background: var(--secondary-background-color) center/cover no-repeat;
          box-shadow: 0 8px 22px -8px rgba(0,0,0,0.6);
          display: grid; place-items: center;
        }
        .coperta ha-icon { --mdc-icon-size: 34px; color: var(--fg-soft); }
        .coperta.are-poza ha-icon { display: none; }

        .info { min-width: 0; flex: 1; }
        .titlu {
          font-size: 1.06rem; font-weight: 600; line-height: 1.25;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .artist, .sursa {
          font-size: 0.82rem; color: var(--fg-soft);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .sursa { font-size: 0.72rem; opacity: 0.8; margin-top: 2px; }

        /* ---- egalizator ---- */

        .eq { display: none; gap: 2px; align-items: flex-end; height: 14px; margin-top: 6px; }
        ha-card.reda-acum .eq { display: flex; }
        .eq i {
          width: 3px; background: var(--fg); border-radius: 1px; opacity: 0.85;
          animation: sari 900ms ease-in-out infinite;
        }
        .eq i:nth-child(1) { height: 40%; animation-delay: 0ms; }
        .eq i:nth-child(2) { height: 90%; animation-delay: 140ms; }
        .eq i:nth-child(3) { height: 60%; animation-delay: 280ms; }
        .eq i:nth-child(4) { height: 100%; animation-delay: 90ms; }
        @keyframes sari { 0%,100% { transform: scaleY(0.35); } 50% { transform: scaleY(1); } }

        /* ---- progres ---- */

        .progres { display: flex; flex-direction: column; gap: 4px; }
        .bara {
          position: relative; height: 4px; border-radius: 2px;
          background: color-mix(in srgb, var(--fg) 26%, transparent);
          cursor: default;
        }
        .bara.cauta { cursor: pointer; height: 6px; }
        .umplut {
          position: absolute; inset: 0 auto 0 0;
          border-radius: 2px; background: var(--fg);
          width: 0%;
        }
        .timpi {
          display: flex; justify-content: space-between;
          font-size: 0.7rem; color: var(--fg-soft);
          font-variant-numeric: tabular-nums;
        }

        /* ---- comenzi ---- */

        .comenzi { display: flex; align-items: center; gap: 6px; }
        .sp { flex: 1; }

        button {
          border: none; background: transparent; color: var(--fg);
          cursor: pointer; border-radius: 50%;
          width: 40px; height: 40px;
          display: grid; place-items: center;
          transition: background 180ms ease, transform 120ms ease;
        }
        button:hover { background: color-mix(in srgb, var(--fg) 16%, transparent); }
        button:active { transform: scale(0.92); }
        button:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
        button ha-icon { --mdc-icon-size: 22px; }
        button.mare { width: 52px; height: 52px; }
        button.mare ha-icon { --mdc-icon-size: 30px; }
        button.pornit { background: color-mix(in srgb, var(--fg) 20%, transparent); }
        button.hide { display: none; }

        /* ---- volum ---- */

        .volum { display: flex; align-items: center; gap: 4px; min-width: 0; }
        .volum input[type=range] { min-width: 88px; }
        input[type=range] {
          -webkit-appearance: none; appearance: none;
          width: 100%; height: 4px; border-radius: 2px;
          background: color-mix(in srgb, var(--fg) 26%, transparent);
          outline: none; cursor: pointer;
        }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none; appearance: none;
          width: 13px; height: 13px; border-radius: 50%;
          background: var(--fg); border: none; cursor: pointer;
        }
        input[type=range]::-moz-range-thumb {
          width: 13px; height: 13px; border-radius: 50%;
          background: var(--fg); border: none; cursor: pointer;
        }

        /* ---- repaus ---- */

        .repaus {
          display: flex; align-items: center; gap: 12px;
          color: var(--secondary-text-color);
          font-size: 0.9rem;
        }
        .repaus ha-icon { --mdc-icon-size: 26px; opacity: 0.6; }
        .repaus .sp { flex: 1; }

        .hide { display: none !important; }

        @media (prefers-reduced-motion: reduce) {
          .fundal { animation: none !important; }
          .eq i { animation: none; transform: scaleY(0.7); }
        }
      </style>

      <ha-card>
        <div class="fundal"></div>
        <div class="voal"></div>

        <div class="continut">
          <div class="activ">
            <div class="rand">
              <div class="coperta"><ha-icon icon="mdi:music"></ha-icon></div>
              <div class="info">
                <div class="titlu"></div>
                <div class="artist"></div>
                <div class="sursa"></div>
                <div class="eq"><i></i><i></i><i></i><i></i></div>
              </div>
            </div>

            <div class="progres">
              <div class="bara"><div class="umplut"></div></div>
              <div class="timpi"><span class="acum"></span><span class="total"></span></div>
            </div>

            <div class="comenzi">
              <button class="prev" title="Anterior"><ha-icon icon="mdi:skip-previous"></ha-icon></button>
              <button class="play mare" title="Redare"><ha-icon icon="mdi:play"></ha-icon></button>
              <button class="next" title="Următor"><ha-icon icon="mdi:skip-next"></ha-icon></button>
              <button class="stop" title="Stop"><ha-icon icon="mdi:stop"></ha-icon></button>
              <span class="sp"></span>
              <div class="volum">
                <button class="mut" title="Mut"><ha-icon icon="mdi:volume-high"></ha-icon></button>
                <input type="range" class="vol" min="0" max="100" step="1" aria-label="Volum">
                <button class="vol-jos" title="Volum mai mic"><ha-icon icon="mdi:volume-minus"></ha-icon></button>
                <button class="vol-sus" title="Volum mai mare"><ha-icon icon="mdi:volume-plus"></ha-icon></button>
              </div>
              <button class="off" title="Oprește"><ha-icon icon="mdi:power"></ha-icon></button>
            </div>
          </div>

          <div class="repaus hide">
            <ha-icon icon="mdi:television-off"></ha-icon>
            <span class="repaus-text"></span>
            <span class="sp"></span>
            <button class="on" title="Pornește"><ha-icon icon="mdi:power"></ha-icon></button>
          </div>
        </div>
      </ha-card>
    `;

    const $ = (s) => this.shadowRoot.querySelector(s);
    this._el = {
      card: $('ha-card'), fundal: $('.fundal'),
      activ: $('.activ'), repaus: $('.repaus'), repausText: $('.repaus-text'),
      coperta: $('.coperta'), titlu: $('.titlu'), artist: $('.artist'), sursa: $('.sursa'),
      bara: $('.bara'), umplut: $('.umplut'), acum: $('.acum'), total: $('.total'),
      progres: $('.progres'),
      prev: $('.prev'), play: $('.play'), next: $('.next'), stop: $('.stop'),
      mut: $('.mut'), vol: $('.vol'), volum: $('.volum'),
      volJos: $('.vol-jos'), volSus: $('.vol-sus'),
      off: $('.off'), on: $('.on'),
    };

    this._el.volJos.addEventListener('click', () => this._call('volume_down'));
    this._el.volSus.addEventListener('click', () => this._call('volume_up'));

    this._el.prev.addEventListener('click', () => this._call('media_previous_track'));
    this._el.next.addEventListener('click', () => this._call('media_next_track'));
    this._el.stop.addEventListener('click', () => this._call('media_stop'));
    this._el.off.addEventListener('click', () => this._call('turn_off'));
    this._el.on.addEventListener('click', () => this._call('turn_on'));
    this._el.play.addEventListener('click', () => {
      const s = this._s;
      this._call(s && s.state === 'playing' ? 'media_pause' : 'media_play');
    });
    this._el.mut.addEventListener('click', () => {
      const s = this._s;
      this._call('volume_mute', { is_volume_muted: !(s && s.attributes.is_volume_muted) });
    });
    this._el.vol.addEventListener('change', (e) => {
      this._call('volume_set', { volume_level: Number(e.target.value) / 100 });
    });
    this._el.bara.addEventListener('click', (e) => {
      if (!this._are(F.SEEK)) return;
      const s = this._s;
      const d = s && Number(s.attributes.media_duration);
      if (!Number.isFinite(d) || d <= 0) return;
      const r = this._el.bara.getBoundingClientRect();
      this._call('media_seek', { seek_position: ((e.clientX - r.left) / r.width) * d });
    });

    this._built = true;
  }

  /* ---------- actualizare ---------- */

  _update() {
    const s = this._s;
    const el = this._el;

    if (!s) {
      el.activ.classList.add('hide');
      el.repaus.classList.remove('hide');
      el.repausText.textContent = `Entitatea ${this._config.entity} nu există.`;
      el.on.classList.add('hide');
      return;
    }

    const a = s.attributes;
    const activ = ACTIV.includes(s.state) && (a.media_title || a.media_content_id || s.state === 'playing' || s.state === 'paused');
    const reda = s.state === 'playing';

    el.card.classList.toggle('reda', !!activ);
    el.card.classList.toggle('reda-acum', reda);
    el.card.classList.toggle('misca', reda && !this._reduced);
    el.activ.classList.toggle('hide', !activ);
    el.repaus.classList.toggle('hide', !!activ);

    if (!activ) {
      el.repausText.textContent = this._config.idle_text;
      el.on.classList.toggle('hide', !this._are(F.TURN_ON));
      el.fundal.style.backgroundImage = '';
      this._pump();
      return;
    }

    // coperta
    const poza = a.entity_picture_local || a.entity_picture;
    if (poza) {
      const url = `url("${poza}")`;
      el.coperta.style.backgroundImage = url;
      el.fundal.style.backgroundImage = url;
      el.coperta.classList.add('are-poza');
    } else {
      el.coperta.style.backgroundImage = '';
      el.fundal.style.backgroundImage = '';
      el.coperta.classList.remove('are-poza');
    }

    el.titlu.textContent = a.media_title || this._config.name || a.friendly_name || '';
    const linie2 = [a.media_artist, a.media_album_name].filter(Boolean).join(' · ');
    el.artist.textContent = linie2;
    el.artist.classList.toggle('hide', !linie2);
    const linie3 = [this._config.name || a.friendly_name, a.app_name || a.source].filter(Boolean).join(' · ');
    el.sursa.textContent = linie3;

    // butoane, dupa ce suporta aparatul
    el.prev.classList.toggle('hide', !this._are(F.PREVIOUS_TRACK));
    el.next.classList.toggle('hide', !this._are(F.NEXT_TRACK));
    el.stop.classList.toggle('hide', !this._are(F.STOP));
    el.off.classList.toggle('hide', !this._are(F.TURN_OFF));
    el.play.querySelector('ha-icon').setAttribute('icon', reda ? 'mdi:pause' : 'mdi:play');
    el.play.title = reda ? 'Pauză' : 'Redare';

    // Volumul absolut cere VOLUME_SET. Fara el, dar cu VOLUME_STEP, aparatul
    // accepta doar trepte, deci ofer butoane in locul slider-ului.
    const areVol = this._are(F.VOLUME_SET);
    const areTrepte = !areVol && this._are(F.VOLUME_STEP);
    const areMut = this._are(F.VOLUME_MUTE);
    el.volum.classList.toggle('hide', !areVol && !areTrepte && !areMut);
    el.vol.classList.toggle('hide', !areVol);
    el.volJos.classList.toggle('hide', !areTrepte);
    el.volSus.classList.toggle('hide', !areTrepte);
    el.mut.classList.toggle('hide', !areMut);
    if (areVol && a.volume_level != null && document.activeElement !== el.vol) {
      el.vol.value = Math.round(Number(a.volume_level) * 100);
    }
    const mut = !!a.is_volume_muted;
    el.mut.querySelector('ha-icon').setAttribute('icon',
      mut ? 'mdi:volume-off' : (Number(a.volume_level) < 0.4 ? 'mdi:volume-medium' : 'mdi:volume-high'));
    el.mut.classList.toggle('pornit', mut);

    // progres
    const d = Number(a.media_duration);
    const arePozitie = Number.isFinite(d) && d > 0 && this._pozitie() != null;
    el.progres.classList.toggle('hide', !arePozitie);
    el.bara.classList.toggle('cauta', this._are(F.SEEK));
    if (arePozitie) {
      el.total.textContent = timp(d);
      this._paintProgres();
    }

    this._pump();
  }

  _paintProgres() {
    const s = this._s;
    if (!s) return;
    const d = Number(s.attributes.media_duration);
    const p = this._pozitie();
    if (p == null || !Number.isFinite(d) || d <= 0) return;
    this._el.umplut.style.width = `${Math.min(100, (p / d) * 100).toFixed(2)}%`;
    this._el.acum.textContent = timp(p);
  }

  /* Bara avanseaza lin doar cat timp se reda si cardul e pe ecran. */
  _pump() {
    const s = this._s;
    const want = !!s && s.state === 'playing' && this._visible
      && Number(s.attributes.media_duration) > 0;
    if (want && !this._raf) this._loop();
    if (!want && this._raf) this._stop();
  }

  _stop() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  _loop() {
    this._raf = requestAnimationFrame(() => this._loop());
    this._paintProgres();
  }
}

customElements.define('media-hero-card', MediaHeroCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'media-hero-card',
  name: 'Media Hero Card',
  description: 'Card de redare cu coperta pe fundal și comenzi alese după ce suportă aparatul',
  preview: true,
});

console.info(`%c MEDIA-HERO-CARD %c v${VERSION} `,
  'color:#fff;background:#7a5af0;font-weight:700',
  'color:#7a5af0;background:#f0edfd');
