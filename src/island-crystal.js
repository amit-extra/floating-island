
/**
 * island-crystal.js
 * Crystal Isle – a small ethereal island to the northwest, reachable only by glider.
 * World centre: (-110, 45, -80). Radius: ~15 units.
 * Unique resource: Sky Crystal (💎)
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── World offset ──────────────────────────────────────────

    const WX = -110, WY = 45, WZ = -80;
    const RADIUS = 15;

    // ── Height function (local coords) ─────────────────────────

    function crystalH(x, z) {
        const d = Math.sqrt(x * x + z * z);
        if (d >= RADIUS) return -5;

        const t    = d / RADIUS;
        const mask = Math.pow(1 - Math.pow(t, 2.0), 1.4);

        // Mostly flat with gentle undulation
        const wave = Math.sin(x * 0.4) * Math.cos(z * 0.4) * 0.6;
        return Math.max(-4, mask * 3.5 + wave * mask);
    }

    FI.crystalHeight = crystalH; // expose for external use

    // ── Main builder ──────────────────────────────────────────

    FI.createCrystalIsland = function (scene) {
        const root = new BABYLON.TransformNode('crystalRoot', scene);
        root.position.set(WX, WY, WZ);

        _buildTerrain(scene, root);
        _buildUnderside(scene, root);
        _buildCrystalSpires(scene, root);
        _buildResources(scene, root);

        return { root: root, center: new BABYLON.Vector3(WX, WY, WZ) };
    };

    // ── Terrain ───────────────────────────────────────────────

    function _buildTerrain(scene, root) {
        const SIZE = RADIUS * 2, SUBS = 22;

        const ter = BABYLON.MeshBuilder.CreateGround('crystalTerrain', {
            width: SIZE, height: SIZE, subdivisions: SUBS, updatable: true
        }, scene);

        ter.parent = root;

        const pos = ter.getVerticesData(BABYLON.VertexBuffer.PositionKind);

        for (let i = 0; i < pos.length; i += 3)
            pos[i + 1] = crystalH(pos[i], pos[i + 2]);

        ter.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);

        const nor = new Float32Array(pos.length);
        BABYLON.VertexData.ComputeNormals(pos, ter.getIndices(), nor);
        ter.updateVerticesData(BABYLON.VertexBuffer.NormalKind, nor);

        ter.checkCollisions = true;

        // Pale blue-grey rock
        ter.material = FI.createToonMaterial('crystalMat',
            new BABYLON.Color3(0.55, 0.60, 0.72), scene);
    }

    // ── Underside ─────────────────────────────────────────────

    function _buildUnderside(scene, root) {
        const spike = BABYLON.MeshBuilder.CreateCylinder('crystalBase', {
            height: 12, diameterTop: 30, diameterBottom: 1, tessellation: 7
        }, scene);

        spike.parent     = root;
        spike.position.y = -6;

        FI.applyToon(spike, new BABYLON.Color3(0.45, 0.50, 0.62), scene, 0.04);
    }

    // ── Crystal spires ────────────────────────────────────────

    function _buildCrystalSpires(scene, root) {
        const spireDefs = [
            { x: 0,  z: 0,  h: 5.5, s: 0.6  }, // central tall spire
            { x: 3,  z: 3,  h: 3.0, s: 0.4  },
            { x: -4, z: 2,  h: 4.0, s: 0.5  },
            { x: 4,  z: -3, h: 2.5, s: 0.35 },
            { x: -3, z: -4, h: 3.5, s: 0.45 },
            { x: 6,  z: 1,  h: 2.0, s: 0.3  },
            { x: -6, z: -2, h: 2.5, s: 0.35 },
            { x: 1,  z: -6, h: 1.8, s: 0.28 },
        ];

        const crystalColors = [
            new BABYLON.Color3(0.50, 0.40, 0.95), // deep purple
            new BABYLON.Color3(0.30, 0.65, 0.95), // sky blue
            new BABYLON.Color3(0.70, 0.40, 0.90), // violet
        ];

        spireDefs.forEach(function (d, i) {
            const th = crystalH(d.x, d.z);
            if (th < 0) return;

            // Hexagonal spire = narrow cylinder
            const spire = BABYLON.MeshBuilder.CreateCylinder('spire_' + i, {
                height        : d.h,
                diameterTop   : 0.05 * d.s,
                diameterBottom: 0.7 * d.s,
                tessellation  : 6
            }, scene);

            spire.parent = root;
            spire.position.set(d.x, th + d.h * 0.5, d.z);
            spire.rotation.y = i * 0.55;

            const col = crystalColors[i % crystalColors.length];
            const mat = new BABYLON.StandardMaterial('spireMat_' + i, scene);

            mat.diffuseColor   = col;
            mat.emissiveColor  = col.scale(0.4); // subtle inner glow
            mat.alpha          = 0.88;
            mat.backFaceCulling = true;

            spire.material   = mat;
            spire.isPickable = false;
        });
    }

    // ── Sky Crystal resource nodes ─────────────────────────────

    function _buildResources(scene, root) {
        const crystalDefs = [
            { x: 7,  z: 4  }, { x: -6, z: 5  },
            { x: 2,  z: -7 }, { x: -7, z: -3 },
        ];

        crystalDefs.forEach(function (d, i) {
            const h = crystalH(d.x, d.z);
            if (h < 0) return;

            const cRoot = new BABYLON.TransformNode('scNode_' + i, scene);
            cRoot.parent = root;
            cRoot.position.set(d.x, h, d.z);

            // Small cluster of crystal shards
            [0, 1.05, 2.10].forEach(function (a, j) {
                const shard = BABYLON.MeshBuilder.CreateCylinder(
                    'scShard_' + i + '_' + j, {
                        height: 1.2 + j * 0.3,
                        diameterTop: 0.04,
                        diameterBottom: 0.28,
                        tessellation: 6
                    }, scene
                );

                shard.parent = cRoot;
                shard.position.set(
                    Math.cos(a) * 0.3,
                    0.6 + j * 0.15,
                    Math.sin(a) * 0.3
                );
                shard.rotation.set(0.1 * j, a, 0.05);

                const sMat = new BABYLON.StandardMaterial(
                    'scMat_' + i + '_' + j, scene
                );

                sMat.diffuseColor  = new BABYLON.Color3(0.55, 0.45, 1.0);
                sMat.emissiveColor = new BABYLON.Color3(0.20, 0.15, 0.55);
                sMat.alpha         = 0.90;

                shard.material   = sMat;
                shard.isPickable = false;
            });

            FI.registerResourceNode({
                id    : 'skycrystal_' + i,
                type  : 'sky_crystal',
                active: true,
                mesh  : cRoot
            });
        });
    }

})();
