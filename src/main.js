
/**
 * main.js
 * Entry point – initialises the Babylon.js engine,
 * builds the scene by composing all sub-systems, and starts the render loop.
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── Loading screen helpers ─────────────────────────────────────

    FI.setLoading = function (pct, text) {
        const bar = document.getElementById('loadingBar');
        const txt = document.getElementById('loadingText');
        if (bar) bar.style.width = pct + '%';
        if (txt) txt.textContent = text;
    };

    FI.hideLoading = function () {
        const ls  = document.getElementById('loadingScreen');
        const hud = document.getElementById('hud');
        if (ls) {
            ls.style.opacity = '0';
            setTimeout(function () {
                ls.style.display = 'none';
                if (hud) hud.style.display = 'flex';
                const hudBtns = document.getElementById('hudButtons');
                if (hudBtns) hudBtns.style.display = 'flex';
                const invBar = document.getElementById('inventoryBar');
                if (invBar) invBar.style.display = 'flex';
                FI.updateInventoryHUD();
                FI.renderJournal && FI.renderJournal();
                const tod = document.getElementById('timeOfDay');
                if (tod) tod.style.display = 'block';

                // Show touch toggle button on desktop
                const mobToggle = document.getElementById('mobileToggleBtn');
                if (mobToggle && !('ontouchstart' in window)) mobToggle.style.display = '';
            }, 850);
        }
    };

    // ── Engine ────────────────────────────────────────────────────

    const canvas = document.getElementById('renderCanvas');

    const engine = new BABYLON.Engine(canvas, true, {
        antialias             : true,
        adaptToDeviceRatio    : true,
        preserveDrawingBuffer : false,
        stencil               : true
    });

    // ── Scene factory ─────────────────────────────────────────────

    function buildScene() {
        const scene = new BABYLON.Scene(engine);

        scene.clearColor        = new BABYLON.Color4(0.63, 0.78, 0.96, 1.0);
        scene.collisionsEnabled = true;

        // ── 1. Sky, lights, fog ───────────────────────────────────
        FI.setLoading(10, 'Painting the sky...');
        FI.createSkyEnvironment(scene);

        // ── 2. Island terrain ────────────────────────────────────
        FI.setLoading(25, 'Carving the island...');
        FI.createMainIsland(scene);

        // ── 3. Player ────────────────────────────────────────────
        FI.setLoading(38, 'Waking your character...');
        FI.createPlayer(scene);

        // ── 4. Resource nodes (trees, rocks, fiber) ───────────────
        FI.setLoading(50, 'Planting the forest...');
        FI.createResourceNodes(scene);

        // ── 5. Workbench ─────────────────────────────────────────
        FI.setLoading(58, 'Building the workbench...');
        FI.createWorkbench(scene);

        // ── 6. Farming plots ─────────────────────────────────────
        FI.setLoading(65, 'Preparing the farm...');
        FI.createFarmingPlots(scene);

        // ── 7. World – additional islands + bridges ───────────────
        FI.setLoading(72, 'Growing the sky garden...');
        FI.createSkyGarden(scene);

        FI.setLoading(78, 'Raising the volcanic isle...');
        FI.createRockyIsland(scene);

        FI.setLoading(83, 'Crystallising the far isle...');
        FI.createCrystalIsland(scene);

        // Rope bridges
        FI.setLoading(87, 'Weaving the bridges...');
        FI.createRopeBridge(scene,
            new BABYLON.Vector3(24, 1, 0),
            new BABYLON.Vector3(80, 6, 0),
            { sag: 3 }
        );

        FI.createRopeBridge(scene,
            new BABYLON.Vector3(0, 1, 24),
            new BABYLON.Vector3(0, -4, 92),
            { sag: 4 }
        );

        // ── 8. Spirit NPCs ───────────────────────────────────────
        FI.setLoading(88, 'Summoning the spirits...');
        _placeNPCs(scene);

        // ── 9. Phase 5 – Polish ──────────────────────────────────
        FI.setLoading(92, 'Setting the sun in motion...');
        FI.createDayNightCycle && FI.createDayNightCycle(scene);

        FI.setLoading(94, 'Releasing the fireflies...');
        FI.createParticleEffects && FI.createParticleEffects(scene);

        FI.setLoading(96, 'Watching the clouds...');
        FI.createWeatherSystem && FI.createWeatherSystem(scene);

        // ── 10. Interaction system ───────────────────────────────
        FI.setLoading(98, 'Almost there...');
        _setupInteraction(scene);

        // ── Done ────────────────────────────────────────────────
        FI.setLoading(100, 'Welcome to the sky world!');
        setTimeout(FI.hideLoading, 700);

        return scene;
    }

    // ── Spirit NPC placement ──────────────────────────────────────

    function _placeNPCs(scene) {
        const npcDefs = [

            // Main island – Spirit Elder (glowing blue)
            {
                id: 'elder',
                pos: new BABYLON.Vector3(
                    0,
                    (FI.islandHeight ? FI.islandHeight(0, 0) : 7) + 1.2,
                    0
                ),
                color: new BABYLON.Color3(0.40, 0.70, 1.00)
            },

            // Sky Garden (+100, +5, 0) – Garden Spirit (green)
            {
                id: 'garden',
                pos: new BABYLON.Vector3(
                    100,
                    (FI.gardenHeight ? FI.gardenHeight(0, 0) : 5) + 6.2,
                    0
                ),
                color: new BABYLON.Color3(0.30, 0.95, 0.40)
            },

            // Rocky Island (0, -8, 110) – Forge Spirit (orange)
            {
                id: 'forge',
                pos: new BABYLON.Vector3(
                    0,
                    -8 + (FI.rockyHeight ? FI.rockyHeight(0, 0) : 4) + 1.2,
                    110
                ),
                color: new BABYLON.Color3(1.00, 0.55, 0.10)
            },

            // Crystal Isle (-110, +45, -80) – Crystal Spirit (purple)
            {
                id: 'crystal',
                pos: new BABYLON.Vector3(
                    -110,
                    45 + (FI.crystalHeight ? FI.crystalHeight(0, 0) : 3) + 1.2,
                    -80
                ),
                color: new BABYLON.Color3(0.70, 0.45, 1.00)
            },
        ];

        npcDefs.forEach(function (def) {
            FI.createNPC(scene, def.id, def.pos, def.color);
        });
    }

    // ── Interaction system ────────────────────────────────────────

    FI._nearestInteractable = null;

    function _setupInteraction(scene) {
        const RESOURCE_RANGE  = 3.5;
        const WORKBENCH_RANGE = 3.5;
        const FARM_RANGE      = 2.5;
        const NPC_RANGE       = 3.0;

        scene.onBeforeRenderObservable.add(function () {

            // Freeze interaction scanning while a UI menu is open
            if (FI._craftingOpen || FI._dlgActive) return;
            if (!FI.playerBody) return;

            const pos = FI.playerBody.getAbsolutePosition();

            const nearRes  = FI.getNearestResource(pos, RESOURCE_RANGE);
            const wbDist   = FI.getWorkbenchDist(pos);
            const nearPlot = FI.getNearestFarmPlot(pos, FARM_RANGE);
            const nearNPC  = FI.getNearestNPC(pos, NPC_RANGE);

            if (nearNPC) {
                FI.showInteractPrompt('[E] Talk to ' + _npcLabel(nearNPC.id));
                FI._nearestInteractable = {
                    type: 'npc',
                    data: nearNPC
                };

            } else if (nearRes) {
                const itemNames = {
                    tree       : 'Wood',
                    rock       : 'Stone',
                    fiber      : 'Fiber',
                    sky_herb   : 'Sky Herb',
                    iron_ore   : 'Iron Ore',
                    sky_crystal: 'Sky Crystal'
                };

                FI.showInteractPrompt('[E] Gather ' + (itemNames[nearRes.type] || nearRes.type));
                FI._nearestInteractable = {
                    type: 'resource',
                    data: nearRes
                };

            } else if (wbDist < WORKBENCH_RANGE) {
                FI.showInteractPrompt('[E] Open Workbench');
                FI._nearestInteractable = {
                    type: 'workbench'
                };

            } else if (nearPlot) {
                FI.showInteractPrompt(FI.farmPromptText(nearPlot.state));
                FI._nearestInteractable = {
                    type: 'farm',
                    data: nearPlot
                };

            } else {
                FI.hideInteractPrompt();
                FI._nearestInteractable = null;
            }
        });

        // E key – trigger nearest interactable
        window.addEventListener('keydown', function (e) {
            if (e.key !== 'e' && e.key !== 'E') return;
            if (FI._craftingOpen || FI._dlgActive) return;

            const ia = FI._nearestInteractable;
            if (!ia) return;

            if      (ia.type === 'npc')       FI.startDialogue(ia.data);
            else if (ia.type === 'resource')  FI.gatherResource(ia.data);
            else if (ia.type === 'workbench') FI.openCraftingMenu();
            else if (ia.type === 'farm')      FI.interactFarmPlot(ia.data);
        });

        // Close buttons
        const craftClose = document.getElementById('craftClose');
        if (craftClose) craftClose.addEventListener('click', FI.closeCraftingMenu);

        const journalClose = document.getElementById('journalClose');
        if (journalClose) journalClose.addEventListener('click', FI.closeJournal);

        const skillClose = document.getElementById('skillClose');
        if (skillClose) skillClose.addEventListener('click', FI.closeSkillTree);
    }

    function _npcLabel(id) {
        return {
            elder  : 'Spirit Elder',
            garden : 'Garden Spirit',
            forge  : 'Forge Spirit',
            crystal: 'Crystal Spirit'
        }[id] || id;
    }

    // ── Boot ─────────────────────────────────────────────────────

    const scene = buildScene();

    engine.runRenderLoop(function () {
        scene.render();
    });

    window.addEventListener('resize', function () {
        engine.resize();
    });

    window.addEventListener('keydown', function (e) {
        if (e.key !== 'F3') return;
        if (scene.debugLayer.isVisible()) scene.debugLayer.hide();
        else scene.debugLayer.show({ embedMode: true });
    });

})();
