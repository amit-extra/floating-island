
/**
 * island-garden.js
 * Sky Garden – a lush, vibrant island east of the main island.
 * World centre: (100, 5, 0). Radius: ~20 units.
 * Unique resource: Sky Herb (💐)
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── World offset ──────────────────────────────────────────

    const WX = 100, WY = 5, WZ = 0;
    const RADIUS = 20;

    // ── Height function (local coords) ─────────────────────────

    function gardenH(x, z) {
        const d = Math.sqrt(x * x + z * z);
        if (d >= RADIUS) return -6;

        const t    = d / RADIUS;
        const mask = Math.pow(1 - Math.pow(t, 2.2), 1.5);

        // Gentle rolling hills
        const roll = Math.sin(x * 0.35) * Math.cos(z * 0.30) * 1.4;
        return Math.max(-5, mask * 5.0 + roll * mask);
    }

    FI.gardenHeight = gardenH; // expose for bridge placement

    // ── Main builder ──────────────────────────────────────────

    FI.createSkyGarden = function (scene) {
        const root = new BABYLON.TransformNode('gardenRoot', scene);
        root.position.set(WX, WY, WZ);

        _buildTerrain(scene, root);
        _buildUnderside(scene, root);
        _buildProps(scene, root);
        _buildResources(scene, root);

        return {
            root: root,
            center: new BABYLON.Vector3(WX, WY, WZ)
        };
    };

    // ── Terrain ───────────────────────────────────────────────

    function _buildTerrain(scene, root) {
        const SIZE = RADIUS * 2, SUBS = 30;

        const ter = BABYLON.MeshBuilder.CreateGround('gardenTerrain', {
            width: SIZE,
            height: SIZE,
            subdivisions: SUBS,
            updatable: true
        }, scene);

        ter.parent = root;

        const pos = ter.getVerticesData(BABYLON.VertexBuffer.PositionKind);

        for (let i = 0; i < pos.length; i += 3)
            pos[i + 1] = gardenH(pos[i], pos[i + 2]);

        ter.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);

        const nor = new Float32Array(pos.length);
        BABYLON.VertexData.ComputeNormals(pos, ter.getIndices(), nor);
        ter.updateVerticesData(BABYLON.VertexBuffer.NormalKind, nor);

        ter.checkCollisions = true;
        ter.material = FI.createToonMaterial('gardenMat',
            new BABYLON.Color3(0.18, 0.76, 0.22), scene);
    }

    // ── Rocky underside ───────────────────────────────────────

    function _buildUnderside(scene, root) {
        const dirt = BABYLON.MeshBuilder.CreateCylinder('gardenDirt', {
            height: 2.5,
            diameterTop: 40,
            diameterBottom: 36,
            tessellation: 7
        }, scene);

        dirt.parent     = root;
        dirt.position.y = -1.2;
        FI.applyToon(dirt, new BABYLON.Color3(0.40, 0.55, 0.28), scene, 0.03);

        const spike = BABYLON.MeshBuilder.CreateCylinder('gardenSpike', {
            height: 14,
            diameterTop: 36,
            diameterBottom: 2,
            tessellation: 7,
            subdivisions: 2
        }, scene);

        spike.parent     = root;
        spike.position.y = -8;
        FI.applyToon(spike, new BABYLON.Color3(0.32, 0.46, 0.22), scene, 0.04);
    }

    // ── Decorative props ──────────────────────────────────────

    function _buildProps(scene, root) {
        // Giant mushrooms (signature look for Sky Garden)
        const mushroomDefs = [
            { x: 5,  z: 6,  s: 1.3 },
            { x: -7, z: 3,  s: 1.0 },
            { x: 3,  z: -8, s: 1.5 },
            { x: -4, z: -5, s: 0.9 },
        ];

        mushroomDefs.forEach(function (m, i) {
            const h = gardenH(m.x, m.z);
            if (h < 0) return;
            _mushroom(scene, root, m.x, h, m.z, m.s, i);
        });

        // Trees (brighter green)
        const treeDefs = [
            { x: 9,  z: 4,  s: 0.9 },
            { x: -8, z: -6, s: 1.1 },
            { x: 7,  z: -7, s: 0.8 },
        ];

        treeDefs.forEach(function (d, i) {
            const h = gardenH(d.x, d.z);
            if (h < 0) return;
            _tree(scene, root, d.x, h, d.z, d.s, i);
        });
    }

    function _mushroom(scene, root, x, h, z, s, idx) {
        const node = new BABYLON.TransformNode('mush_' + idx, scene);
        node.parent = root;
        node.position.set(x, h, z);

        const stem = BABYLON.MeshBuilder.CreateCylinder('mush_stem_' + idx, {
            height: 1.6 * s,
            diameterTop: 0.3 * s,
            diameterBottom: 0.5 * s,
            tessellation: 7
        }, scene);

        stem.parent     = node;
        stem.position.y = 0.8 * s;
        FI.applyToon(stem, new BABYLON.Color3(0.90, 0.88, 0.80), scene, 0.02);

        const cap = BABYLON.MeshBuilder.CreateSphere('mush_cap_' + idx, {
            diameterX: 2.8 * s,
            diameterY: 1.3 * s,
            diameterZ: 2.8 * s,
            segments: 6
        }, scene);

        cap.parent     = node;
        cap.position.y = (1.6 + 0.5) * s;

        // Alternate red / orange caps
        const capColor = (idx % 2 === 0)
            ? new BABYLON.Color3(0.85, 0.20, 0.15)
            : new BABYLON.Color3(0.90, 0.55, 0.10);

        FI.applyToon(cap, capColor, scene, 0.025);
    }

    function _tree(scene, root, x, h, z, s, idx) {
        const node = new BABYLON.TransformNode('gardenTree_' + idx, scene);
        node.parent = root;
        node.position.set(x, h, z);

        const trunk = BABYLON.MeshBuilder.CreateCylinder('gTrunk_' + idx, {
            height: 2.4 * s,
            diameterTop: 0.26 * s,
            diameterBottom: 0.40 * s,
            tessellation: 6
        }, scene);

        trunk.parent     = node;
        trunk.position.y = 1.2 * s;
        FI.applyToon(trunk, new BABYLON.Color3(0.38, 0.22, 0.10), scene, 0.03);

        const foliage = BABYLON.MeshBuilder.CreateSphere('gFoliage_' + idx, {
            diameterX: 3.4 * s,
            diameterY: 2.8 * s,
            diameterZ: 3.4 * s,
            segments: 5
        }, scene);

        foliage.parent     = node;
        foliage.position.y = 3.5 * s;
        FI.applyToon(foliage, new BABYLON.Color3(0.15, 0.80, 0.22), scene, 0.03);
    }

    // ── Sky Herb resource nodes ────────────────────────────────

    function _buildResources(scene, root) {
        const herbDefs = [
            { x: 6,  z: 2  },
            { x: -5, z: 7  },
            { x: 2,  z: -6 },
            { x: -8, z: -3 },
            { x: 10, z: -4 },
        ];

        herbDefs.forEach(function (d, i) {
            const h = gardenH(d.x, d.z);
            if (h < 0) return;

            // Three-petal flower cluster
            const herbRoot = new BABYLON.TransformNode('herb_' + i, scene);
            herbRoot.parent = root;
            herbRoot.position.set(d.x, h, d.z);

            [0, 1.2, 2.4].forEach(function (angle, j) {
                const petal = BABYLON.MeshBuilder.CreateSphere(
                    'herb_p_' + i + '_' + j, {
                        diameterX: 0.5,
                        diameterY: 0.3,
                        diameterZ: 0.5,
                        segments: 3
                    }, scene
                );

                petal.parent = herbRoot;
                petal.position.set(
                    Math.cos(angle) * 0.35,
                    0.3,
                    Math.sin(angle) * 0.35
                );

                FI.applyToon(petal, new BABYLON.Color3(0.95, 0.60, 0.80), scene, 0.015);
            });

            FI.registerResourceNode({
                id    : 'herb_' + i,
                type  : 'sky_herb',
                active: true,
                mesh  : herbRoot
            });
        });
    }

})();