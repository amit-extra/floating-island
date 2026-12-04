
/**
 * daynight.js
 * Full 8-minute day/night cycle.
 * Drives sun position, sky material inclination, light intensities, and fog colour.
 *
 * Time is a 0–1 float where 0 = midnight, 0.25 = dawn, 0.5 = noon, 0.75 = dusk.
 * Start time is 0.3 (early morning).
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    const CYCLE = 480;  // seconds for one full day
    let   _time = 0.30; // start: early morning

    // ── Key-frame curves ──────────────────────────────────────

    // Sky (fog) colour at key times
    const FOG_CURVE = [
        { t: 0.00, r: 0.03, g: 0.05, b: 0.15 }, // midnight – dark indigo
        { t: 0.22, r: 0.55, g: 0.30, b: 0.35 }, // pre-dawn – mauve
        { t: 0.26, r: 1.00, g: 0.60, b: 0.35 }, // dawn – orange
        { t: 0.32, r: 0.63, g: 0.78, b: 0.96 }, // morning – sky blue
        { t: 0.50, r: 0.63, g: 0.78, b: 0.96 }, // midday – sky blue
        { t: 0.70, r: 0.75, g: 0.65, b: 0.55 }, // afternoon warm
        { t: 0.75, r: 0.90, g: 0.40, b: 0.20 }, // dusk – deep orange
        { t: 0.82, r: 0.15, g: 0.10, b: 0.25 }, // twilight – purple
        { t: 1.00, r: 0.03, g: 0.05, b: 0.15 }, // midnight – dark indigo
    ];

    // Sun (directional) light intensity
    const SUN_CURVE = [
        { t: 0.00, v: 0.00 },
        { t: 0.25, v: 0.00 },
        { t: 0.28, v: 0.70 },
        { t: 0.35, v: 1.40 },
        { t: 0.50, v: 1.50 },
        { t: 0.65, v: 1.30 },
        { t: 0.73, v: 0.60 },
        { t: 0.78, v: 0.00 },
        { t: 1.00, v: 0.00 },
    ];

    // Ambient (hemispheric) light intensity
    const AMB_CURVE = [
        { t: 0.00, v: 0.10 },
        { t: 0.25, v: 0.30 },
        { t: 0.32, v: 0.65 },
        { t: 0.50, v: 0.70 },
        { t: 0.70, v: 0.60 },
        { t: 0.75, v: 0.30 },
        { t: 0.82, v: 0.12 },
        { t: 1.00, v: 0.10 },
    ];

    // ── Helpers ───────────────────────────────────────────────

    function _lerp(a, b, t) { return a + (b - a) * t; }

    function _sampleValue(curve, t) {
        for (let i = 0; i < curve.length - 1; i++) {
            if (t >= curve[i].t && t <= curve[i + 1].t) {
                const s = (t - curve[i].t) /
                    (curve[i + 1].t - curve[i].t);

                return _lerp(curve[i].v, curve[i + 1].v, s);
            }
        }

        return curve[curve.length - 1].v;
    }

    function _sampleFog(t) {
        for (let i = 0; i < FOG_CURVE.length - 1; i++) {
            if (t >= FOG_CURVE[i].t && t <= FOG_CURVE[i + 1].t) {
                const s = (t - FOG_CURVE[i].t) /
                    (FOG_CURVE[i + 1].t - FOG_CURVE[i].t);

                return new BABYLON.Color3(
                    _lerp(FOG_CURVE[i].r, FOG_CURVE[i + 1].r, s),
                    _lerp(FOG_CURVE[i].g, FOG_CURVE[i + 1].g, s),
                    _lerp(FOG_CURVE[i].b, FOG_CURVE[i + 1].b, s)
                );
            }
        }

        return new BABYLON.Color3(
            FOG_CURVE[0].r,
            FOG_CURVE[0].g,
            FOG_CURVE[0].b
        );
    }

    // ── Phase label ───────────────────────────────────────────

    function _phaseLabel(t) {
        if (t < 0.22) return 'Night';
        if (t < 0.27) return 'Dawn';
        if (t < 0.72) return 'Day';
        if (t < 0.80) return 'Dusk';
        return 'Night';
    }

    // ── Main builder ──────────────────────────────────────────

    FI.createDayNightCycle = function (scene) {
        const sun    = FI._sun;
        const amb    = FI._ambient;
        const skyMat = FI._skyMat;

        if (!sun || !amb) return; // skybox not yet created

        // ── Stars mesh (shown at night) ───────────────────────
        const stars = _buildStars(scene);

        // ── Per-frame update ──────────────────────────────────
        let _prevPhase = '';

        scene.onBeforeRenderObservable.add(function () {
            const dt = Math.min(
                scene.getEngine().getDeltaTime() / 1000, 0.1
            );

            _time = (_time + dt / CYCLE) % 1.0;

            // Sun elevation: oscillates between +0.46 (below horizon) and -0.46 (zenith)
            const inclination = -0.44 * Math.cos(
                (_time - 0.5) * Math.PI * 2
            );

            if (skyMat) skyMat.inclination = inclination;

            // Sun azimuth – full 360° rotation horizontally
            const azimuth = _time * Math.PI * 2;
            const r       = 300;

            sun.position.set(
                Math.sin(azimuth) * r,
                -inclination * r * 2, // higher when inclination is negative
                Math.cos(azimuth) * r
            );

            if (skyMat) skyMat.sunPosition = sun.position;

            sun.direction = sun.position.scale(-1).normalize();

            // Update toon shader light direction
            FI.updateToonLight && FI.updateToonLight(sun.direction);

            // Light intensities
            sun.intensity = _sampleValue(SUN_CURVE, _time);
            amb.intensity = _sampleValue(AMB_CURVE, _time);

            // Fog colour follows sky
            const fogCol = _sampleFog(_time);

            scene.fogColor.copyFrom(fogCol);
            scene.clearColor.set(fogCol.r, fogCol.g, fogCol.b, 1);

            // Stars visible at night
            const nightness = 1 - Math.min(1, sun.intensity / 0.5);

            if (stars) stars.visibility = nightness * 0.95;

            // HUD time-of-day label
            const phase = _phaseLabel(_time);

            if (phase !== _prevPhase) {
                _prevPhase = phase;

                const tod = document.getElementById('timeOfDay');
                if (tod) tod.textContent = phase;
            }
        });

        // Expose time accessor for other modules (weather, audio)
        FI.getDayTime  = function () { return _time; };
        FI.getDayPhase = function () { return _phaseLabel(_time); };
    };

    // ── Star dome ─────────────────────────────────────────────

    function _buildStars(scene) {
        const root = new BABYLON.TransformNode('starField', scene);

        for (let i = 0; i < 120; i++) {
            // Random point on a large sphere
            const theta = Math.random() * Math.PI * 2;
            const phi   = Math.acos(2 * Math.random() - 1);
            const R     = 1800;

            const x = R * Math.sin(phi) * Math.cos(theta);
            const y = Math.abs(R * Math.cos(phi)) + 50; // upper hemisphere only
            const z = R * Math.sin(phi) * Math.sin(theta);

            const star = BABYLON.MeshBuilder.CreateSphere('star_' + i, {
                diameter: 3 + Math.random() * 5, segments: 2
            }, scene);

            star.parent = root;
            star.position.set(x, y, z);
            star.isPickable = false;

            const sMat = new BABYLON.StandardMaterial('starMat_' + i, scene);
            sMat.emissiveColor   = new BABYLON.Color3(0.9, 0.95, 1.0);
            sMat.disableLighting = true;

            star.material = sMat;
        }

        root.visibility = 0;
        return root;
    }

})();
