
/**
 * audio.js
 * Procedural ambient audio using the Web Audio API.
 * No external sound files required.
 *
 * Sounds:
 *   - Ambient wind loop (filtered noise, modulated by LFO)
 *   - Soft drone (low frequency pad)
 *   - FI.playGather()   – short swoosh
 *   - FI.playCraft()    – ascending 3-note chime
 *   - FI.playDialogue() – gentle bell ping
 *   - FI.playLevelUp()  – triumphant short chord
 *   - FI.playAlert()    – soft warning tone
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    let _ctx     = null;
    let _master  = null;
    let _wind    = null;
    let _started = false;

    // ── Init (called on first user interaction) ────────────────

    FI.initAudio = function () {
        if (_started) return;
        _started = true;

        try {
            _ctx = new (window.AudioContext || window.webkitAudioContext)();
            _master = _ctx.createGain();
            _master.gain.value = 0.35;
            _master.connect(_ctx.destination);

            _startWind();
            _startDrone();
        } catch (e) {
            // Web Audio not available – silent fail
        }
    };

    // ── Wind loop ──────────────────────────────────────────────

    function _startWind() {
        if (!_ctx) return;

        const bufLen = _ctx.sampleRate * 3;
        const buf    = _ctx.createBuffer(1, bufLen, _ctx.sampleRate);
        const data   = buf.getChannelData(0);

        for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

        const src = _ctx.createBufferSource();
        src.buffer = buf;
        src.loop   = true;

        // Band-pass shaped like wind
        const bp = _ctx.createBiquadFilter();
        bp.type            = 'bandpass';
        bp.frequency.value = 320;
        bp.Q.value         = 0.7;

        // LFO for gentle gust modulation
        const lfo = _ctx.createOscillator();
        lfo.frequency.value = 0.12;
        const lfoGain = _ctx.createGain();
        lfoGain.gain.value = 150;
        lfo.connect(lfoGain);
        lfoGain.connect(bp.frequency);
        lfo.start();

        const windGain = _ctx.createGain();
        windGain.gain.value = 0.055;
        _wind = windGain;

        src.connect(bp);
        bp.connect(windGain);
        windGain.connect(_master);
        src.start();
    }

    // ── Low drone pad ──────────────────────────────────────────

    function _startDrone() {
        if (!_ctx) return;

        [80, 120, 160].forEach(function (freq) {
            const osc = _ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;

            const g = _ctx.createGain();
            g.gain.value = 0.012;

            osc.connect(g);
            g.connect(_master);
            osc.start();
        });
    }

    // ── Effect helpers ─────────────────────────────────────────

    function _env(gainNode, attackT, sustainT, releaseT, peakGain) {
        const now = _ctx.currentTime;

        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(peakGain, now + attackT);
        gainNode.gain.setValueAtTime(peakGain, now + attackT + sustainT);
        gainNode.gain.linearRampToValueAtTime(0, now + attackT + sustainT + releaseT);
    }

    function _tone(freq, type, attack, sustain, release, vol) {
        if (!_ctx) return;

        const osc  = _ctx.createOscillator();
        const gain = _ctx.createGain();

        osc.type = type || 'sine';
        osc.frequency.value = freq;

        _env(gain, attack, sustain, release, vol || 0.3);

        osc.connect(gain);
        gain.connect(_master);
        osc.start();
        osc.stop(_ctx.currentTime + attack + sustain + release + 0.05);
    }

    // ── Public sound effects ────────────────────────────────────

    // Gather: short swoosh (frequency sweep down)
    FI.playGather = function () {
        if (!_ctx) return;

        const osc  = _ctx.createOscillator();
        const gain = _ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, _ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, _ctx.currentTime + 0.18);

        _env(gain, 0.01, 0.0, 0.18, 0.2);

        osc.connect(gain);
        gain.connect(_master);
        osc.start();
        osc.stop(_ctx.currentTime + 0.25);
    };

    // Craft: ascending 3-note chime (C-E-G)
    FI.playCraft = function () {
        if (!_ctx) return;

        [[523, 0.0], [659, 0.14], [784, 0.28]].forEach(function (pair) {
            const osc  = _ctx.createOscillator();
            const gain = _ctx.createGain();

            osc.type = 'triangle';
            osc.frequency.value = pair[0];

            const now = _ctx.currentTime + pair[1];

            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.22, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

            osc.connect(gain);
            gain.connect(_master);
            osc.start(now);
            osc.stop(now + 0.6);
        });
    };

    // Dialogue: gentle bell ping
    FI.playDialogue = function () {
        if (!_ctx) return;
        _tone(880, 'triangle', 0.01, 0.0, 0.5, 0.18);
    };

    // Level-up / island discovery: short triumphant chord
    FI.playLevelUp = function () {
        if (!_ctx) return;

        [[523, 0.0], [659, 0.08], [784, 0.16], [1047, 0.26]].forEach(function (p) {
            setTimeout(function () {
                _tone(p[0], 'triangle', 0.02, 0.0, 0.7, 0.18);
            }, p[1] * 1000);
        });
    };

    // Alert / warning: soft buzz
    FI.playAlert = function () {
        if (!_ctx) return;
        _tone(220, 'square', 0.01, 0.1, 0.2, 0.08);
    };

    // ── Weather integration ────────────────────────────────────
    // Called by weather.js when rain starts/stops

    FI.setWeatherAudio = function (raining) {
        if (!_wind) return;

        const target = raining ? 0.11 : 0.055;
        _wind.gain.linearRampToValueAtTime(target, _ctx.currentTime + 2.0);
    };

    // ── Auto-init on first gesture ─────────────────────────────

    ['click', 'keydown', 'touchstart'].forEach(function (evt) {
        window.addEventListener(evt, function _boot() {
            FI.initAudio();
            window.removeEventListener(evt, _boot);
        }, { once: true });
    });

    // ── Patch existing game events to play sounds ──────────────

    const _origGather = FI.gatherResource;
    if (_origGather) {
        FI.gatherResource = function (node) {
            _origGather(node);
            FI.playGather && FI.playGather();
        };
    }

    const _origCraft = FI.craftItem;
    if (_origCraft) {
        FI.craftItem = function (recipe) {
            const ok = _origCraft(recipe);
            if (ok) FI.playCraft && FI.playCraft();
            return ok;
        };
    }

    const _origStartDlg = FI.startDialogue;
    if (_origStartDlg) {
        FI.startDialogue = function (npc) {
            _origStartDlg(npc);
            FI.playDialogue && FI.playDialogue();
        };
    }

})();
