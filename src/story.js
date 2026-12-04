
/**
 * story.js
 * 4-chapter adventure quest system + in-game journal.
 * Press J to open the journal. Story advances automatically when
 * objectives are met (checked after every craft / gather / NPC talk).
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // ── Chapter definitions ───────────────────────────────────

    const CHAPTERS = [
        {
            num: 1,
            title: 'Chapter 1 – The Awakening',
            intro: 'You have landed on a floating island adrift in the endless sky. A glowing spirit waits for you at the centre. Gather resources and prove yourself.',
            objectives: [
                {
                    id: 'ch1_talk',
                    desc: 'Talk to the Spirit Elder on the main island'
                },
                {
                    id: 'ch1_axe',
                    desc: 'Craft an Axe at the Workbench'
                },
            ],
            lore: 'Legend says the sky world was once a single continent that shattered into islands after the Great Drift. Spirits watch over each fragment, waiting for a restorer.',
        },
        {
            num: 2,
            title: 'Chapter 2 – The Garden\'s Secret',
            intro: 'The east bridge is now clear. Cross it to find the Sky Garden, where rare herbs hold healing power.',
            objectives: [
                {
                    id: 'ch2_talk',
                    desc: 'Find the Garden Spirit on Sky Garden island'
                },
                {
                    id: 'ch2_potion',
                    desc: 'Craft a Sky Potion at the Workbench'
                },
            ],
            lore: 'Sky Herbs absorb pure sky-light and store it as essence. When brewed, they create a potion that strengthens the drinker\'s bond with the floating islands.',
        },
        {
            num: 3,
            title: 'Chapter 3 – The Volcano\'s Gift',
            intro: 'The northern bridge leads to a volcanic island. The Forge Spirit there knows secrets of metal-working.',
            objectives: [
                {
                    id: 'ch3_talk',
                    desc: 'Meet the Forge Spirit on the Rocky Island'
                },
                {
                    id: 'ch3_iron',
                    desc: 'Craft an Iron Tool at the Workbench'
                },
            ],
            lore: 'Iron from volcanic islands carries residual sky-fire. Tools forged with it can cut through crystal formations that resist ordinary stone tools.',
        },
        {
            num: 4,
            title: 'Chapter 4 – The Crystal Vision',
            intro: 'The Crystal Isle floats high above the northwest sky. You will need a Glider to reach it. Collect the ancient Sky Crystals and return them to the main island.',
            objectives: [
                {
                    id: 'ch4_reach',
                    desc: 'Reach Crystal Isle (craft a Glider first)'
                },
                {
                    id: 'ch4_spirit',
                    desc: 'Speak to the Crystal Spirit'
                },
                {
                    id: 'ch4_gather',
                    desc: 'Gather all 4 Sky Crystals'
                },
            ],
            lore: 'Sky Crystals are fragments of the original continent\'s core. Reuniting them on the main island will re-anchor the sky world and prevent another Great Drift.',
        },
    ];

    // ── State ─────────────────────────────────────────────────

    FI.story = {
        chapter: 1,
        done: {},
        crafted: {},
        crystals: 0,
        npcTalked: {},
        journalEntries: [],
        finished: false
    };

    // ── Objective completion checks ────────────────────────────

    const COMPLETE_CHECK = {
        1: function () {
            return FI.story.done.ch1_talk &&
                   FI.story.crafted.axe;
        },
        2: function () {
            return FI.story.done.ch2_talk &&
                   FI.story.crafted.sky_potion;
        },
        3: function () {
            return FI.story.done.ch3_talk &&
                   FI.story.crafted.iron_tool;
        },
        4: function () {
            return FI.story.done.ch4_spirit &&
                   FI.getItemCount('sky_crystal') >= 4;
        },
    };

    FI.checkStoryProgress = function () {
        if (FI.story.finished) return;

        const ch = FI.story.chapter;
        const chk = COMPLETE_CHECK[ch];

        if (!chk || !chk()) return;

        if (ch < 4) {
            FI.story.chapter++;

            const next = CHAPTERS[ch];

            FI.showNotification(
                '✦ ' + next.title + ' – begun!'
            );

            _addJournalEntry(
                'Quest Advanced',
                next.intro
            );

            FI.renderJournal();

        } else {
            FI.story.finished = true;

            FI.showNotification(
                '✦ The Sky World is restored! Congratulations!'
            );

            _addJournalEntry(
                'The End',
                'You have gathered the essence of all four islands. The sky world is restored. The Great Drift will not come again. – The Crystal Spirit'
            );

            FI.renderJournal();
        }
    };

    // Mark an objective done and re-check progress

    FI.completeObjective = function (id) {
        if (FI.story.done[id]) return;

        FI.story.done[id] = true;

        FI.checkStoryProgress();
        FI.renderJournal();
    };

    // ── Journal entry log ──────────────────────────────────────

    function _addJournalEntry(title, text) {
        FI.story.journalEntries.unshift({
            title: title,
            text: text
        });
    }

    // ── Journal UI ─────────────────────────────────────────────

    FI._journalOpen = false;

    FI.openJournal = function () {
        FI._journalOpen = true;

        FI.renderJournal();

        const jm = document.getElementById('journalMenu');

        if (jm) jm.style.display = 'flex';
    };

    FI.closeJournal = function () {
        FI._journalOpen = false;

        const jm = document.getElementById('journalMenu');

        if (jm) jm.style.display = 'none';
    };

    FI.renderJournal = function () {
        const body = document.getElementById('journalBody');

        if (!body) return;

        const ch = CHAPTERS[FI.story.chapter - 1];
        const done = FI.story.done;

        let html = '';

        // Current chapter

        if (ch) {
            html += '<div class="jn-chapter"><span class="jn-ch-title">' +
                ch.title + '</span>';

            html += '<p class="jn-intro">' +
                ch.intro + '</p>';

            html += '<ul class="jn-obj">';

            ch.objectives.forEach(function (o) {
                const tick = done[o.id] ? '✓' : '□';
                const cls = done[o.id] ? 'jn-done' : '';

                html += '<li class="' + cls + '">' +
                    tick + ' ' + o.desc + '</li>';
            });

            html += '</ul>';

            if (ch.lore) {
                html += '<p class="jn-lore">📖 ' +
                    ch.lore + '</p>';
            }

            html += '</div>';
        }

        // Completed chapters

        for (let i = FI.story.chapter - 2; i >= 0; i--) {
            const c = CHAPTERS[i];

            html += '<div class="jn-past"><span class="jn-past-title">✓ ' +
                c.title + '</span></div>';
        }

        // Log entries

        FI.story.journalEntries.forEach(function (e) {
            html += '<div class="jn-entry"><strong>' +
                e.title + '</strong><p>' +
                e.text + '</p></div>';
        });

        body.innerHTML = html ||
            '<p style="color:rgba(255,255,255,0.4);">No entries yet.</p>';
    };

    // J key – toggle journal

    window.addEventListener('keydown', function (e) {
        if (e.key !== 'j' && e.key !== 'J') return;

        if (FI._craftingOpen || FI._skillsOpen) return;

        if (FI._journalOpen) FI.closeJournal();
        else FI.openJournal();
    });

    // Escape closes the journal

    window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && FI._journalOpen) {
            FI.closeJournal();
        }
    });

    // Add first journal entry on load

    _addJournalEntry('Day 1', CHAPTERS[0].intro);

})();
