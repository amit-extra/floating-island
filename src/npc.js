
/**
 * npc.js
 * Spirit NPCs – glowing floating orbs with pulsing animation.
 * Press E to start a dialogue. Dialogue advances chapter objectives.
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    FI._npcs = [];

    // ── Dialogue definitions ───────────────────────────────────

    const DIALOGUES = {
        elder: [
            // Chapter 1 – first meeting
            {
                when: function () {
                    return FI.story.chapter === 1 && !FI.story.done.ch1_talk;
                },
                pages: [
                    'Welcome, sky wanderer. I am the Spirit Elder of this island.',
                    'The sky world drifts in pieces. Each island holds a piece of its memory.',
                    'To begin the restoration, prove your skill: gather Wood and Stone, then craft an Axe at the Workbench.',
                ],
                onEnd: function () {
                    FI.completeObjective('ch1_talk');
                }
            },

            // Chapter 1 – after talking, before axe
            {
                when: function () {
                    return FI.story.chapter === 1 && FI.story.done.ch1_talk;
                },
                pages: [
                    'The Workbench awaits. Craft that Axe, wanderer.',
                ],
                onEnd: null
            },

            // Chapter 2+
            {
                when: function () {
                    return FI.story.chapter >= 2;
                },
                pages: [
                    'You have proven yourself. The Sky Garden to the east holds rare herbs.',
                    'Cross the bridge and seek the Garden Spirit. The restoration calls you onward.',
                ],
                onEnd: null
            },
        ],

        garden: [
            {
                when: function () {
                    return FI.story.chapter < 2;
                },
                pages: [
                    'The bridge is not yet ready. Complete your tasks on the main island first.'
                ],
                onEnd: null
            },
            {
                when: function () {
                    return FI.story.chapter === 2 && !FI.story.done.ch2_talk;
                },
                pages: [
                    'Ah, a visitor from the main island! I am the Spirit of the Garden.',
                    'The Sky Herbs that bloom here are precious. Gather three and brew a Sky Potion at the Workbench.',
                    'The potion will strengthen you for the challenges ahead. The northern volcanic island is dangerous.',
                ],
                onEnd: function () {
                    FI.completeObjective('ch2_talk');
                }
            },
            {
                when: function () {
                    return FI.story.chapter === 2 && FI.story.done.ch2_talk;
                },
                pages: [
                    'Gather the Sky Herbs and brew the Sky Potion. The Workbench on the main island will guide you.'
                ],
                onEnd: null
            },
            {
                when: function () {
                    return FI.story.chapter >= 3;
                },
                pages: [
                    'The garden blooms because of you, wanderer. Seek the Forge Spirit to the north.'
                ],
                onEnd: null
            },
        ],

        forge: [
            {
                when: function () {
                    return FI.story.chapter < 3;
                },
                pages: [
                    'The forge is cold. Prove yourself on the other islands before seeking my gift.'
                ],
                onEnd: null
            },
            {
                when: function () {
                    return FI.story.chapter === 3 && !FI.story.done.ch3_talk;
                },
                pages: [
                    'So you have come to the forge. I am the Forge Spirit.',
                    'The iron ore here burns with sky-fire. Gather five pieces and forge an Iron Tool at the Workbench.',
                    'Iron tools can unlock things that stone cannot. The Crystal Isle above will need them.',
                ],
                onEnd: function () {
                    FI.completeObjective('ch3_talk');
                }
            },
            {
                when: function () {
                    return FI.story.chapter === 3 && FI.story.done.ch3_talk;
                },
                pages: [
                    'The iron ore awaits you. Five pieces. The Workbench will show you the recipe.'
                ],
                onEnd: null
            },
            {
                when: function () {
                    return FI.story.chapter >= 4;
                },
                pages: [
                    'The forge sings! Now make a Glider and reach the Crystal Isle. It waits high above.'
                ],
                onEnd: null
            },
        ],

        crystal: [
            {
                when: function () {
                    return FI.story.chapter < 4;
                },
                pages: [
                    '... A faint shimmer. This spirit seems dormant. Perhaps you are not ready yet.'
                ],
                onEnd: null
            },
            {
                when: function () {
                    return FI.story.chapter === 4 && !FI.story.done.ch4_spirit;
                },
                pages: [
                    'You flew here on the wind itself. I am the Crystal Spirit.',
                    'These crystals hold the memory of the old world – before the Great Drift shattered everything.',
                    'Gather all four Sky Crystals from this island. Carry them back. The sky world will remember what it once was.',
                ],
                onEnd: function () {
                    FI.completeObjective('ch4_spirit');
                    FI.completeObjective('ch4_reach');
                }
            },
            {
                when: function () {
                    return FI.story.chapter === 4 && FI.story.done.ch4_spirit;
                },
                pages: [
                    'Four crystals. Gather them all and the sky world will be whole again.'
                ],
                onEnd: null
            },
            {
                when: function () {
                    return FI.story.finished;
                },
                pages: [
                    'The sky world is restored, wanderer. The Great Drift will not return.',
                    'You are written into the memory of these islands forever. Rest now.',
                ],
                onEnd: null
            },
        ],
    };

    // ── NPC builder ────────────────────────────────────────────

    FI.createNPC = function (scene, id, worldPos, colorHex) {
        const color = colorHex || new BABYLON.Color3(0.5, 0.8, 1.0);

        // Floating orb
        const orb = BABYLON.MeshBuilder.CreateSphere('npc_orb_' + id, {
            diameter: 0.9, segments: 8
        }, scene);

        orb.position.copyFrom(worldPos);
        orb.position.y += 1.4;

        const orbMat = new BABYLON.StandardMaterial('npc_mat_' + id, scene);
        orbMat.emissiveColor = color;
        orbMat.diffuseColor  = color;
        orbMat.alpha         = 0.9;
        orb.material         = orbMat;

        // Outer glow ring
        const glow = BABYLON.MeshBuilder.CreateSphere('npc_glow_' + id, {
            diameter: 1.4, segments: 6
        }, scene);

        glow.position.copyFrom(orb.position);

        const glowMat = new BABYLON.StandardMaterial('npc_glow_mat_' + id, scene);
        glowMat.emissiveColor  = color.scale(0.4);
        glowMat.alpha          = 0.25;
        glowMat.backFaceCulling = false;

        glow.material   = glowMat;
        glow.isPickable = false;

        // Pulsing + floating animation
        const baseY = orb.position.y;
        let t = 0;

        scene.onBeforeRenderObservable.add(function () {
            const dt = scene.getEngine().getDeltaTime() / 1000;
            t += dt;

            const pulse = 0.9 + Math.sin(t * 2.2) * 0.1;

            orb.scaling.setAll(pulse);
            glow.scaling.setAll(pulse * 1.05);

            orb.position.y  = baseY + Math.sin(t * 1.4) * 0.22;
            glow.position.y = orb.position.y;

            // Slow Y-axis spin
            orb.rotation.y += dt * 0.5;
        });

        const npc = {
            id       : id,
            mesh     : orb,
            position : worldPos.clone(),
            dialogues: DIALOGUES[id] || []
        };

        FI._npcs.push(npc);
        return npc;
    };

    // Find nearest NPC within maxDist
    FI.getNearestNPC = function (playerPos, maxDist) {
        let best = null, bestDist = maxDist;

        FI._npcs.forEach(function (npc) {
            const d = BABYLON.Vector3.Distance(playerPos, npc.position);

            if (d < bestDist) {
                bestDist = d;
                best = npc;
            }
        });

        return best;
    };

    // ── Dialogue system ────────────────────────────────────────

    FI._dlgActive   = false;
    FI._dlgPages    = [];
    FI._dlgPage     = 0;
    FI._dlgOnEnd    = null;
    FI._dlgTyping   = false;
    FI._dlgFullText = '';
    FI._dlgCurrent  = '';

    FI.startDialogue = function (npc) {
        // Find the right dialogue entry for current story state
        let entry = null;

        for (let i = 0; i < npc.dialogues.length; i++) {
            if (!npc.dialogues[i].when || npc.dialogues[i].when()) {
                entry = npc.dialogues[i];
                break;
            }
        }

        if (!entry) return;

        const names = {
            elder  : 'Spirit Elder',
            garden : 'Garden Spirit',
            forge  : 'Forge Spirit',
            crystal: 'Crystal Spirit'
        };

        FI._dlgNPCName = names[npc.id] || npc.id;
        FI._dlgPages   = entry.pages;
        FI._dlgPage    = 0;
        FI._dlgOnEnd   = entry.onEnd;
        FI._dlgActive  = true;

        const dlg = document.getElementById('dialogueBox');
        if (dlg) dlg.style.display = 'flex';

        _showPage(0);
    };

    function _showPage(idx) {
        FI._dlgPage     = idx;
        FI._dlgFullText = FI._dlgPages[idx];
        FI._dlgCurrent  = '';
        FI._dlgTyping   = true;

        const name = document.getElementById('dlgName');
        const text = document.getElementById('dlgText');
        const cont = document.getElementById('dlgContinue');

        if (name) name.textContent = FI._dlgNPCName;
        if (text) text.textContent = '';
        if (cont) cont.style.visibility = 'hidden';

        // Typewriter effect
        let i = 0;

        const interval = setInterval(function () {
            if (i < FI._dlgFullText.length) {
                FI._dlgCurrent += FI._dlgFullText[i];
                if (text) text.textContent = FI._dlgCurrent;
                i++;
            } else {
                clearInterval(interval);
                FI._dlgTyping = false;

                if (cont) cont.style.visibility = 'visible';
            }
        }, 28); // ~36 chars/sec

        FI._dlgTyperInterval = interval;
    }

    FI.advanceDialogue = function () {
        if (FI._dlgTyping) {
            // Skip typewriter – show full text immediately
            clearInterval(FI._dlgTyperInterval);

            FI._dlgTyping  = false;
            FI._dlgCurrent = FI._dlgFullText;

            const text = document.getElementById('dlgText');
            const cont = document.getElementById('dlgContinue');

            if (text) text.textContent = FI._dlgCurrent;
            if (cont) cont.style.visibility = 'visible';

            return;
        }

        const nextPage = FI._dlgPage + 1;

        if (nextPage < FI._dlgPages.length) {
            _showPage(nextPage);
        } else {
            // End dialogue
            FI._dlgActive = false;

            const dlg = document.getElementById('dialogueBox');
            if (dlg) dlg.style.display = 'none';

            if (FI._dlgOnEnd) FI._dlgOnEnd();
        }
    };

    // E key advances dialogue (when dialogue is active)
    window.addEventListener('keydown', function (e) {
        if (!FI._dlgActive) return;

        if (e.key === 'e' || e.key === 'E' || e.key === ' ') {
            e.preventDefault();
            FI.advanceDialogue();
        }
    });

    // ── Interaction hook – register NPC as interactable ────────
    // main.js's interaction loop checks FI.getNearestNPC; we just need to
    // ensure the type 'npc' is handled there.

})();
