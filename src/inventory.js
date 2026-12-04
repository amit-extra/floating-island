
/**
 * inventory.js
 * Item types, inventory state (10 slots), HUD rendering,
 * notification popup, and interaction prompt.
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── Item catalogue ────────────────────────────────────────

    FI.ITEMS = {
        wood:         { name: 'Wood',         icon: '🪵', stackSize: 20 },
        stone:        { name: 'Stone',        icon: '🪨', stackSize: 20 },
        fiber:        { name: 'Fiber',        icon: '🌿', stackSize: 20 },
        seeds:        { name: 'Seeds',        icon: '🌱', stackSize: 20 },
        food:         { name: 'Food',         icon: '🌾', stackSize: 20 },
        rope:         { name: 'Rope',         icon: '🧵', stackSize: 10 },
        axe:          { name: 'Axe',          icon: '🪓', stackSize: 1 },
        pickaxe:      { name: 'Pickaxe',      icon: '⛏', stackSize: 1 },
        hoe:          { name: 'Hoe',          icon: '🔧', stackSize: 1 },
        watering_can: { name: 'Watering Can', icon: '🪣', stackSize: 1 },

        // ── Phase 3 items ─────────────────────────────────────
        sky_herb:     { name: 'Sky Herb',     icon: '💐', stackSize: 20 },
        iron_ore:     { name: 'Iron Ore',     icon: '⚙', stackSize: 20 },
        sky_crystal:  { name: 'Sky Crystal',  icon: '💎', stackSize: 10 },
        glider:       { name: 'Glider',       icon: '🪂', stackSize: 1 },

        // ── Phase 4 items ─────────────────────────────────────
        sky_potion:   { name: 'Sky Potion',   icon: '🧪', stackSize: 10 },
        iron_tool:    { name: 'Iron Tool',    icon: '🔩', stackSize: 5 },
    };

    // ── Inventory state ───────────────────────────────────────

    const SLOT_COUNT = 10;

    FI.inventory = {
        slots       : new Array(SLOT_COUNT).fill(null), // { type, count } | null
        selectedSlot: 0
    };

    // ── Core API ──────────────────────────────────────────────

    FI.addItem = function (type, count) {
        const slots = FI.inventory.slots;
        const max   = (FI.ITEMS[type] || {}).stackSize || 20;
        let rem = count;

        // Top up existing stacks first
        for (let i = 0; i < slots.length && rem > 0; i++) {
            if (slots[i] && slots[i].type === type && slots[i].count < max) {
                const space = max - slots[i].count;
                const add   = Math.min(space, rem);

                slots[i].count += add;
                rem -= add;
            }
        }

        // Fill empty slots
        for (let i = 0; i < slots.length && rem > 0; i++) {
            if (!slots[i]) {
                slots[i] = { type: type, count: Math.min(rem, max) };
                rem -= Math.min(rem, max);
            }
        }

        FI.updateInventoryHUD();

        return rem <= 0; // true if everything fit
    };

    FI.removeItem = function (type, count) {
        if (!FI.hasItem(type, count)) return false;

        const slots = FI.inventory.slots;
        let rem = count;

        for (let i = 0; i < slots.length && rem > 0; i++) {
            if (slots[i] && slots[i].type === type) {
                const take = Math.min(slots[i].count, rem);

                slots[i].count -= take;
                rem -= take;

                if (slots[i].count === 0) slots[i] = null;
            }
        }

        FI.updateInventoryHUD();

        return true;
    };

    FI.hasItem = function (type, count) {
        return FI.getItemCount(type) >= (count || 1);
    };

    FI.getItemCount = function (type) {
        let total = 0;

        FI.inventory.slots.forEach(function (s) {
            if (s && s.type === type) total += s.count;
        });

        return total;
    };

    // ── HUD rendering ─────────────────────────────────────────

    FI.updateInventoryHUD = function () {
        const bar = document.getElementById('inventoryBar');

        if (!bar) return;

        bar.innerHTML = '';

        for (let i = 0; i < SLOT_COUNT; i++) {
            const slot = FI.inventory.slots[i];
            const el   = document.createElement('div');

            el.className = 'inv-slot' +
                (i === FI.inventory.selectedSlot ? ' inv-selected' : '');

            el.dataset.idx = i;

            if (slot) {
                const def = FI.ITEMS[slot.type] || {};

                el.innerHTML =
                    '<span class="inv-icon">' +
                    (def.icon || '?') +
                    '</span>' +
                    (slot.count > 1
                        ? '<span class="inv-count">' +
                          slot.count +
                          '</span>'
                        : '');

                el.title = (def.name || slot.type) + ' x ' + slot.count;
            }

            el.addEventListener('click', function () {
                FI.inventory.selectedSlot = parseInt(this.dataset.idx);
                FI.updateInventoryHUD();
            });

            bar.appendChild(el);
        }
    };

    // Keys 1–0 select inventory slots
    window.addEventListener('keydown', function (e) {
        const n = parseInt(e.key);

        if (n >= 1 && n <= 9) {
            FI.inventory.selectedSlot = n - 1;
            FI.updateInventoryHUD();
        } else if (e.key === '0') {
            FI.inventory.selectedSlot = 9;
            FI.updateInventoryHUD();
        }
    });

    // ── Notification popup ────────────────────────────────────

    FI._notifTimer = null;

    FI.showNotification = function (text, ms) {
        const el = document.getElementById('notification');

        if (!el) return;

        el.textContent = text;
        el.style.opacity = '1';

        clearTimeout(FI._notifTimer);

        FI._notifTimer = setTimeout(function () {
            el.style.opacity = '0';
        }, ms || 2200);
    };

    // ── Interaction prompt ────────────────────────────────────

    FI.showInteractPrompt = function (text) {
        const el = document.getElementById('interactPrompt');

        if (el) {
            el.textContent = text || '[E] Interact';
            el.style.display = 'block';
        }
    };

    FI.hideInteractPrompt = function () {
        const el = document.getElementById('interactPrompt');

        if (el) el.style.display = 'none';
    };

    // ── Food eating (F key) ────────────────────────────────────

    window.addEventListener('keydown', function (e) {
        if (e.key !== 'f' && e.key !== 'F') return;

        if (!FI.hasItem('food', 1)) {
            FI.showNotification('No food in inventory!');
            return;
        }

        FI.removeItem('food', 1);

        if (FI.playerState) {
            FI.playerState.health = Math.min(
                100, FI.playerState.health + 30
            );

            FI.playerState.stamina = Math.min(
                100, FI.playerState.stamina + 40
            );
        }

        FI.showNotification('Ate food! +30 HP  +40 Stamina');
    });

})();
