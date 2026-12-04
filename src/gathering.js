
/**
 * gathering.js
 * Interactive resource nodes: trees (wood), rocks (stone), fiber plants.
 * Positions are chosen to avoid overlap with the decorative meshes in island.js.
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    FI._resourceNodes = [];

    // ── Node definitions (type + XZ, Y resolved via FI.islandHeight) ──

    const NODE_DEFS = [
        // Trees – give Wood
        { type: 'tree', x: 7,   z: 4   },
        { type: 'tree', x: -6,  z: -6  },
        { type: 'tree', x: 3,   z: -15 },
        { type: 'tree', x: -13, z: 6   },
        { type: 'tree', x: 11,  z: -3  },

        // Rocks – give Stone
        { type: 'rock', x: 16, z: -2 },
        { type: 'rock', x: -7, z: 14 },
        { type: 'rock', x: 1,  z: 17 },

        // Fiber plants – give Fiber
        { type: 'fiber', x: -4, z: 7  },
        { type: 'fiber', x: 10, z: 7  },
        { type: 'fiber', x: -9, z: -7 },
    ];

    // ── Public: build all nodes ────────────────────────────────

    FI.createResourceNodes = function (scene) {
        NODE_DEFS.forEach(function (def, i) {
            const h = FI.islandHeight ? FI.islandHeight(def.x, def.z) : 0;
            if (h < 0) return; // skip cliff zones
            _spawnNode(scene, def.type, i, def.x, h, def.z);
        });
    };

    // ── Spawn a single node ────────────────────────────────────

    function _spawnNode(scene, type, idx, x, h, z) {
        const id   = type + '_res_' + idx;
        const node = { id: id, type: type, active: true, mesh: null };

        if (type === 'tree') {
            const root = new BABYLON.TransformNode(id, scene);
            root.position.set(x, h, z);

            const trunk = BABYLON.MeshBuilder.CreateCylinder(id + '_tk', {
                height: 2.5,
                diameterTop: 0.28,
                diameterBottom: 0.44,
                tessellation: 6
            }, scene);

            trunk.parent     = root;
            trunk.position.y = 1.25;

            const tMat = new BABYLON.StandardMaterial(id + '_tkMat', scene);
            tMat.diffuseColor = new BABYLON.Color3(0.40, 0.25, 0.12);
            trunk.material    = tMat;

            const canopy = BABYLON.MeshBuilder.CreateSphere(id + '_can', {
                diameterX: 3.2,
                diameterY: 2.8,
                diameterZ: 3.2,
                segments: 5
            }, scene);

            canopy.parent     = root;
            canopy.position.y = 3.6;

            FI.applyToon(
                canopy,
                new BABYLON.Color3(0.22, 0.60, 0.18),
                scene,
                0.03
            );

            // Bright highlight ring so players notice interactive trees
            canopy.outlineColor = new BABYLON.Color3(0.9, 0.9, 0.0);
            canopy.outlineWidth = 0.05;

            node.mesh = root;

        } else if (type === 'rock') {
            const rock = BABYLON.MeshBuilder.CreateSphere(id, {
                diameterX: 1.7,
                diameterY: 1.1,
                diameterZ: 1.5,
                segments: 3
            }, scene);

            rock.position.set(x, h + 0.45, z);
            rock.rotation.y = Math.random() * Math.PI;

            FI.applyToon(
                rock,
                new BABYLON.Color3(0.52, 0.49, 0.44),
                scene,
                0.025
            );

            rock.outlineColor = new BABYLON.Color3(0.9, 0.9, 0.0);
            rock.outlineWidth = 0.05;

            node.mesh = rock;

        } else if (type === 'fiber') {
            const root = new BABYLON.TransformNode(id, scene);
            root.position.set(x, h, z);

            // Three small overlapping puffs
            [[-0.3, 0, 0], [0.3, 0.1, 0.2], [0, 0.2, -0.3]].forEach(function (off, j) {
                const puff = BABYLON.MeshBuilder.CreateSphere(id + '_p' + j, {
                    diameter: 0.7,
                    segments: 3
                }, scene);

                puff.parent = root;
                puff.position.set(off[0], off[1] + 0.35, off[2]);

                FI.applyToon(
                    puff,
                    new BABYLON.Color3(0.28, 0.72, 0.28),
                    scene,
                    0.02
                );

                puff.outlineColor = new BABYLON.Color3(0.9, 0.9, 0.0);
                puff.outlineWidth = 0.04;
            });

            node.mesh = root;
        }

        FI._resourceNodes.push(node);
    }

    // ── Interaction API ────────────────────────────────────────

    FI.gatherResource = function (node) {
        if (!node || !node.active) return;

        let lootType, lootCount;

        if (node.type === 'tree') {
            lootType  = 'wood';
            lootCount = 2 + Math.floor(Math.random() * 2);

        } else if (node.type === 'rock') {
            lootType  = 'stone';
            lootCount = 2 + Math.floor(Math.random() * 2);

        } else {
            lootType  = 'fiber';
            lootCount = 1 + Math.floor(Math.random() * 2);
        }

        // Gatherer tier 1: Eager Hands (+1 bonus item)
        lootCount += (FI.getGatherBonus ? FI.getGatherBonus() : 0);

        FI.addItem(lootType, lootCount);
        FI.showNotification('+' + lootCount + ' ' + FI.ITEMS[lootType].name);

        // Gatherer XP
        FI.addXP && FI.addXP('gatherer', 10);

        // Story check (crystals counted from inventory)
        FI.checkStoryProgress && FI.checkStoryProgress();

        // Hide node
        node.active = false;
        if (node.mesh) node.mesh.setEnabled(false);

        // Respawn – Gatherer tier 2 halves the delay
        const mult  = FI.getRespawnMultiplier ? FI.getRespawnMultiplier() : 1;
        const delay = (node.type === 'rock' ? 70000 : 50000) * mult;

        setTimeout(function () {
            node.active = true;
            if (node.mesh) node.mesh.setEnabled(true);
        }, delay);
    };

    // ── Generic node registration (used by other island files) ──

    // Register an externally created node so the interaction system tracks it.
    // node must have: { id, type, active, mesh }
    FI.registerResourceNode = function (node) {
        FI._resourceNodes.push(node);
    };

    // Handle new resource types added by Phase 3 islands
    const _origGather = FI.gatherResource;

    FI.gatherResource = function (node) {
        if (node.type === 'sky_herb' || node.type === 'iron_ore' || node.type === 'sky_crystal') {
            if (!node || !node.active) return;

            const def = FI.ITEMS[node.type] || { name: node.type };

            let count = node.type === 'sky_crystal'
                ? 1
                : (1 + Math.floor(Math.random() * 2));

            count += (FI.getGatherBonus ? FI.getGatherBonus() : 0);

            FI.addItem(node.type, count);
            FI.showNotification('+' + count + ' ' + def.name);

            // Gatherer XP
            FI.addXP && FI.addXP('gatherer', 10);

            node.active = false;
            if (node.mesh) node.mesh.setEnabled(false);

            const mult  = FI.getRespawnMultiplier ? FI.getRespawnMultiplier() : 1;
            const delay = (node.type === 'sky_crystal' ? 90000 : 60000) * mult;

            setTimeout(function () {
                node.active = true;
                if (node.mesh) node.mesh.setEnabled(true);
            }, delay);

            // Story check for sky crystals
            FI.checkStoryProgress && FI.checkStoryProgress();

        } else {
            _origGather(node);
        }
    };

    // Returns the nearest active resource node within maxDist, or null
    FI.getNearestResource = function (playerPos, maxDist) {
        const range = FI.getGatherRange
            ? FI.getGatherRange(maxDist)
            : maxDist;

        let best = null, bestDist = range;

        FI._resourceNodes.forEach(function (node) {
            if (!node.active || !node.mesh) return;

            const meshPos = (node.mesh.getAbsolutePosition)
                ? node.mesh.getAbsolutePosition()
                : node.mesh.position;

            const d = BABYLON.Vector3.Distance(playerPos, meshPos);

            if (d < bestDist) {
                bestDist = d;
                best = node;
            }
        });

        return best;
    };

})();
