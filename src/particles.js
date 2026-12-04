
/**
 * particles.js
 * Per-island ambient particle effects:
 *   - Main Island : falling leaves
 *   - Sky Garden  : fireflies
 *   - Rocky Island: lava sparks
 *   - Crystal Isle: crystal shimmer
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    FI.createParticleEffects = function (scene) {
        const tex = _makeGlowTex(scene); // shared soft-circle texture

        _leavesMain(scene, tex);
        _firefliesGarden(scene, tex);
        _lavaSparksRocky(scene, tex);
        _crystalShimmer(scene, tex);
    };

    // ── Shared texture: soft radial gradient ──────────────────

    function _makeGlowTex(scene) {
        const dt = new BABYLON.DynamicTexture('ptex', {
            width: 32, height: 32
        }, scene, false);

        const ctx = dt.getContext();
        const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);

        grad.addColorStop(0,   'rgba(255,255,255,1)');
        grad.addColorStop(0.5, 'rgba(255,255,255,0.6)');
        grad.addColorStop(1,   'rgba(255,255,255,0)');

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 32, 32);
        dt.update();

        return dt;
    }

    // ── Helper: create a particle system with common defaults ──

    function _ps(name, cap, emitterPos, scene, tex) {
        const p = new BABYLON.ParticleSystem(name, cap, scene);
        p.particleTexture = tex;

        const em = new BABYLON.AbstractMesh(name + '_em', scene);
        em.position.copyFrom(emitterPos);
        em.isVisible = false;
        em.isPickable = false;

        p.emitter = em;

        return p;
    }

    // ── Falling leaves – Main Island ──────────────────────────
    // Green/yellow/amber leaf-sized particles drifting gently down.

    function _leavesMain(scene, tex) {
        const p = _ps(
            'leaves', 60,
            new BABYLON.Vector3(0, 15, 0),
            scene, tex
        );

        p.minEmitBox = new BABYLON.Vector3(-18, 0, -18);
        p.maxEmitBox = new BABYLON.Vector3(18, 0, 18);

        p.direction1 = new BABYLON.Vector3(-0.5, -1, -0.5);
        p.direction2 = new BABYLON.Vector3(0.5, -0.6, 0.5);

        p.minLifeTime = 5;
        p.maxLifeTime = 10;

        p.minSize = 0.12;
        p.maxSize = 0.26;

        p.emitRate = 8;

        p.minEmitPower = 0.4;
        p.maxEmitPower = 0.9;

        p.color1 = new BABYLON.Color4(0.20, 0.72, 0.18, 0.9); // green
        p.color2 = new BABYLON.Color4(0.85, 0.72, 0.15, 0.9); // amber
        p.colorDead = new BABYLON.Color4(0, 0, 0, 0);

        // Slight horizontal sway
        p.updateFunction = function (particles) {
            for (let i = 0; i < particles.length; i++) {
                const pa = particles[i];

                pa.age += this._scaledUpdateSpeed;

                if (pa.age >= pa.lifeTime) {
                    this.recycleParticle(pa);
                    continue;
                }

                // Sway
                pa.direction.x += Math.sin(pa.age * 2.5) * 0.002;

                pa.position.addInPlace(
                    pa.direction.scale(this._scaledUpdateSpeed)
                );

                pa.size = pa.startSize *
                    (1 - pa.age / pa.lifeTime * 0.4);
            }
        };

        p.start();
    }

    // ── Fireflies – Sky Garden ────────────────────────────────
    // Small bright yellow-green dots floating slowly in all directions.

    function _firefliesGarden(scene, tex) {
        const p = _ps(
            'fireflies', 30,
            new BABYLON.Vector3(100, 8, 0),
            scene, tex
        );

        p.minEmitBox = new BABYLON.Vector3(-15, -1, -15);
        p.maxEmitBox = new BABYLON.Vector3(15, 5, 15);

        p.direction1 = new BABYLON.Vector3(-0.3, -0.1, -0.3);
        p.direction2 = new BABYLON.Vector3(0.3, 0.3, 0.3);

        p.minLifeTime = 4;
        p.maxLifeTime = 8;

        p.minSize = 0.08;
        p.maxSize = 0.18;

        p.emitRate = 4;

        p.minEmitPower = 0.1;
        p.maxEmitPower = 0.4;

        p.color1 = new BABYLON.Color4(0.60, 1.00, 0.30, 1.0);
        p.color2 = new BABYLON.Color4(0.90, 1.00, 0.10, 1.0);
        p.colorDead = new BABYLON.Color4(0, 0, 0, 0);

        // Blink: sinusoid on alpha
        p.updateFunction = function (particles) {
            for (let i = 0; i < particles.length; i++) {
                const pa = particles[i];

                pa.age += this._scaledUpdateSpeed;

                if (pa.age >= pa.lifeTime) {
                    this.recycleParticle(pa);
                    continue;
                }

                pa.position.addInPlace(
                    pa.direction.scale(this._scaledUpdateSpeed)
                );

                // blink every ~1.5s
                pa.color.a = 0.4 + 0.6 *
                    Math.abs(Math.sin(pa.age * 4.2));
            }
        };

        p.start();

        // Fireflies only visible at dusk/night – controlled by daynight.js
        FI._fireflySystem = p;
    }

    // ── Lava sparks – Rocky Island ────────────────────────────
    // Fast upward orange/red sparks from lava crack positions.

    function _lavaSparksRocky(scene, tex) {

        // Multiple emitters along the cracks
        const crackPositions = [
            new BABYLON.Vector3(3, -4, 112),
            new BABYLON.Vector3(-5, -3, 115),
            new BABYLON.Vector3(6, -4, 106),
        ];

        crackPositions.forEach(function (cPos, i) {
            const p = _ps(
                'lavaSparks_' + i, 25,
                cPos, scene, tex
            );

            p.minEmitBox = new BABYLON.Vector3(-0.5, 0, -0.2);
            p.maxEmitBox = new BABYLON.Vector3(0.5, 0, 0.2);

            p.direction1 = new BABYLON.Vector3(-0.4, 1.0, -0.4);
            p.direction2 = new BABYLON.Vector3(0.4, 2.5, 0.4);

            p.minLifeTime = 0.4;
            p.maxLifeTime = 1.4;

            p.minSize = 0.06;
            p.maxSize = 0.14;

            p.emitRate = 10;

            p.minEmitPower = 2;
            p.maxEmitPower = 5;

            p.gravity = new BABYLON.Vector3(0, -4.0, 0);

            p.color1 = new BABYLON.Color4(1.0, 0.6, 0.0, 1.0);
            p.color2 = new BABYLON.Color4(1.0, 0.2, 0.0, 1.0);
            p.colorDead = new BABYLON.Color4(0.2, 0.0, 0.0, 0);

            p.start();
        });
    }

    // ── Crystal shimmer – Crystal Isle ────────────────────────
    // Slow-drifting blue/purple motes floating around the spires.

    function _crystalShimmer(scene, tex) {
        const p = _ps(
            'crystalShimmer', 35,
            new BABYLON.Vector3(-110, 48, -80),
            scene, tex
        );

        p.minEmitBox = new BABYLON.Vector3(-12, -2, -12);
        p.maxEmitBox = new BABYLON.Vector3(12, 6, 12);

        p.direction1 = new BABYLON.Vector3(-0.2, -0.1, -0.2);
        p.direction2 = new BABYLON.Vector3(0.2, 0.4, 0.2);

        p.minLifeTime = 3;
        p.maxLifeTime = 7;

        p.minSize = 0.07;
        p.maxSize = 0.18;

        p.emitRate = 6;

        p.minEmitPower = 0.1;
        p.maxEmitPower = 0.5;

        p.color1 = new BABYLON.Color4(0.5, 0.4, 1.0, 0.8);
        p.color2 = new BABYLON.Color4(0.8, 0.5, 1.0, 0.8);
        p.colorDead = new BABYLON.Color4(0, 0, 0, 0);

        // Spiral drift
        p.updateFunction = function (particles) {
            for (let i = 0; i < particles.length; i++) {
                const pa = particles[i];

                pa.age += this._scaledUpdateSpeed;

                if (pa.age >= pa.lifeTime) {
                    this.recycleParticle(pa);
                    continue;
                }

                // Slow horizontal spiral
                const angle = pa.age * 0.8;

                pa.direction.x = Math.cos(angle) * 0.15;
                pa.direction.z = Math.sin(angle) * 0.15;

                pa.position.addInPlace(
                    pa.direction.scale(this._scaledUpdateSpeed)
                );

                pa.color.a = (1 - pa.age / pa.lifeTime) * 0.85;
            }
        };

        p.start();
    }

})();
