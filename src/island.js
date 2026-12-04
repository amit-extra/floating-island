/**
 * island.js
 * Procedurally generates the main floating island:
 *   - Terrain top surface with hills and cliffs
 *   - Rocky tapered underside
 *   - Placeholder trees and rocks with toon shading
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── Noise helpers ──────────────────────────────────────────

    function lerp(a, b, t) { return a + (b - a) * t; }

    function smoothstep(t) { return t * t * (3.0 - 2.0 * t); }

    // Value noise: pseudo-random float in [0, 1] from integer lattice
    function hashNoise(ix, iy) {
        const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
        return n - Math.floor(n);
    }

    // Smooth bilinear value noise
    function smoothNoise(x, y) {
        const ix = Math.floor(x), iy = Math.floor(y);
        const fx = x - ix, fy = y - iy;
        return lerp(
            lerp(hashNoise(ix, iy), hashNoise(ix + 1, iy), smoothstep(fx)),
            lerp(hashNoise(ix, iy+1), hashNoise(ix+1, iy+1), smoothstep(fx)),
            smoothstep(fy)
        );
    }

    // Fractal Brownian Motion — layered noise octaves
    function fbm(x, y) {
        let v = 0, amp = 0.5, freq = 1.0;
        for (let i = 0; i < 4; i++) {
            v += smoothNoise(x * freq, y * freq) * amp;
            amp *= 0.5;
            freq *= 2.1;
        }
        return v; // roughly 0..1
    }

    // ── Island height function ─────────────────────────────────

    const ISLAND_RADIUS = 28;

    function islandHeight(x, z) {
        const dist = Math.sqrt(x * x + z * z);
        const t = dist / ISLAND_RADIUS;

        // Outside island boundary: sink vertices below the rocky bottom
        if (t >= 1.0) return -8;

        // Radial falloff mask: full at center, zero at edge
        const mask = Math.pow(1.0 - Math.pow(t, 2.5), 1.6);

        // Large terrain variation (hills)
        const hills = (fbm(x * 0.07, z * 0.07) * 2.0 - 1.0) * 3.2;
        // Fine surface detail
        const fine = (smoothNoise(x * 0.28, z * 0.28) * 2.0 - 1.0) * 0.7;

        let h = mask * 7.2 + (hills + fine) * mask;

        // Sharp cliff transition in the outer 25% of the island
        if (t > 0.75) {
            const cliff = smoothstep((t - 0.75) / 0.25);
            h = lerp(h, -4.5, cliff);
        }

        return Math.max(-5.0, h);
    }

    // ── Public: create the main island ─────────────────────────

    // Expose height function so other modules can place objects on the terrain
    FI.islandHeight = islandHeight;

    FI.createMainIsland = function (scene) {
        const root = new BABYLON.TransformNode('islandRoot', scene);

        const terrain = _buildTerrain(scene, root);
        _buildUnderside(scene, root);
        _placeTrees(scene, root);
        _placeRocks(scene, root);

        return { root: root, terrain: terrain };
    };

    // ── Terrain top surface ────────────────────────────────────

    function _buildTerrain(scene, parent) {
        const SIZE = 60, SUBS = 42;

        const terrain = BABYLON.MeshBuilder.CreateGround('terrain', {
            width: SIZE, height: SIZE,
            subdivisions: SUBS,
            updatable: true
        }, scene);
        terrain.parent = parent;

        // Deform vertex Y positions
        const positions = terrain.getVerticesData(BABYLON.VertexBuffer.PositionKind);
        for (let i = 0; i < positions.length; i += 3) {
            positions[i + 1] = islandHeight(positions[i], positions[i + 2]);
        }
        terrain.updateVerticesData(BABYLON.VertexBuffer.PositionKind, positions);

        // Recompute smooth normals after deformation
        const normals = new Float32Array(positions.length);
        BABYLON.VertexData.ComputeNormals(positions, terrain.getIndices(), normals);
        terrain.updateVerticesData(BABYLON.VertexBuffer.NormalKind, normals);

        terrain.checkCollisions = true;
        terrain.receiveShadows = true;

        // Cel-shaded grass green — no outline on large flat surface
        terrain.material = FI.createToonMaterial('terrainMat',
            new BABYLON.Color3(0.26, 0.64, 0.20), scene);

        return terrain;
    }

    // ── Rocky underside ────────────────────────────────────────

    function _buildUnderside(scene, parent) {
        // Dirt band that sits just at ground level
        const dirtBand = BABYLON.MeshBuilder.CreateCylinder('dirtBand', {
            height: 3.0,
            diameterTop: 60, diameterBottom: 54,
            tessellation: 7
        }, scene);
        dirtBand.parent = parent;
        dirtBand.position.y = -1.4;
        FI.applyToon(dirtBand, new BABYLON.Color3(0.48, 0.38, 0.24), scene, 0.03);

        // Main rock stalactite
        const main = BABYLON.MeshBuilder.CreateCylinder('rockBase', {
            height: 20,
            diameterTop: 54, diameterBottom: 3,
            tessellation: 7, // low tessellation = blocky rock look
            subdivisions: 3
        }, scene);
        main.parent = parent;
        main.position.y = -11;
        FI.applyToon(main, new BABYLON.Color3(0.42, 0.34, 0.26), scene, 0.04);

        // Extra hanging rock chunks for visual variety
        const chunks = [
            { x: 10, z: -13, s: 3.6, y: -15, rx: 0.3, rz: 0.2 },
            { x: -15, z: 8, s: 3.0, y: -13, rx: 0.1, rz: 0.4 },
            { x: 5, z: 17, s: 3.3, y: -14, rx: 0.2, rz: 0.1 },
            { x: -9, z: -16, s: 2.7, y: -12, rx: 0.4, rz: 0.3 },
            { x: 16, z: 5, s: 2.5, y: -13, rx: 0.1, rz: 0.2 },
        ];

        chunks.forEach(function (c, i) {
            const chunk = BABYLON.MeshBuilder.CreateSphere('chunk_' + i, {
                diameterX: c.s,
                diameterY: c.s * 1.3,
                diameterZ: c.s * 0.9,
                segments: 3
            }, scene);
            chunk.parent = parent;
            chunk.position.set(c.x, c.y, c.z);
            chunk.rotation.set(c.rx, 0, c.rz);
            FI.applyToon(chunk, new BABYLON.Color3(0.37, 0.30, 0.24), scene, 0.03);
        });
    }

    // ── Trees ──────────────────────────────────────────────────

    function _placeTrees(scene, parent) {
        // Hand-placed positions within the safe flat area of the island
        const defs = [
            { x: 5, z: -8, s: 1.00 },
            { x: -8, z: 5, s: 1.20 },
            { x: 12, z: 10, s: 0.90 },
            { x: -5, z: 15, s: 1.10 },
            { x: -15, z: -4, s: 1.30 },
            { x: 8, z: -14, s: 0.85 },
            { x: -11, z: 12, s: 1.05 },
            { x: 3, z: 3, s: 0.95 },
            { x: -3, z: -10, s: 1.15 },
        ];

        const foliageColors = [
            new BABYLON.Color3(0.17, 0.60, 0.14),
            new BABYLON.Color3(0.21, 0.68, 0.17),
        ];
        const trunkColor = new BABYLON.Color3(0.40, 0.25, 0.12);

        defs.forEach(function (d, i) {
            const h = islandHeight(d.x, d.z);
            if (h < 0) return; // skip if in cliff zone

            const treeNode = new BABYLON.TransformNode('tree_' + i, scene);
            treeNode.parent = parent;
            treeNode.position.set(d.x, h, d.z);

            // Trunk
            const trunk = BABYLON.MeshBuilder.CreateCylinder('trunk_' + i, {
                height: 2.4 * d.s,
                diameterTop: 0.28 * d.s, diameterBottom: 0.42 * d.s,
                tessellation: 6
            }, scene);
            trunk.parent = treeNode;
            trunk.position.y = 1.2 * d.s;
            FI.applyToon(trunk, trunkColor, scene, 0.03);

            // Two-layer foliage (larger base + smaller top)
            [[3.0, 2.2, 2.4, 0, 0],
             [2.0, 1.6, 2.0, 1, 1.4 * d.s]].forEach(function (f, j) {
                const foliage = BABYLON.MeshBuilder.CreateSphere('foliage_' + i + '_' + j, {
                    diameterX: f[0] * d.s,
                    diameterY: f[1] * d.s,
                    diameterZ: f[2] * d.s,
                    segments: 5
                }, scene);
                foliage.parent = treeNode;
                foliage.position.y = (2.4 + f[4]) * d.s;
                FI.applyToon(foliage, foliageColors[j], scene, 0.03);
            });
        });
    }

    // ── Rocks ──────────────────────────────────────────────────

    function _placeRocks(scene, parent) {
        const defs = [
            { x: 15, z: -6, sx: 2.2, sy: 1.5, sz: 1.8, ry: 0.5 },
            { x: -14, z: 8, sx: 1.8, sy: 1.2, sz: 1.6, ry: 1.3 },
            { x: 9, z: 16, sx: 2.4, sy: 1.6, sz: 2.0, ry: 0.8 },
            { x: -12, z: -13, sx: 2.0, sy: 1.4, sz: 1.7, ry: 2.0 },
            { x: -4, z: -17, sx: 1.5, sy: 1.0, sz: 1.4, ry: 0.3 },
            { x: 17, z: 8, sx: 1.6, sy: 1.1, sz: 1.5, ry: 1.7 },
        ];

        const stoneColor = new BABYLON.Color3(0.50, 0.47, 0.42);

        defs.forEach(function (d, i) {
            const h = islandHeight(d.x, d.z);
            if (h < -0.5) return;

            const rock = BABYLON.MeshBuilder.CreateSphere('rock_' + i, {
                diameterX: d.sx, diameterY: d.sy, diameterZ: d.sz,
                segments: 3 // very low-poly = craggy rock look
            }, scene);
            rock.parent = parent;
            rock.position.set(d.x, h + d.sy * 0.35, d.z);
            rock.rotation.set(0, d.ry, 0);
            FI.applyToon(rock, stoneColor, scene, 0.03);
        });
    }

})();
