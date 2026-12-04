
/**
 * skills.js
 * XP system + three-branch skill tree (Gatherer / Crafter / Explorer).
 * Press K to open the skill tree.
 *
 * Tier costs: Tier 1 = 50 XP | Tier 2 = 150 XP | Tier 3 = 300 XP
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── XP pools ──────────────────────────────────────────────

    FI.xp = { gatherer: 0, crafter: 0, explorer: 0 };

    FI.addXP = function (branch, amount) {
        if (!FI.xp.hasOwnProperty(branch)) return;
        FI.xp[branch] += amount;

        // Subtle notification (only every 50 pts to avoid spam)
        if (Math.floor(FI.xp[branch] / 50) >
            Math.floor((FI.xp[branch] - amount) / 50)) {
            FI.showNotification && FI.showNotification(
                '+' + amount + ' ' + _branchName(branch) + ' XP'
            );
        }

        FI.renderSkillTree();
    };

    // ── Skill data ────────────────────────────────────────────

    const SKILL_COSTS = [50, 150, 300];

    const SKILL_DEFS = {
        gatherer: [
            {
                tier: 1,
                name: 'Eager Hands',
                desc: 'Each resource gather yields +1 extra item.'
            },
            {
                tier: 2,
                name: 'Swift Harvest',
                desc: 'Resource respawn time is halved.'
            },
            {
                tier: 3,
                name: 'Tracker\'s Eye',
                desc: 'Interaction range for resources increased by 50%.'
            },
        ],
        crafter: [
            {
                tier: 1,
                name: 'Apprentice',
                desc: 'Crafting grants double XP.'
            },
            {
                tier: 2,
                name: 'Resourceful',
                desc: 'Each recipe uses 1 fewer of its cheapest ingredient (min 1).'
            },
            {
                tier: 3,
                name: 'Grandmaster',
                desc: 'Crafting always produces 2 items instead of 1.'
            },
        ],
        explorer: [
            {
                tier: 1,
                name: 'Wind Rider',
                desc: 'Glider speed increased by +3 m/s.'
            },
            {
                tier: 2,
                name: 'Sky Legs',
                desc: 'Unlocks double jump (press Space again mid-air).'
            },
            {
                tier: 3,
                name: 'Endless Wings',
                desc: 'Glider descent is nearly cancelled — almost infinite glide.'
            },
        ],
    };

    // ── Skill state ───────────────────────────────────────────

    FI.skills = {
        gatherer: { tier: 0 },
        crafter:  { tier: 0 },
        explorer: { tier: 0 },
    };

    // ── Unlock logic ──────────────────────────────────────────

    FI.unlockSkillTier = function (branch) {
        const cur = FI.skills[branch].tier;

        if (cur >= 3) {
            FI.showNotification('Already at max tier!');
            return false;
        }

        const cost = SKILL_COSTS[cur];

        if (FI.xp[branch] < cost) {
            FI.showNotification(
                'Need ' + cost + ' ' + _branchName(branch) +
                ' XP (have ' + Math.floor(FI.xp[branch]) + ')'
            );
            return false;
        }

        FI.xp[branch] -= cost;
        FI.skills[branch].tier++;

        const def = SKILL_DEFS[branch][cur];

        FI.showNotification('Skill unlocked: ' + def.name + '!');
        FI.renderSkillTree();

        return true;
    };

    // ── Skill effect helpers (called by other modules) ──────────

    // Extra items per gather (Gatherer tier 1+)
    FI.getGatherBonus = function () {
        return FI.skills.gatherer.tier >= 1 ? 1 : 0;
    };

    // Resource respawn multiplier (Gatherer tier 2)
    FI.getRespawnMultiplier = function () {
        return FI.skills.gatherer.tier >= 2 ? 0.5 : 1.0;
    };

    // Interaction range modifier (Gatherer tier 3)
    FI.getGatherRange = function (base) {
        return FI.skills.gatherer.tier >= 3 ? base * 1.5 : base;
    };

    // Glide speed bonus (Explorer tier 1)
    FI.getGlideSpeed = function () {
        return 14 + (FI.skills.explorer.tier >= 1 ? 3 : 0);
    };

    // Glide gravity (Explorer tier 3)
    FI.getGlideGravity = function () {
        return FI.skills.explorer.tier >= 3 ? -0.8 : -2.8;
    };

    // Double jump available (Explorer tier 2)
    FI.hasDoubleJump = function () {
        return FI.skills.explorer.tier >= 2;
    };

    // Crafter XP multiplier (Crafter tier 1)
    FI.getCrafterXPMultiplier = function () {
        return FI.skills.crafter.tier >= 1 ? 2 : 1;
    };

    // Craft result count (Crafter tier 3)
    FI.getCraftCount = function () {
        return FI.skills.crafter.tier >= 3 ? 2 : 1;
    };

    // ── Skill Tree UI ─────────────────────────────────────────

    FI._skillsOpen = false;

    FI.openSkillTree = function () {
        FI._skillsOpen = true;
        FI.renderSkillTree();

        const sk = document.getElementById('skillMenu');
        if (sk) sk.style.display = 'flex';
    };

    FI.closeSkillTree = function () {
        FI._skillsOpen = false;

        const sk = document.getElementById('skillMenu');
        if (sk) sk.style.display = 'none';
    };

    FI.renderSkillTree = function () {
        const body = document.getElementById('skillBody');
        if (!body) return;

        const branches = ['gatherer', 'crafter', 'explorer'];
        const icons = {
            gatherer: '⛏',
            crafter: '🔨',
            explorer: '🪂'
        };

        let html = '<div class="sk-cols">';

        branches.forEach(function (branch) {
            const myXP = Math.floor(FI.xp[branch]);
            const myTier = FI.skills[branch].tier;

            html += '<div class="sk-col">';

            html += '<div class="sk-col-hdr">' +
                icons[branch] + ' ' + _branchName(branch) +
                '<span class="sk-xp">' + myXP +
                ' XP</span></div>';

            SKILL_DEFS[branch].forEach(function (def) {
                const unlocked = myTier >= def.tier;
                const isCurrent = myTier === def.tier - 1;
                const cost = SKILL_COSTS[def.tier - 1];
                const canBuy = isCurrent && myXP >= cost;

                let cls = 'sk-node';

                if (unlocked) cls += ' sk-unlocked';
                else if (isCurrent) cls += ' sk-available';
                else cls += ' sk-locked';

                html += '<div class="' + cls + '">';

                html += '<div class="sk-node-name">' +
                    (unlocked ? '✓ ' : '') +
                    def.name + '</div>';

                html += '<div class="sk-node-desc">' +
                    def.desc + '</div>';

                if (!unlocked) {
                    html += '<div class="sk-node-cost">Cost: ' +
                        cost + ' XP</div>';

                    html += '<button class="sk-btn" data-branch="' +
                        branch + '"' +
                        (canBuy ? '' : ' disabled') +
                        '>Unlock</button>';
                }

                html += '</div>';
            });

            html += '</div>';
        });

        html += '</div>';

        body.innerHTML = html;

        // Attach unlock handlers
        body.querySelectorAll('.sk-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                FI.unlockSkillTier(this.dataset.branch);
            });
        });
    };

    // K key – toggle skill tree
    window.addEventListener('keydown', function (e) {
        if (e.key !== 'k' && e.key !== 'K') return;
        if (FI._craftingOpen || FI._journalOpen) return;

        if (FI._skillsOpen) FI.closeSkillTree();
        else FI.openSkillTree();
    });

    window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && FI._skillsOpen)
            FI.closeSkillTree();
    });

    // ── Helpers ───────────────────────────────────────────────

    function _branchName(b) {
        return {
            gatherer: 'Gatherer',
            crafter: 'Crafter',
            explorer: 'Explorer'
        }[b] || b;
    }

})();
