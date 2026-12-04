
/**
 * crafting.js
 * Workbench mesh, recipe definitions, and the crafting-menu overlay.
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── Recipe catalogue ───────────────────────────────────────

    FI.recipes = [
        {
            id: 'axe', name: 'Axe', icon: '🪓',
            result: { type: 'axe', count: 1 },
            ingredients: [
                { type: 'wood', count: 3 },
                { type: 'stone', count: 2 }
            ]
        },
        {
            id: 'pickaxe', name: 'Pickaxe', icon: '⛏',
            result: { type: 'pickaxe', count: 1 },
            ingredients: [
                { type: 'wood', count: 3 },
                { type: 'stone', count: 3 }
            ]
        },
        {
            id: 'hoe', name: 'Hoe', icon: '🥄',
            result: { type: 'hoe', count: 1 },
            ingredients: [
                { type: 'wood', count: 2 },
                { type: 'stone', count: 1 }
            ]
        },
        {
            id: 'watering_can', name: 'Watering Can', icon: '🪣',
            result: { type: 'watering_can', count: 1 },
            ingredients: [
                { type: 'wood', count: 2 },
                { type: 'stone', count: 2 }
            ]
        },
        {
            id: 'rope', name: 'Rope', icon: '🧵',
            result: { type: 'rope', count: 2 },
            ingredients: [
                { type: 'fiber', count: 3 }
            ]
        },

        // ── Phase 3 recipes ────────────────────────────────────
        {
            id: 'glider', name: 'Glider', icon: '🪂',
            result: { type: 'glider', count: 1 },
            ingredients: [
                { type: 'rope', count: 2 },
                { type: 'fiber', count: 4 }
            ]
        },

        // ── Phase 4 story recipes ──────────────────────────────
        {
            id: 'sky_potion', name: 'Sky Potion', icon: '🧪',
            result: { type: 'sky_potion', count: 1 },
            ingredients: [
                { type: 'sky_herb', count: 3 },
                { type: 'food', count: 1 }
            ]
        },
        {
            id: 'iron_tool', name: 'Iron Tool', icon: '🔩',
            result: { type: 'iron_tool', count: 1 },
            ingredients: [
                { type: 'iron_ore', count: 5 },
                { type: 'wood', count: 2 }
            ]
        },
    ];

    // ── Workbench mesh ─────────────────────────────────────────

    FI._workbench = null;

    FI.createWorkbench = function (scene) {
        const wx = -6, wz = -4;
        const wy = FI.islandHeight ? FI.islandHeight(wx, wz) : 0;

        const root = new BABYLON.TransformNode('workbench', scene);
        root.position.set(wx, wy, wz);

        // Table top
        const top = BABYLON.MeshBuilder.CreateBox('wb_top', {
            width: 1.9, height: 0.14, depth: 1.0
        }, scene);

        top.parent     = root;
        top.position.y = 1.0;
        FI.applyToon(top, new BABYLON.Color3(0.60, 0.38, 0.18), scene, 0.025);

        // Four legs
        const legOffsets = [
            [0.80, 0.42],
            [0.80, -0.42],
            [-0.80, 0.42],
            [-0.80, -0.42]
        ];

        legOffsets.forEach(function (lo, i) {
            const leg = BABYLON.MeshBuilder.CreateBox('wb_leg_' + i, {
                width: 0.12, height: 1.0, depth: 0.12
            }, scene);

            leg.parent = root;
            leg.position.set(lo[0], 0.5, lo[1]);
            FI.applyToon(leg, new BABYLON.Color3(0.48, 0.30, 0.13), scene, 0.015);
        });

        // Small items on the table (visual detail)
        const tool = BABYLON.MeshBuilder.CreateBox('wb_tool', {
            width: 0.12, height: 0.4, depth: 0.08
        }, scene);

        tool.parent = root;
        tool.position.set(0.5, 1.28, 0.1);
        tool.rotation.z = 0.4;
        FI.applyToon(tool, new BABYLON.Color3(0.70, 0.55, 0.30), scene, 0.01);

        FI._workbench = {
            mesh    : root,
            position: new BABYLON.Vector3(wx, wy, wz)
        };

        return FI._workbench;
    };

    FI.getWorkbenchDist = function (playerPos) {
        if (!FI._workbench) return Infinity;
        return BABYLON.Vector3.Distance(playerPos, FI._workbench.position);
    };

    // ── Crafting menu ──────────────────────────────────────────

    FI._craftingOpen = false;

    FI.openCraftingMenu = function () {
        FI._craftingOpen = true;

        const menu = document.getElementById('craftingMenu');
        if (!menu) return;

        _renderRecipes();
        menu.style.display = 'flex';
    };

    FI.closeCraftingMenu = function () {
        FI._craftingOpen = false;

        const menu = document.getElementById('craftingMenu');
        if (menu) menu.style.display = 'none';
    };

    function _renderRecipes() {
        const list = document.getElementById('craftingList');
        if (!list) return;

        list.innerHTML = '';

        FI.recipes.forEach(function (recipe) {
            const canCraft = recipe.ingredients.every(function (ing) {
                return FI.hasItem(ing.type, ing.count);
            });

            const ingHTML = recipe.ingredients.map(function (ing) {
                const have = FI.getItemCount(ing.type);
                const def  = FI.ITEMS[ing.type] || {};

                return '<span class="ci-ing ' +
                    (have >= ing.count ? 'ci-ok' : 'ci-miss') + '">' +
                    (def.icon || '') + ' ' + have + '/' + ing.count +
                    '</span>';
            }).join('');

            const row = document.createElement('div');
            row.className = 'craft-row' + (canCraft ? ' cr-ready' : '');

            row.innerHTML =
                '<span class="cr-icon">' + recipe.icon + '</span>' +
                '<span class="cr-name">' + recipe.name + '</span>' +
                '<span class="cr-ings">' + ingHTML + '</span>' +
                '<button class="cr-btn"' +
                (canCraft ? '' : ' disabled') +
                '>Craft</button>';

            row.querySelector('.cr-btn').addEventListener('click', function () {
                FI.craftItem(recipe);
                _renderRecipes(); // refresh availability
            });

            list.appendChild(row);
        });
    }

    FI.craftItem = function (recipe) {
        // Check ingredients (Crafter tier 2: cheapest ingredient costs 1 fewer)
        const effectiveIngs = recipe.ingredients.map(function (ing) {
            if (FI.skills && FI.skills.crafter.tier >= 2) {
                return {
                    type: ing.type,
                    count: Math.max(1, ing.count - 1)
                };
            }
            return ing;
        });

        const ok = effectiveIngs.every(function (ing) {
            return FI.hasItem(ing.type, ing.count);
        });

        if (!ok) return false;

        effectiveIngs.forEach(function (ing) {
            FI.removeItem(ing.type, ing.count);
        });

        // Crafter tier 3: produce 2 of the result
        const resultCount = recipe.result.count *
            (FI.getCraftCount ? FI.getCraftCount() : 1);

        FI.addItem(recipe.result.type, resultCount);
        FI.showNotification('Crafted: ' + recipe.name + '!');

        // XP (Crafter tier 1 doubles XP)
        const xpAmt = 15 *
            (FI.getCrafterXPMultiplier ? FI.getCrafterXPMultiplier() : 1);

        FI.addXP && FI.addXP('crafter', xpAmt);

        // Story tracking
        if (FI.story) {
            FI.story.crafted[recipe.id] = true;
            FI.checkStoryProgress && FI.checkStoryProgress();
        }

        return true;
    };

    // Escape closes the menu
    window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && FI._craftingOpen) FI.closeCraftingMenu();
    });

})();
