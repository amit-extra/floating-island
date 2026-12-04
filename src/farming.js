
/**
 * farming.js
 * Soil patches with four states: untilled → tilled → planted → grown.
 * Requires Hoe (till), Seeds (plant), Watering Can (water); yields Food.
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    FI._farmPlots = [];

    // Farm-plot grid: south-east flat area, away from decorative props
    const PLOT_DEFS = [
        { x: 8,  z: -6 },
        { x: 10, z: -6 },
        { x: 8,  z: -8 },
        { x: 10, z: -8 },
    ];

    // ── Build plots ───────────────────────────────────────────

    FI.createFarmingPlots = function (scene) {
        PLOT_DEFS.forEach(function (d, i) {
            const h = FI.islandHeight ? FI.islandHeight(d.x, d.z) : 0;
            if (h < 0) return;
            _makePlot(scene, i, d.x, h, d.z);
        });
    };

    function _makePlot(scene, idx, x, h, z) {
        // Soil slab
        const soil = BABYLON.MeshBuilder.CreateBox('soil_' + idx, {
            width: 1.7, height: 0.08, depth: 1.7
        }, scene);

        soil.position.set(x, h + 0.04, z);
        soil.checkCollisions = false;

        const soilMat = new BABYLON.StandardMaterial('soilMat_' + idx, scene);
        soilMat.diffuseColor = new BABYLON.Color3(0.42, 0.28, 0.14); // dry brown
        soil.material = soilMat;

        // Crop sphere (hidden until growing)
        const crop = BABYLON.MeshBuilder.CreateSphere('crop_' + idx, {
            diameterX: 0.5, diameterY: 0.6, diameterZ: 0.5, segments: 4
        }, scene);

        crop.position.set(x, h + 0.5, z);
        crop.setEnabled(false);

        const cropMat = new BABYLON.StandardMaterial('cropMat_' + idx, scene);
        cropMat.diffuseColor = new BABYLON.Color3(0.28, 0.65, 0.20);
        crop.material = cropMat;

        const plot = {
            idx     : idx,
            state   : 'untilled', // untilled | tilled | planted | growing | grown
            soil    : soil,
            soilMat : soilMat,
            crop    : crop,
            cropMat : cropMat,
            timer   : null,
            pos     : new BABYLON.Vector3(x, h, z)
        };

        FI._farmPlots.push(plot);
    }

    // ── Interaction ───────────────────────────────────────────

    FI.interactFarmPlot = function (plot) {
        switch (plot.state) {

            case 'untilled':
                if (!FI.hasItem('hoe')) {
                    FI.showNotification('Need a Hoe to till the soil!');
                    return;
                }

                plot.state = 'tilled';
                plot.soilMat.diffuseColor = new BABYLON.Color3(0.26, 0.15, 0.08); // dark tilled
                FI.showNotification('Soil tilled! Add seeds next.');
                break;

            case 'tilled':
                if (!FI.hasItem('seeds')) {
                    FI.showNotification('Need Seeds to plant!');
                    return;
                }

                FI.removeItem('seeds', 1);
                plot.state = 'planted';
                plot.crop.scaling.setAll(0.5);
                plot.cropMat.diffuseColor = new BABYLON.Color3(0.28, 0.65, 0.20);
                plot.crop.setEnabled(true);
                FI.showNotification('Seeds planted! Water them to start growth.');
                break;

            case 'planted':
                if (!FI.hasItem('watering_can')) {
                    FI.showNotification('Need a Watering Can to water!');
                    return;
                }

                plot.state = 'growing';
                plot.soilMat.diffuseColor = new BABYLON.Color3(0.20, 0.12, 0.06); // wet dark
                FI.showNotification('Watered! Plants growing... (~30 s)');

                // Growth takes 30 seconds (sped up for demo)
                plot.timer = setTimeout(function () {
                    plot.state = 'grown';
                    plot.crop.scaling.setAll(1.0);
                    plot.cropMat.diffuseColor = new BABYLON.Color3(0.86, 0.74, 0.14); // golden ripe
                    FI.showNotification('Crops are ready – press E to harvest!');
                }, 30000);
                break;

            case 'growing':
                FI.showNotification('Still growing... come back soon.');
                break;

            case 'grown':
                // Harvest
                const qty = 2 + Math.floor(Math.random() * 2);
                FI.addItem('food', qty);
                FI.showNotification('Harvested ' + qty + ' Food!');

                // Reset to tilled (ready to plant again)
                plot.state = 'tilled';
                plot.crop.setEnabled(false);
                clearTimeout(plot.timer);
                plot.soilMat.diffuseColor = new BABYLON.Color3(0.26, 0.15, 0.08);
                break;
        }
    };

    // Returns nearest farm plot within maxDist, or null
    FI.getNearestFarmPlot = function (playerPos, maxDist) {
        let best = null, bestDist = maxDist;

        FI._farmPlots.forEach(function (plot) {
            const d = BABYLON.Vector3.Distance(playerPos, plot.pos);
            if (d < bestDist) {
                bestDist = d;
                best = plot;
            }
        });

        return best;
    };

    // Context-sensitive prompt text per state
    FI.farmPromptText = function (state) {
        return {
            untilled : '[E] Till Soil  (needs Hoe)',
            tilled   : '[E] Plant Seeds',
            planted  : '[E] Water Plants  (needs Watering Can)',
            growing  : '... Growing ...',
            grown    : '[E] Harvest Crops!'
        }[state] || '[E] Interact';
    };

})();
