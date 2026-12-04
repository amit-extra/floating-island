/**
 * skybox.js
 * Sky environment: procedural sky, sun + ambient lighting, fog, clouds.
 */
(function () {
    'use strict';

    window.FI = window.FI || {};

    FI.createSkyEnvironment = function (scene) {

        // --- Procedural sky using SkyMaterial -------------------------------
        const skybox = BABYLON.MeshBuilder.CreateBox('skyBox', { size: 4000 }, scene);
        const skyMat = new BABYLON.SkyMaterial('skyMat', scene);

        skyMat.backFaceCulling = false;
        skyMat.inclination = -0.28;     // sun angle (negative = higher sun)
        skyMat.luminance = 1.0;
        skyMat.turbidity = 9;
        skyMat.rayleigh = 2.8;
        skyMat.mieCoefficient = 0.005;
        skyMat.mieDirectionalG = 0.98;

        skybox.material = skyMat;
        skybox.isPickable = false;

        // --- Sun - DirectionalLight ----------------------------------------
        const sunDir = new BABYLON.Vector3(-0.5, -1.0, 0.6).normalize();
        const sun = new BABYLON.DirectionalLight('sun', sunDir, scene);

        sun.position = new BABYLON.Vector3(100, 300, -120);
        sun.intensity = 1.4;
        sun.diffuse = new BABYLON.Color3(1.0, 0.95, 0.85);
        sun.specular = new BABYLON.Color3(0, 0, 0); // keep specular off for toon look

        // Link sun position to SkyMaterial so the sun disk matches the light
        skyMat.sunPosition = sun.position;

        // Push light direction into the toon shader
        FI.updateToonLight(sun.direction);

        // --- Sky ambient - HemisphericLight --------------------------------
        const ambient =
            new BABYLON.HemisphericLight('ambient', new BABYLON.Vector3(0, 1, 0), scene);

        ambient.intensity = 0.55;
        ambient.diffuse = new BABYLON.Color3(0.60, 0.75, 1.00);
        ambient.groundColor = new BABYLON.Color3(0.35, 0.30, 0.42);
        ambient.specular = new BABYLON.Color3(0, 0, 0);

        // --- Distance fog ---------------------------------------------------
        scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
        scene.fogColor = new BABYLON.Color3(0.65, 0.78, 0.95);
        scene.fogDensity = 0.0065;

        // --- Clouds ---------------------------------------------------------
        _buildClouds(scene);

        // Expose globally so daynight.js can drive them
        FI._sun = sun;
        FI._ambient = ambient;
        FI._skyMat = skyMat;
        FI._skybox = skybox;

        return { sun, ambient };
    };

    // --- Cloud builder -----------------------------------------------------
    function _buildClouds(scene) {

        // Each entry: position [x,y,z] and approximate cloud size [sx, sz]
        const defs = [
            { p: [80, 30, 65],    sx: 55, sz: 26 },
            { p: [-105, 22, -85], sx: 72, sz: 32 },
            { p: [55, 38, -130],  sx: 50, sz: 22 },
            { p: [-65, 18, 95],   sx: 68, sz: 30 },
            { p: [165, 27, 35],   sx: 62, sz: 26 },
            { p: [-160, 34, -55], sx: 78, sz: 36 },
            { p: [15, 20, 210],   sx: 85, sz: 38 },
            { p: [-30, 26, -180], sx: 60, sz: 24 }
        ];

        defs.forEach(function (d, i) {

            const root =
                new BABYLON.TransformNode('cloud_' + i, scene);

            root.position =
                new BABYLON.Vector3(d.p[0], d.p[1], d.p[2]);

            // Each cloud = 3 overlapping squished spheres
            const offsets = [-0.32, 0, 0.32];
            const scaleX = [0.55, 1.0, 0.65];
            const scaleY = [0.70, 1.0, 0.75];

            offsets.forEach(function (ox, j) {

                const puff = BABYLON.MeshBuilder.CreateSphere(
                    'puff_' + i + '_' + j,
                    {
                        diameterX: d.sx * scaleX[j],
                        diameterY: 9 + j * 2,
                        diameterZ: d.sz * scaleY[j],
                        segments: 5
                    },
                    scene
                );

                puff.parent = root;
                puff.position.x = ox * d.sx;
                puff.position.y = j * 1.8;

                const mat =
                    new BABYLON.StandardMaterial(
                        'cloudMat_' + i + '_' + j,
                        scene
                    );

                mat.emissiveColor =
                    new BABYLON.Color3(0.97, 0.98, 1.0);

                mat.disableLighting = true;
                mat.alpha = 0.68;
                mat.backFaceCulling = false;

                puff.material = mat;
                puff.isPickable = false;
            });
        });
    }

})();