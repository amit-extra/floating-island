
/**
 * bridge.js
 * Builds a walkable rope bridge between two 3D world positions.
 * Uses invisible thick collision floor tiles + visible thin wooden planks
 * + rope side rails for reliable walking and good looks.
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    /**
     * Creates a rope bridge from startPos to endPos.
     * @param {BABYLON.Scene}   scene
     * @param {BABYLON.Vector3} startPos   - world-space start (edge of island A)
     * @param {BABYLON.Vector3} endPos     - world-space end   (edge of island B)
     * @param {object}          [opts]
     * @param {number}          [opts.sag=4]   - vertical sag at centre (m)
     * @param {number}          [opts.width=2] - walkable width (m)
     */
    FI.createRopeBridge = function (scene, startPos, endPos, opts) {
        opts = opts || {};
        const SAG   = opts.sag   !== undefined ? opts.sag   : 4;
        const WIDTH = opts.width !== undefined ? opts.width : 2.0;

        // Bridge vector
        const delta = endPos.subtract(startPos);
        const span  = delta.length();

        // Number of visible plank sections (~every 1.4 m)
        const N = Math.max(10, Math.ceil(span / 1.4));

        // Unit direction along the bridge in XZ (for yaw rotation)
        const hDelta = new BABYLON.Vector3(delta.x, 0, delta.z);
        const hDist  = hDelta.length();
        const yaw    = Math.atan2(hDelta.x, hDelta.z);  // Y-rotation for planks
        const pitch  = -Math.atan2(delta.y, hDist);     // base slope pitch

        const woodColor = new BABYLON.Color3(0.55, 0.36, 0.16);
        const ropeColor = new BABYLON.Color3(0.70, 0.56, 0.32);

        // We collect the floor points so we can draw rope rails later
        const leftPts  = [];
        const rightPts = [];

        // ── Planks ──────────────────────────────────────────────

        for (let i = 0; i <= N; i++) {
            const t   = i / N;
            const pos = _sag(startPos, endPos, SAG, t);

            // Plank: visible thin board
            const plank = BABYLON.MeshBuilder.CreateBox('brPlank_' + i, {
                width : WIDTH,
                height: 0.08,
                depth : (span / N) * 1.05  // slight overlap
            }, scene);

            plank.position.copyFrom(pos);
            plank.rotation.set(pitch, yaw, 0);
            plank.checkCollisions = false;  // visual only

            const pMat = new BABYLON.StandardMaterial('brPlankMat', scene);
            pMat.diffuseColor = woodColor;
            plank.material   = pMat;
            plank.isPickable = false;

            // Track rail mount points
            const halfW = WIDTH / 2;
            const lOff = new BABYLON.Vector3(
                -halfW * Math.cos(yaw),
                0.5,
                halfW * Math.sin(yaw)
            );
            const rOff = new BABYLON.Vector3(
                halfW * Math.cos(yaw),
                0.5,
                -halfW * Math.sin(yaw)
            );

            leftPts.push(pos.add(lOff));
            rightPts.push(pos.add(rOff));
        }

        // ── Invisible thick collision floor ─────────────────────
        // A single box spanning the full bridge, then rotated to match slope

        const floorBox = BABYLON.MeshBuilder.CreateBox('brFloor', {
            width : WIDTH * 0.95,
            height: 0.5,
            depth : span
        }, scene);

        floorBox.position.copyFrom(BABYLON.Vector3.Lerp(startPos, endPos, 0.5));
        floorBox.position.y -= SAG * 0.1;  // small sag adjustment
        floorBox.rotation.set(pitch, yaw, 0);
        floorBox.isVisible       = false;
        floorBox.checkCollisions = true;  // what the player walks on
        floorBox.isPickable      = false;

        // ── Rope rails ──────────────────────────────────────────
        // A series of rope posts + connecting segments along each side

        const POST_EVERY = Math.max(3, Math.floor(N / 8));

        [leftPts, rightPts].forEach(function (pts, side) {
            for (let i = 0; i < pts.length - 1; i++) {

                // Rope segment between consecutive points
                const seg = BABYLON.MeshBuilder.CreateCylinder(
                    'brRope_' + side + '_' + i, {
                        height      : BABYLON.Vector3.Distance(pts[i], pts[i + 1]),
                        diameter    : 0.05,
                        tessellation: 4
                    }, scene
                );

                // Position at midpoint, orient toward next point
                const mid = pts[i].add(pts[i + 1]).scale(0.5);
                seg.position.copyFrom(mid);
                _alignCylToPoints(seg, pts[i], pts[i + 1]);

                const rMat = new BABYLON.StandardMaterial('brRopeMat', scene);
                rMat.diffuseColor = ropeColor;
                seg.material     = rMat;
                seg.isPickable   = false;

                // Vertical post every POST_EVERY planks
                if (i % POST_EVERY === 0) {
                    const post = BABYLON.MeshBuilder.CreateCylinder(
                        'brPost_' + side + '_' + i, {
                            height: 1.1, diameter: 0.08, tessellation: 4
                        }, scene
                    );

                    post.position.copyFrom(pts[i]);
                    post.isPickable = false;

                    const postMat = new BABYLON.StandardMaterial('brPostMat', scene);
                    postMat.diffuseColor = woodColor;
                    post.material       = postMat;
                }
            }
        });
    };

    // ── Helpers ─────────────────────────────────────────────────

    // Parabolic sag: position along bridge at parameter t ∈ [0,1]
    function _sag(a, b, sag, t) {
        const p = BABYLON.Vector3.Lerp(a, b, t);
        p.y -= sag * 4 * t * (1 - t);
        return p;
    }

    // Orient a cylinder so its Y-axis points from p1 to p2
    function _alignCylToPoints(mesh, p1, p2) {
        const dir = p2.subtract(p1).normalize();
        const up  = BABYLON.Vector3.Up();
        const dot = BABYLON.Vector3.Dot(up, dir);

        if (Math.abs(dot) > 0.9999) {
            mesh.rotation.set(dot > 0 ? 0 : Math.PI, 0, 0);
            return;
        }

        const axis  = BABYLON.Vector3.Cross(up, dir).normalize();
        const angle = Math.acos(dot);

        mesh.rotationQuaternion = BABYLON.Quaternion.RotationAxis(axis, angle);
    }

})();
