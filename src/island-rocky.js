
/**
 * island-rocky.js
 * Rocky Volcanic Island – dark basalt formation north of the main island.
 * World centre: (0, -8, 110). Radius: ~18 units.
 * Unique resource: Iron Ore (⚙)
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── World offset ──────────────────────────────────────────

    const WX = 0, WY = -8, WZ = 110;
    const RADIUS = 18;

    // ── Height function (local coords) ─────────────────────────

    function rockyH(x, z) {
        const d = Math.sqrt(x * x + z * z);
        if (d >= RADIUS) return -6;

        const t    = d / RADIUS;
        const mask = Math.pow(1 - Math.pow(t, 2.4), 1.4);

        // Jagged volcanic ridges
        const jag = Math.abs(
            Math.sin(x * 0.5 + 0.3) * Math.cos(z * 0.45 + 0.7)
        ) * 3.5;

        return Math.max(-5, mask * 4.5 + jag * mask * 0.55);
    }

    FI.rockyHeight = rockyH; // expose for bridge placement

    // ── Main builder ──────────────────────────────────────────

    FI.createRockyIsland = function (scene) {
        const root = new BABYLON.TransformNode('rockyRoot', scene);
        root.position.set(WX, WY, WZ);

        _buildTerrain(scene, root);
        _buildUnderside(scene, root);
        _buildLavaCracks(scene, root);
        _buildProps(scene, root);
        _buildResources(scene, root);

        return {
            root: root,
            center: new BABYLON.Vector3(WX, WY, WZ)
        };
    };

    // ── Terrain ───────────────────────────────────────────────

    function _buildTerrain(scene, root) {
        const SIZE = RADIUS * 2, SUBS = 28;

        const ter = BABYLON.MeshBuilder.CreateGround('rockyTerrain', {
            width: SIZE,
            height: SIZE,
            subdivisions: SUBS,
            updatable: true
        }, scene);

        ter.parent = root;

        const pos = ter.getVerticesData(BABYLON.VertexBuffer.PositionKind);

        for (let i = 0; i < pos.length; i += 3)
            pos[i + 1] = rockyH(pos[i], pos[i + 2]);

        ter.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);

        const nor = new Float32Array(pos.length);
        BABYLON.VertexData.ComputeNormals(pos, ter.getIndices(), nor);
        ter.updateVerticesData(BABYLON.VertexBuffer.NormalKind, nor);

        ter.checkCollisions = true;

        // Dark basalt grey-brown
        ter.material = FI.createToonMaterial('rockyMat',
            new BABYLON.Color3(0.28, 0.24, 0.20), scene);
    }

    // ── Rocky underside ───────────────────────────────────────

    function _buildUnderside(scene, root) {
        const base = BABYLON.MeshBuilder.CreateCylinder('rockyBase', {
            height: 18,
            diameterTop: 36,
            diameterBottom: 2,
            tessellation: 7,
            subdivisions: 2
        }, scene);

        base.parent     = root;
        base.position.y = -9;

        FI.applyToon(base, new BABYLON.Color3(0.22, 0.18, 0.15), scene, 0.04);
    }

    // ── Lava crack accents ─────────────────────────────────────

    function _buildLavaCracks(scene, root) {
        // Glowing orange cracks embedded in the terrain surface
        const crackDefs = [
            { x: 3,  z: 2,  l: 4.5, r: 0.3 },
            { x: -5, z: 5,  l: 3.0, r: 0.8 },
            { x: 6,  z: -4, l: 5.0, r: 0.1 },
            { x: -3, z: -6, l: 3.5, r: 0.5 },
        ];

        crackDefs.forEach(function (c, i) {
            const h = rockyH(c.x, c.z) + 0.05;

            const crack = BABYLON.MeshBuilder.CreateBox('crack_' + i, {
                width: c.l,
                height: 0.12,
                depth: 0.4
            }, scene);

            crack.parent = root;
            crack.position.set(c.x, h, c.z);
            crack.rotation.y = c.r;

            const mat = new BABYLON.StandardMaterial('crackMat_' + i, scene);
            mat.emissiveColor   = new BABYLON.Color3(1.0, 0.45, 0.05);
            mat.disableLighting = true;

            crack.material   = mat;
            crack.isPickable = false;
        });
    }

    // ── Rock props ────────────────────────────────────────────

    function _buildProps(scene, root) {
        const rockDefs = [
            { x: 10,  z: 2,   sx: 2.5, sy: 1.8, sz: 2.2, ry: 0.6 },
            { x: -10, z: 4,   sx: 2.0, sy: 1.5, sz: 1.8, ry: 1.2 },
            { x: 4,   z: -10, sx: 2.8, sy: 2.0, sz: 2.5, ry: 0.3 },
            { x: -6,  z: -8,  sx: 1.6, sy: 1.2, sz: 1.5, ry: 1.9 },
            { x: -1,  z: 12,  sx: 3.0, sy: 2.2, sz: 2.6, ry: 0.9 },
        ];

        rockDefs.forEach(function (d, i) {
            const h = rockyH(d.x, d.z);
            if (h < 0) return;

            const r = BABYLON.MeshBuilder.CreateSphere('rockyProp_' + i, {
                diameterX: d.sx,
                diameterY: d.sy,
                diameterZ: d.sz,
                segments: 3
            }, scene);

            r.parent = root;
            r.position.set(d.x, h + d.sy * 0.3, d.z);
            r.rotation.y = d.ry;

            FI.applyToon(r, new BABYLON.Color3(0.32, 0.27, 0.22), scene, 0.03);
        });
    }

    // ── Iron Ore resource nodes ────────────────────────────────

    function _buildResources(scene, root) {
        const oreDefs = [
            { x: 7,  z: 5  },
            { x: -8, z: 2  },
            { x: 2,  z: -8 },
            { x: -4, z: -5 },
            { x: 9,  z: -3 },
        ];

        oreDefs.forEach(function (d, i) {
            const h = rockyH(d.x, d.z);
            if (h < 0) return;

            // Iron ore: dark rock with orange-tinted streaks
            const oreNode = new BABYLON.TransformNode('iron_' + i, scene);
            oreNode.parent = root;
            oreNode.position.set(d.x, h, d.z);

            const rock = BABYLON.MeshBuilder.CreateSphere('ironRock_' + i, {
                diameterX: 1.4,
                diameterY: 1.0,
                diameterZ: 1.3,
                segments: 3
            }, scene);

            rock.parent     = oreNode;
            rock.position.y = 0.4;

            FI.applyToon(rock, new BABYLON.Color3(0.35, 0.28, 0.22), scene, 0.025);

            // Orange ore vein glow
            const vein = BABYLON.MeshBuilder.CreateBox('ironVein_' + i, {
                width: 0.9,
                height: 0.12,
                depth: 0.3
            }, scene);

            vein.parent = oreNode;
            vein.position.set(0, 0.72, 0);
            vein.rotation.y = i * 0.8;

            const vMat = new BABYLON.StandardMaterial('veinMat_' + i, scene);
            vMat.emissiveColor   = new BABYLON.Color3(0.85, 0.42, 0.08);
            vMat.disableLighting = true;

            vein.material   = vMat;
            vein.isPickable = false;

            FI.registerResourceNode({
                id    : 'iron_' + i,
                type  : 'iron_ore',
                active: true,
                mesh  : oreNode
            });
        });
    }

})();
