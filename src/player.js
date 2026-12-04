
/**
 * player.js
 * Third-person player controller:
 *   - Capsule body + head character (placeholder visuals)
 *   - ArcRotateCamera orbiting the player
 *   - WASD / Arrow key movement relative to camera facing
 *   - Space = jump, Shift = run (drains stamina)
 *   - Manual gravity + ground detection via raycasting
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    FI.createPlayer = function (scene) {

        // ── Character visuals ─────────────────────────────

        // Body capsule – acts as the physics/collision root
        const body = BABYLON.MeshBuilder.CreateCapsule('playerBody', {
            height      : 1.6,
            radius      : 0.38,
            tessellation: 8,
            subdivisions: 2
        }, scene);

        body.position.set(2, 15, 2);  // spawn high, gravity will drop to terrain
        body.checkCollisions = true;
        body.ellipsoid       = new BABYLON.Vector3(0.38, 0.80, 0.38);
        body.ellipsoidOffset = new BABYLON.Vector3(0, 0, 0);
        FI.applyToon(body, new BABYLON.Color3(0.85, 0.65, 0.40), scene, 0.04);

        // Head sphere attached to body
        const head = BABYLON.MeshBuilder.CreateSphere('playerHead', {
            diameter: 0.52, segments: 6
        }, scene);

        head.parent     = body;
        head.position.y = 1.05;
        FI.applyToon(head, new BABYLON.Color3(0.90, 0.72, 0.52), scene, 0.04);

        // Simple dot eyes
        [[-0.11, 0], [0.11, 0]].forEach(function (e, i) {
            const eye = BABYLON.MeshBuilder.CreateSphere('eye_' + i, {
                diameter: 0.09, segments: 3
            }, scene);
            eye.parent = head;
            eye.position.set(e[0], 0.07, 0.23);
            const eyeMat = new BABYLON.StandardMaterial('eyeMat_' + i, scene);
            eyeMat.emissiveColor   = new BABYLON.Color3(0.08, 0.04, 0.02);
            eyeMat.disableLighting = true;
            eye.material = eyeMat;
        });

        // ── Camera ───────────────────────────────────────

        const camera = new BABYLON.ArcRotateCamera(
            'playerCam',
            -Math.PI / 2,       // alpha: horizontal angle
            Math.PI / 3.5,      // beta: vertical angle (looking slightly down)
            12,                 // radius: distance from target
            new BABYLON.Vector3(2, 16, 2),
            scene
        );

        camera.lowerRadiusLimit = 4;
        camera.upperRadiusLimit = 22;
        camera.lowerBetaLimit   = 0.15;
        camera.upperBetaLimit   = Math.PI / 2.05;
        camera.wheelPrecision   = 8;
        camera.minZ             = 0.5;  // near clip – prevents clipping into terrain

        camera.attachControl(scene.getEngine().getRenderingCanvas(), true);

        // ── Input state ──────────────────────────────────

        const keys = {};
        const GAME_KEYS = new Set([
            'Space', 'ShiftLeft', 'ShiftRight',
            'KeyW', 'KeyA', 'KeyS', 'KeyD',
            'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
            'KeyG'
        ]);

        window.addEventListener('keydown', function (e) {
            keys[e.code] = true;
            if (GAME_KEYS.has(e.code)) e.preventDefault();
        }, { passive: false });

        window.addEventListener('keyup', function (e) {
            keys[e.code] = false;
        });

        // ── Player state ─────────────────────────────────

        const state = {
            velocity   : new BABYLON.Vector3(0, 0, 0),
            isGrounded : false,
            health     : 100,
            stamina    : 100
        };

        // Movement constants
        const WALK_SPEED    = 5.5;
        const RUN_SPEED     = 10.0;
        const GLIDE_SPEED   = 14.0;
        const JUMP_FORCE    = 8.5;
        const GRAVITY       = -24;
        const GLIDE_GRAVITY = -2.8;   // gentle descent while gliding
        const TERMINAL_VEL  = -45;
        const STAMINA_DRAIN = 20;
        const STAMINA_REGEN = 14;

        // ── Glider / jump state ──────────────────────────

        let isGliding = false;
        let airJumps = 0;             // extra jumps used mid-air (double-jump)
        let _prevKeys_Space = false;  // edge-detect Space so it fires once per press

        // Build wing meshes (shown while gliding)
        function _makeWing(side) {
            const wing = BABYLON.MeshBuilder.CreateBox('wing_' + side, {
                width: 2.8, height: 0.06, depth: 0.7
            }, scene);
            wing.parent = body;
            wing.position.set(side * 1.55, 0.25, 0.0);
            wing.rotation.z = side * -0.18;
            const wMat = new BABYLON.StandardMaterial('wingMat_' + side, scene);
            wMat.diffuseColor = new BABYLON.Color3(0.78, 0.65, 0.42);
            wing.material = wMat;
            wing.setEnabled(false);
            return wing;
        }

        const wingL = _makeWing(-1);
        const wingR = _makeWing(1);

        // Toggle glide on G keydown (needs Glider in inventory, must be airborne)
        window.addEventListener('keydown', function (e) {
            if (e.code !== 'KeyG') return;
            if (FI._craftingOpen) return;

            if (!FI.hasItem || !FI.hasItem('glider')) {
                if (FI.showNotification)
                    FI.showNotification('No Glider in inventory!');
                return;
            }

            if (state.isGrounded && !isGliding) {
                if (FI.showNotification)
                    FI.showNotification('Jump first, then press G to glide!');
                return;
            }

            isGliding = !isGliding;
            FI._glideActive = isGliding;
            wingL.setEnabled(isGliding);
            wingR.setEnabled(isGliding);

            if (FI.showNotification) {
                FI.showNotification(isGliding ? 'Glider deployed!' : 'Glider folded');
            }
        });

        // Ground detection ray (cast downward from body center)
        const groundRay = new BABYLON.Ray(
            BABYLON.Vector3.Zero(),
            BABYLON.Vector3.Down(),
            0.90  // slightly more than ellipsoid half-height (0.80)
        );

        // ── Main update loop ─────────────────────────────

        scene.onBeforeRenderObservable.add(function () {

            // Freeze player while a UI menu (e.g. crafting) is open
            if (FI._craftingOpen) return;

            const dt = Math.min(scene.getEngine().getDeltaTime() / 1000, 0.05);

            // Ground check – ray from body center downward
            groundRay.origin.copyFrom(body.position);
            const hit = scene.pickWithRay(groundRay,
                function (m) {
                    return m !== body && m !== head && m.checkCollisions;
                }
            );

            state.isGrounded = hit.hit && hit.distance < 0.88;

            // Camera-relative directions (used by both normal move and glide)
            const camDir  = camera.target.subtract(camera.position);
            const forward = new BABYLON.Vector3(camDir.x, 0, camDir.z).normalize();
            const right   = new BABYLON.Vector3(forward.z, 0, -forward.x);

            // ── Glide / gravity ──────────────────────────

            if (isGliding && !state.isGrounded) {

                // Gentle descent – Explorer tier 3 almost cancels gravity
                const gGrav = FI.getGlideGravity ? FI.getGlideGravity() : GLIDE_GRAVITY;
                state.velocity.y = Math.max(state.velocity.y + gGrav * dt, -4.0);

                // Steer: WASD adjusts direction; default is camera-forward
                // Explorer tier 1 adds +3 m/s via FI.getGlideSpeed()
                const glideSpd = FI.getGlideSpeed ? FI.getGlideSpeed() : GLIDE_SPEED;
                const moveDir  = forward.clone();

                if (keys['KeyA'] || keys['ArrowLeft'])
                    moveDir.addInPlace(right.scale(-0.6));

                if (keys['KeyD'] || keys['ArrowRight'])
                    moveDir.addInPlace(right.scale(0.6));

                if (keys['KeyS'] || keys['ArrowDown'])
                    moveDir.addInPlace(forward.scale(-0.3));

                moveDir.normalize();
                state.velocity.x = moveDir.x * glideSpd;
                state.velocity.z = moveDir.z * glideSpd;

                body.rotation.y = _lerpAngle(body.rotation.y,
                    Math.atan2(moveDir.x, moveDir.z), 6 * dt);

                // Explorer XP: 10 XP per 5 seconds of gliding
                state._glideXPTimer = (state._glideXPTimer || 0) + dt;

                if (state._glideXPTimer >= 5) {
                    FI.addXP && FI.addXP('explorer', 10);
                    state._glideXPTimer = 0;
                }

            } else {
                state._glideXPTimer = 0;

                // Cancel glide on landing
                if (isGliding && state.isGrounded) {
                    isGliding = false;
                    FI._glideActive = false;
                    wingL.setEnabled(false);
                    wingR.setEnabled(false);
                    airJumps = 0;
                }

                // Normal gravity
                if (!state.isGrounded) {
                    state.velocity.y = Math.max(
                        state.velocity.y + GRAVITY * dt,
                        TERMINAL_VEL
                    );
                } else if (state.velocity.y < 0) {
                    state.velocity.y = 0;
                    airJumps = 0;  // reset double-jump on landing
                }

                // Jump – Explorer tier 2 allows one mid-air double jump
                const maxAirJumps = (FI.hasDoubleJump && FI.hasDoubleJump()) ? 1 : 0;

                if (keys['Space'] && !_prevKeys_Space) {
                    if (state.isGrounded) {
                        state.velocity.y = JUMP_FORCE;
                        state.isGrounded = false;
                    } else if (airJumps < maxAirJumps) {
                        state.velocity.y = JUMP_FORCE * 0.85;
                        airJumps++;
                    }
                }

                // Running check
                const wantRun = (keys['ShiftLeft'] || keys['ShiftRight']) && state.stamina > 1;
                const speed = wantRun ? RUN_SPEED : WALK_SPEED;

                const mk = FI._mobileKeys || {};
                const moveDir = BABYLON.Vector3.Zero();

                if (keys['KeyW'] || keys['ArrowUp'] || mk.up)
                    moveDir.addInPlace(forward);

                if (keys['KeyS'] || keys['ArrowDown'] || mk.down)
                    moveDir.subtractInPlace(forward);

                if (keys['KeyD'] || keys['ArrowRight'] || mk.right)
                    moveDir.addInPlace(right);

                if (keys['KeyA'] || keys['ArrowLeft'] || mk.left)
                    moveDir.subtractInPlace(right);

                const isMoving = moveDir.length() > 0.01;

                if (isMoving) {
                    moveDir.normalize();
                    state.velocity.x = moveDir.x * speed;
                    state.velocity.z = moveDir.z * speed;
                    body.rotation.y = _lerpAngle(body.rotation.y,
                        Math.atan2(moveDir.x, moveDir.z), 12 * dt);
                } else {
                    state.velocity.x *= 0.75;
                    state.velocity.z *= 0.75;
                }

                // Stamina
                if (wantRun && isMoving) {
                    state.stamina = Math.max(0, state.stamina - STAMINA_DRAIN * dt);
                } else {
                    state.stamina = Math.min(100, state.stamina + STAMINA_REGEN * dt);
                }
            }

            _prevKeys_Space = !!keys['Space'];

            // Apply displacement with mesh collision
            body.moveWithCollisions(state.velocity.scale(dt));

            // Camera target smoothly follows player (at head height)
            const targetPos = body.position.add(new BABYLON.Vector3(0, 1.0, 0));
            BABYLON.Vector3.LerpToRef(camera.target, targetPos, 0.18, camera.target);

            // Explorer XP: 50 XP the first time each new island is visited
            _checkIslandVisits(body.position);

            // Respawn if player falls off the world
            if (body.position.y < -60) {
                body.position.set(2, 15, 2);
                state.velocity.set(0, 0, 0);
                isGliding = false;
                FI._glideActive = false;
                wingL.setEnabled(false);
                wingR.setEnabled(false);
            }

            // Update HUD bars
            const sf = document.getElementById('staminaFill');
            const hf = document.getElementById('healthFill');

            if (sf) sf.style.width = state.stamina.toFixed(1) + '%';
            if (hf) hf.style.width = state.health.toFixed(1) + '%';
        });

        // Expose globally so other modules (inventory.js, main.js) can read position/state
        FI.playerBody  = body;
        FI.playerState = state;

        return { body, camera, state };
    };

    // Shortest-path angle lerp (avoids spinning 360°)
    function _lerpAngle(a, b, t) {
        let d = b - a;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return a + d * Math.min(1.0, t);
    }

    // Grant Explorer XP the first time the player reaches each island
    const _islandDefs = [
        { id: 'garden',  x: 100,  y: 5,  z: 0,   r: 25 },
        { id: 'rocky',   x: 0,    y: -8, z: 110, r: 22 },
        { id: 'crystal', x: -110, y: 45, z: -80, r: 20 },
    ];

    const _islandVisited = {};

    function _checkIslandVisits(pos) {
        _islandDefs.forEach(function (isle) {
            if (_islandVisited[isle.id]) return;

            const dist = Math.sqrt(
                Math.pow(pos.x - isle.x, 2) +
                Math.pow(pos.z - isle.z, 2)
            );

            if (dist < isle.r) {
                _islandVisited[isle.id] = true;
                FI.addXP && FI.addXP('explorer', 50);
                FI.showNotification && FI.showNotification('New island discovered! +50 Explorer XP');

                // Advance ch4 objective when Crystal Isle is reached
                if (isle.id === 'crystal') {
                    FI.completeObjective && FI.completeObjective('ch4_reach');
                }
            }
        });
    }

})();
