(function () {
    'use strict';

    const { GameEngine } = window.CarpangaEngine;
    const { t, setLanguage, getLanguage } = window.CarpangaI18n;
    const Sound = window.CarpangaSound;
    const TutorialSteps = window.CarpangaTutorialSteps;

    const state = {
        view: 'menu',
        mode: 'duel', // 'duel' | 'single' | 'timed' | 'tutorial'
        pendingBotMode: 'single',
        botLevel: 2,
        engine: null,
        rotateTabletop: false,
        matchStartMs: 0,
        turnTimerId: null,
        turnRemainingSec: 30,
        botTimeoutId: null,
        tutorialStepIdx: 0,
        tutorialLock: false,
        tutorialTimeouts: [],
        lastCapturedValue: null,
        activeHints: {
            availMoves: [],
            availCells: [],
            fatalMoves: []
        }
    };

    const TURN_SECONDS = 30;

    const dom = {};

    function $(id) {
        return document.getElementById(id);
    }

    function cacheDom() {
        const ids = [
            'viewMenu', 'viewGame', 'brandHomeBtn', 'gameStatusBanner',
            'turnBadge', 'turnBadgeText', 'lastPickBadge', 'lastPickValue',
            'timerBadge', 'timerValue',
            'btnRotateMode', 'btnRestartGame', 'btnBackToMenu', 'btnSoundToggle',
            'soundGlyph', 'btnLangToggle', 'langTag', 'btnFullscreen', 'fullscreenGlyph',
            'btnMenuDuel', 'btnMenuSingle', 'btnMenuTimed', 'btnMenuTutorial',
            'arenaLayout', 'panelP1', 'panelP2', 'p1DisplayName', 'p1SubInfo', 'p1TurnBadge', 'p1TimerTrack', 'p1TimerFill',
            'p2DisplayName', 'p2SubInfo', 'p2TurnBadge', 'p2TimerTrack', 'p2TimerFill', 'padP1', 'padP2', 'boardWrapper', 'boardGrid',
            'tutorialFullOverlay', 'tutorialFullText', 'tutorialContinueHint', 'btnOverlayReturnHome',
            'helperBar', 'helperBarText', 'helperTimerPill', 'helperTimerValue', 'btnTutorialNext', 'tutorialExitBar', 'tutorialStepBadge', 'btnTutorialReturnHome', 'hintsBar',
            'btnHintAvailable', 'btnHintFatal', 'btnHintAuto',
            'lblHintAvailable', 'lblHintFatal', 'lblHintAuto',
            'modalDifficulty', 'diffModalTitle', 'diffSelectGrid',
            'modalGamePopup', 'popupIcon', 'popupTitle', 'popupSummary', 'popupActions'
        ];
        for (const id of ids) {
            dom[id] = $(id);
        }
    }

    function getPlayerNames() {
        if (state.mode === 'tutorial') {
            return getLanguage() === 'tr'
                ? { p1: 'Sen (Mavi)', p2: 'Rakip (Kırmızı)' }
                : { p1: 'You (Blue)', p2: 'Opponent (Red)' };
        }
        if (state.mode === 'duel') {
            return {
                p1: t('player_blue_name'),
                p2: t('player_red_name')
            };
        }
        return {
            p1: t('player_you_name'),
            p2: `${t('hud_player_bot')} (${getDifficultyLabel(state.botLevel)})`
        };
    }

    function getDifficultyLabel(level) {
        const map = {
            1: 'maingame_level_easy',
            2: 'maingame_level_medium',
            3: 'maingame_level_hard',
            4: 'maingame_level_master'
        };
        return t(map[level] || 'maingame_level_medium');
    }

    // ==================== LOCALIZATION & GLOBAL UI ====================
    function applyTranslations() {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (key) el.textContent = t(key);
        });
        dom.langTag.textContent = getLanguage().toUpperCase();
        dom.soundGlyph.textContent = Sound.isMuted() ? '🔇' : '🔊';
        dom.btnSoundToggle.title = Sound.isMuted() ? t('menu_sound_off') : t('menu_sound_on');
        dom.btnRotateMode.title = t('hud_btn_rotate');
        dom.btnRestartGame.title = t('hud_btn_restart');
        dom.btnBackToMenu.title = t('hud_btn_menu');
        dom.padP1.setAttribute('aria-label', t('pad_p1_aria'));
        dom.padP2.setAttribute('aria-label', t('pad_p2_aria'));

        if (!dom.modalDifficulty.classList.contains('hidden')) {
            dom.diffModalTitle.textContent = state.pendingBotMode === 'timed'
                ? t('diff_modal_timed')
                : t('diff_modal_single');
        }

        if (state.view === 'game' && state.engine) {
            if (state.mode === 'tutorial') {
                const names = getPlayerNames();
                dom.p1DisplayName.textContent = names.p1;
                dom.p2DisplayName.textContent = names.p2;
                dom.p1SubInfo.textContent = t('player_blue_sub');
                dom.p2SubInfo.textContent = t('player_red_sub');
                const step = TutorialSteps[state.tutorialStepIdx];
                if (step) {
                    const msg = t(step.key);
                    dom.helperBarText.textContent = msg;
                    dom.tutorialFullText.textContent = msg;
                }
                dom.tutorialStepBadge.textContent = t('tutorial_step_badge', { cur: state.tutorialStepIdx + 1, total: TutorialSteps.length });
                dom.tutorialContinueHint.textContent = t('tutorial_sub_helper_text');
                dom.btnTutorialNext.textContent = t('tutorial_sub_helper_text');
            } else {
                renderGameUI();
            }
        }
    }

    let boardResizeRaf = 0;

    function syncResponsiveBoardSize() {
        const wrapper = dom.boardWrapper;
        if (!wrapper) return;
        const stage = wrapper.parentElement;
        if (!stage) return;

        if (window.innerWidth > 960) {
            wrapper.style.width = '';
            wrapper.style.height = '';
            return;
        }

        if (state.view !== 'game') return;

        const stageStyle = window.getComputedStyle(stage);
        const gapPx = parseFloat(stageStyle.rowGap || stageStyle.gap || '5') || 5;
        let siblingH = 0;
        let visibleSiblings = 0;
        for (const child of stage.children) {
            if (child === wrapper || child.classList.contains('hidden')) continue;
            const rect = child.getBoundingClientRect();
            if (rect.height > 0) {
                siblingH += rect.height;
                visibleSiblings++;
            }
        }

        const availH = stage.clientHeight - siblingH - gapPx * visibleSiblings;
        const availW = stage.clientWidth;
        const side = Math.max(150, Math.floor(Math.min(availW, availH, 520)));
        wrapper.style.width = `${side}px`;
        wrapper.style.height = `${side}px`;
    }

    function scheduleBoardResize() {
        if (boardResizeRaf) cancelAnimationFrame(boardResizeRaf);
        boardResizeRaf = requestAnimationFrame(() => {
            boardResizeRaf = 0;
            syncResponsiveBoardSize();
        });
    }

    function switchView(viewName) {
        state.view = viewName;
        dom.viewMenu.classList.toggle('active', viewName === 'menu');
        dom.viewGame.classList.toggle('active', viewName === 'game');

        const inGame = viewName === 'game';
        dom.gameStatusBanner.classList.toggle('hidden', !inGame);
        dom.btnBackToMenu.classList.toggle('hidden', !inGame);
        dom.btnRestartGame.classList.toggle('hidden', !inGame || state.mode === 'tutorial');
        dom.btnRotateMode.classList.toggle('hidden', !inGame || state.mode !== 'duel');

        if (!inGame) {
            clearTimers();
        } else {
            scheduleBoardResize();
        }
    }

    function openModal(id) {
        $(id).classList.remove('hidden');
    }

    function closeModal(id) {
        $(id).classList.add('hidden');
    }

    function clearTimers() {
        if (state.turnTimerId) {
            clearInterval(state.turnTimerId);
            state.turnTimerId = null;
        }
        if (state.botTimeoutId) {
            clearTimeout(state.botTimeoutId);
            state.botTimeoutId = null;
        }
        for (const tid of state.tutorialTimeouts) {
            clearTimeout(tid);
        }
        state.tutorialTimeouts = [];
    }

    // ==================== DIFFICULTY PICKER ====================
    function openDifficultyModal(mode) {
        state.pendingBotMode = mode;
        dom.diffModalTitle.textContent = mode === 'timed'
            ? t('diff_modal_timed')
            : t('diff_modal_single');
        dom.diffSelectGrid.querySelectorAll('.diff-choice-btn').forEach(btn => {
            btn.classList.toggle('active', Number(btn.dataset.level) === state.botLevel);
        });
        openModal('modalDifficulty');
    }

    // ==================== GAME START & RENDER ====================
    function startMatch({ mode, botLevel }) {
        clearTimers();
        Sound.preload();

        state.mode = mode;
        state.botLevel = botLevel || state.botLevel || 2;
        state.rotateTabletop = false;
        state.lastCapturedValue = null;
        state.activeHints = { availMoves: [], availCells: [], fatalMoves: [] };
        state.matchStartMs = Date.now();

        state.engine = new GameEngine({
            mode,
            botLevel: state.botLevel,
            startingPlayer: mode === 'tutorial' ? 2 : 'random'
        });

        dom.btnRotateMode.classList.remove('active');
        dom.arenaLayout.classList.remove('rotated-p2');
        dom.tutorialFullOverlay.classList.add('hidden');
        dom.panelP1.classList.remove('hidden');
        dom.panelP2.classList.remove('hidden');
        dom.boardGrid.classList.remove('hidden');

        if (mode === 'tutorial') {
            const names = getPlayerNames();
            dom.p1DisplayName.textContent = names.p1;
            dom.p2DisplayName.textContent = names.p2;
            dom.p1SubInfo.textContent = t('player_blue_sub');
            dom.p2SubInfo.textContent = t('player_red_sub');
            dom.hintsBar.classList.add('hidden');
            dom.timerBadge.classList.add('hidden');
            dom.helperTimerPill.classList.add('hidden');
            dom.p1TimerTrack.classList.add('hidden');
            dom.p2TimerTrack.classList.add('hidden');
            dom.helperBar.classList.add('tutorial-active');
            dom.btnTutorialNext.classList.remove('hidden');
            dom.tutorialExitBar.classList.remove('hidden');
            updateTimerPill();
            switchView('game');
            buildBoardAndPads();
            initTutorialFlow();
            return;
        }

        dom.hintsBar.classList.toggle('hidden', mode !== 'single');
        dom.helperBar.classList.remove('tutorial-active');
        dom.btnTutorialNext.classList.add('hidden');
        dom.tutorialExitBar.classList.add('hidden');
        dom.timerBadge.classList.remove('hidden');
        dom.helperTimerPill.classList.remove('hidden');
        dom.p1TimerTrack.classList.remove('hidden');
        dom.p2TimerTrack.classList.remove('hidden');

        switchView('game');
        buildBoardAndPads();
        renderGameUI();
        resetTurnTimer();

        if ((mode === 'single' || mode === 'timed') && state.engine.currentPlayer === 2) {
            scheduleBotMove();
        }
    }

    function buildBoardAndPads() {
        dom.boardGrid.innerHTML = '';
        state.engine.gridElements.forEach(cell => {
            const div = document.createElement('div');
            div.className = 'grid-cell';
            div.dataset.value = String(cell.value);
            div.dataset.row = String(cell.row);
            div.dataset.col = String(cell.col);
            const span = document.createElement('span');
            span.className = 'cell-text';
            span.textContent = String(cell.value);
            div.appendChild(span);
            dom.boardGrid.appendChild(div);
        });

        buildDigitPad(dom.padP1, 1);
        buildDigitPad(dom.padP2, 2);
    }

    function buildDigitPad(container, playerNum) {
        container.innerHTML = '';
        for (let d = 1; d <= 9; d++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'digit-btn';
            btn.dataset.digit = String(d);
            btn.dataset.player = String(playerNum);
            const span = document.createElement('span');
            span.textContent = String(d);
            btn.appendChild(span);
            btn.addEventListener('click', () => onDigitClicked(playerNum, d));
            container.appendChild(btn);
        }
    }

    function renderGameUI() {
        const eng = state.engine;
        if (!eng) return;

        const names = getPlayerNames();
        dom.p1DisplayName.textContent = names.p1;
        dom.p1SubInfo.textContent = t('player_blue_sub');
        dom.p2DisplayName.textContent = names.p2;
        dom.p2SubInfo.textContent = state.mode === 'duel'
            ? t('player_red_sub')
            : getDifficultyLabel(state.botLevel);

        const isP1Turn = eng.currentPlayer === 1;
        dom.panelP1.classList.toggle('active-turn', eng.status === 'playing' && isP1Turn);
        dom.panelP1.classList.toggle('inactive-turn', eng.status === 'playing' && !isP1Turn);
        dom.panelP2.classList.toggle('active-turn', eng.status === 'playing' && !isP1Turn);
        dom.panelP2.classList.toggle('inactive-turn', eng.status === 'playing' && isP1Turn);

        const shouldRotate = state.mode === 'duel' && state.rotateTabletop && eng.currentPlayer === 2;
        dom.arenaLayout.classList.toggle('rotated-p2', shouldRotate);

        const activeName = isP1Turn ? names.p1 : names.p2;
        dom.turnBadgeText.textContent = `${t('hud_turn_label')}: ${activeName}`;
        dom.turnBadge.classList.toggle('p2-active', !isP1Turn);
        dom.lastPickValue.textContent = eng.lastPlayerMove > 0 ? String(eng.lastPlayerMove) : '—';

        if (state.mode !== 'tutorial') {
            if (eng.status === 'playing' && (state.mode === 'single' || state.mode === 'timed') && eng.currentPlayer === 2) {
                dom.helperBarText.textContent = t('hud_bot_thinking');
            } else if (eng.lastPlayerMove === 0) {
                dom.helperBarText.textContent = t('hud_first_move_tip');
            } else {
                dom.helperBarText.textContent = t('hud_multiply_tip', { last: eng.lastPlayerMove });
            }
        }

        const cellEls = dom.boardGrid.children;
        for (let i = 0; i < 36; i++) {
            const cell = eng.gridElements[i];
            const el = cellEls[i];
            el.classList.remove('owned-p1', 'owned-p2', 'hint-available', 'last-captured', 'winner-cell');

            if (cell.owner === 1) el.classList.add('owned-p1');
            else if (cell.owner === 2) el.classList.add('owned-p2');
            else if (state.activeHints.availCells.includes(cell.value)) {
                el.classList.add('hint-available');
            }

            if (state.lastCapturedValue === cell.value && cell.owner > 0) {
                el.classList.add('last-captured');
            }
            if (eng.winningLine && eng.winningLine.some(w => w.value === cell.value)) {
                el.classList.add('winner-cell');
            }
        }

        if (state.mode !== 'tutorial') {
            const avail = eng.getAvailableMultipliers();
            const isBotTurn = (state.mode === 'single' || state.mode === 'timed') && eng.currentPlayer === 2;
            const prevMover = eng.moveHistory.length > 0 ? eng.moveHistory[eng.moveHistory.length - 1] : null;

            updatePadButtons(dom.padP1, 1, eng.status === 'playing' && eng.currentPlayer === 1 && !isBotTurn, avail, prevMover);
            updatePadButtons(dom.padP2, 2, eng.status === 'playing' && eng.currentPlayer === 2 && !isBotTurn, avail, prevMover);

            if (state.mode === 'single') {
                const pHints = eng.players[eng.currentPlayer];
                const hintsDisabled = eng.status !== 'playing' || isBotTurn;
                dom.btnHintAvailable.disabled = hintsDisabled || (pHints.hintAvailable <= 0 && pHints.usedAt.available !== eng.turnNumber);
                dom.btnHintFatal.disabled = hintsDisabled || (pHints.hintDangerous <= 0 && pHints.usedAt.fatal !== eng.turnNumber);
                dom.btnHintAuto.disabled = hintsDisabled || (pHints.hintAuto <= 0 && pHints.usedAt.auto !== eng.turnNumber);

                dom.lblHintAvailable.textContent = `${t('maingame_hint_available')} x ${pHints.hintAvailable}`;
                dom.lblHintFatal.textContent = `${t('maingame_hint_fatal')} x ${pHints.hintDangerous}`;
                dom.lblHintAuto.textContent = `${t('maingame_hint_auto')} x ${pHints.hintAuto}`;
            }
            updateTimerPill();
        }
        scheduleBoardResize();
    }

    function updatePadButtons(padEl, padPlayer, canClick, availList, prevMover) {
        const isCurrent = state.engine.currentPlayer === padPlayer;
        padEl.querySelectorAll('.digit-btn').forEach(btn => {
            const d = Number(btn.dataset.digit);
            btn.classList.remove('selected-p1', 'selected-p2', 'hint-available', 'hint-fatal');

            const isValid = availList.includes(d);
            btn.disabled = !(canClick && isValid);

            if (prevMover && prevMover.player === padPlayer && prevMover.number === d) {
                btn.classList.add(padPlayer === 1 ? 'selected-p1' : 'selected-p2');
            }

            if (isCurrent && canClick) {
                if (state.activeHints.fatalMoves.includes(d)) {
                    btn.classList.add('hint-fatal');
                } else if (state.activeHints.availMoves.includes(d)) {
                    btn.classList.add('hint-available');
                }
            }
        });
    }

    // ==================== GAME MOVES & BOT ====================
    function onDigitClicked(playerNum, digit) {
        if (!state.engine || state.engine.status !== 'playing') return;

        if (state.mode === 'tutorial') {
            handleTutorialDigitClick(playerNum, digit);
            return;
        }

        if (state.engine.currentPlayer !== playerNum) return;
        if ((state.mode === 'single' || state.mode === 'timed') && playerNum === 2) return;

        executeMove(digit);
    }

    function executeMove(digit) {
        const eng = state.engine;
        const result = eng.makeMove(digit);
        if (!result.ok) return;

        Sound.play('pop');
        state.activeHints = { availMoves: [], availCells: [], fatalMoves: [] };
        state.lastCapturedValue = result.capturedCell ? result.capturedCell.value : null;

        renderGameUI();

        if (result.capturedCell) {
            const cellEl = dom.boardGrid.querySelector(`[data-value="${result.capturedCell.value}"]`);
            if (cellEl) {
                cellEl.classList.remove('capture-anim');
                void cellEl.offsetWidth;
                cellEl.classList.add('capture-anim');
            }
        }

        if (result.won || result.draw) {
            handleGameEnded({
                winnerSide: result.winner,
                winningLine: result.winningLine,
                timeout: false
            });
            return;
        }

        if (state.mode !== 'tutorial') {
            resetTurnTimer();
        }

        if ((state.mode === 'single' || state.mode === 'timed') && eng.currentPlayer === 2) {
            scheduleBotMove();
        }
    }

    function scheduleBotMove() {
        if (state.botTimeoutId) clearTimeout(state.botTimeoutId);
        const delay = state.mode === 'timed' ? (900 + Math.random() * 900) : 520;
        state.botTimeoutId = setTimeout(() => {
            if (!state.engine || state.engine.status !== 'playing' || state.engine.currentPlayer !== 2) return;
            const move = state.engine.decideBotMove();
            if (move > 0) {
                executeMove(move);
            }
        }, delay);
    }

    function resetTurnTimer() {
        if (state.turnTimerId) clearInterval(state.turnTimerId);
        state.turnRemainingSec = TURN_SECONDS;
        updateTimerPill();

        state.turnTimerId = setInterval(() => {
            if (!state.engine || state.engine.status !== 'playing' || state.mode === 'tutorial') {
                clearInterval(state.turnTimerId);
                state.turnTimerId = null;
                return;
            }
            if (document.querySelector('.modal-backdrop:not(.hidden)')) {
                return;
            }
            state.turnRemainingSec -= 1;
            updateTimerPill();

            if (state.turnRemainingSec <= 0) {
                clearInterval(state.turnTimerId);
                state.turnTimerId = null;
                state.engine.status = 'ended';
                const timedOutPlayer = state.engine.currentPlayer;
                const winnerSide = timedOutPlayer === 1 ? 2 : 1;
                state.engine.winner = winnerSide;
                handleGameEnded({
                    winnerSide,
                    winningLine: null,
                    timeout: true,
                    timedOutPlayer
                });
            }
        }, 1000);
    }

    function updateTimerPill() {
        const sec = Math.max(0, state.turnRemainingSec);
        const secText = t('hud_timer_seconds', { sec });
        const urgent = sec <= 7;
        const pct = Math.max(0, Math.min(100, Math.round((sec / TURN_SECONDS) * 100)));

        dom.timerValue.textContent = secText;
        dom.timerBadge.classList.toggle('urgent', urgent);
        dom.helperTimerValue.textContent = secText;
        dom.helperTimerPill.classList.toggle('urgent', urgent);

        if (state.mode === 'tutorial' || !state.engine) {
            dom.p1TurnBadge.textContent = t('hud_turn_label').toUpperCase();
            dom.p2TurnBadge.textContent = t('hud_turn_label').toUpperCase();
            dom.p1TurnBadge.classList.remove('urgent');
            dom.p2TurnBadge.classList.remove('urgent');
            dom.p1TimerFill.style.width = '100%';
            dom.p2TimerFill.style.width = '100%';
            dom.p1TimerFill.classList.remove('urgent');
            dom.p2TimerFill.classList.remove('urgent');
            return;
        }

        const isP1 = state.engine.currentPlayer === 1;
        const isPlaying = state.engine.status === 'playing';
        dom.p1TurnBadge.textContent = isP1 ? `⏱ ${secText}` : t('hud_turn_label').toUpperCase();
        dom.p2TurnBadge.textContent = !isP1 ? `⏱ ${secText}` : t('hud_turn_label').toUpperCase();
        dom.p1TurnBadge.classList.toggle('urgent', isP1 && urgent && isPlaying);
        dom.p2TurnBadge.classList.toggle('urgent', !isP1 && urgent && isPlaying);

        dom.p1TimerFill.style.width = isP1 ? `${pct}%` : '0%';
        dom.p2TimerFill.style.width = !isP1 ? `${pct}%` : '0%';
        dom.p1TimerFill.classList.toggle('urgent', isP1 && urgent && isPlaying);
        dom.p2TimerFill.classList.toggle('urgent', !isP1 && urgent && isPlaying);
    }

    // ==================== GAME END POPUP (NO SAVING) ====================
    function handleGameEnded({ winnerSide, winningLine, timeout, timedOutPlayer }) {
        clearTimers();

        if (winningLine && winningLine.length === 3) {
            winningLine.forEach((cell, idx) => {
                setTimeout(() => {
                    const el = dom.boardGrid.querySelector(`[data-value="${cell.value}"]`);
                    if (el) {
                        el.classList.remove('capture-anim');
                        void el.offsetWidth;
                        el.classList.add('capture-anim', 'winner-cell');
                    }
                }, idx * 70);
            });
        }

        if (state.mode === 'tutorial') {
            Sound.play('win');
            setTimeout(() => showEndPopup({
                icon: '🎓',
                title: t('tutorial_ended_you_won'),
                summary: '',
                isTutorial: true
            }), 750);
            return;
        }

        const names = getPlayerNames();
        let titleText = '';
        let icon = '🏆';

        if (winnerSide === 0) {
            Sound.play('lose');
            icon = '🤝';
            titleText = t('game_ended_draw');
        } else if (state.mode === 'duel') {
            Sound.play('win');
            if (timeout) {
                const loserName = timedOutPlayer === 1 ? names.p1 : names.p2;
                const winnerName = winnerSide === 1 ? names.p1 : names.p2;
                titleText = t('game_ended_duel_timeout', { loser: loserName, winner: winnerName });
            } else {
                titleText = winnerSide === 1
                    ? t('game_ended_blue_won', { name: names.p1 })
                    : t('game_ended_red_won', { name: names.p2 });
            }
        } else {
            if (winnerSide === 1) {
                Sound.play('win');
                titleText = timeout
                    ? t('online_game_won_by_time')
                    : t('game_ended_you_won');
            } else {
                Sound.play('lose');
                icon = '💡';
                titleText = timeout
                    ? t('online_game_lost_by_time')
                    : t('game_ended_you_lost');
            }
        }

        const durationSec = Math.max(1, Math.round((Date.now() - state.matchStartMs) / 1000));
        const turns = state.engine.turnNumber;
        const summary = t('game_ended_summary', {
            p1: names.p1,
            p2: names.p2,
            turns,
            duration: durationSec
        });

        setTimeout(() => showEndPopup({
            icon,
            title: titleText,
            summary,
            isTutorial: false
        }), 850);
    }

    function showEndPopup({ icon, title, summary, isTutorial }) {
        dom.popupIcon.textContent = icon;
        dom.popupTitle.textContent = title;
        dom.popupSummary.textContent = summary;
        dom.popupActions.innerHTML = '';

        if (!isTutorial) {
            const btnReplay = document.createElement('button');
            btnReplay.type = 'button';
            btnReplay.className = 'btn-primary';
            btnReplay.textContent = `↻ ${t('popup_restart_button')}`;
            btnReplay.addEventListener('click', () => {
                closeModal('modalGamePopup');
                startMatch({ mode: state.mode, botLevel: state.botLevel });
            });
            dom.popupActions.appendChild(btnReplay);
        }

        const btnMenu = document.createElement('button');
        btnMenu.type = 'button';
        btnMenu.className = isTutorial ? 'btn-primary' : 'btn-secondary';
        btnMenu.textContent = `🏠 ${t(isTutorial ? 'tutorial_return_home' : 'popup_return_menu_button')}`;
        btnMenu.addEventListener('click', () => {
            closeModal('modalGamePopup');
            switchView('menu');
        });
        dom.popupActions.appendChild(btnMenu);

        openModal('modalGamePopup');
    }

    function showConfirmPopup(type) {
        dom.popupIcon.textContent = type === 'restart' ? '↻' : '🏠';
        dom.popupTitle.textContent = type === 'restart'
            ? t('popup_restart_confirmation')
            : t('popup_return_menu_confirmation');
        dom.popupSummary.textContent = '';
        dom.popupActions.innerHTML = '';

        const btnConfirm = document.createElement('button');
        btnConfirm.type = 'button';
        btnConfirm.className = 'btn-primary';
        btnConfirm.textContent = type === 'restart' ? t('popup_restart_button') : t('popup_return_menu_button');
        btnConfirm.addEventListener('click', () => {
            closeModal('modalGamePopup');
            if (type === 'restart') {
                startMatch({ mode: state.mode, botLevel: state.botLevel });
            } else {
                switchView('menu');
            }
        });

        const btnCancel = document.createElement('button');
        btnCancel.type = 'button';
        btnCancel.className = 'btn-secondary';
        btnCancel.textContent = t('popup_return_game_button');
        btnCancel.addEventListener('click', () => closeModal('modalGamePopup'));

        dom.popupActions.appendChild(btnConfirm);
        dom.popupActions.appendChild(btnCancel);
        openModal('modalGamePopup');
    }

    // ==================== HINTS ====================
    function handleHintClick(type) {
        if (!state.engine || state.engine.status !== 'playing' || state.mode !== 'single') return;
        const isBotTurn = state.engine.currentPlayer === 2;
        if (isBotTurn) return;

        const res = state.engine.useHint(type);
        if (!res.ok) return;

        if (type === 'available') {
            state.activeHints.availMoves = res.moves;
            state.activeHints.availCells = res.cellValues;
            renderGameUI();
        } else if (type === 'fatal') {
            state.activeHints.fatalMoves = res.moves;
            renderGameUI();
        } else if (type === 'auto' && res.suggestedMove > 0) {
            executeMove(res.suggestedMove);
        }
    }

    // ==================== INTERACTIVE 18-STEP TUTORIAL ====================
    function initTutorialFlow() {
        state.tutorialStepIdx = 0;
        state.tutorialLock = false;
        dom.panelP1.classList.add('hidden');
        dom.panelP2.classList.add('hidden');
        dom.boardGrid.classList.add('hidden');
        dom.padP1.querySelectorAll('.digit-btn').forEach(b => b.disabled = true);
        dom.padP2.querySelectorAll('.digit-btn').forEach(b => b.disabled = true);
        runTutorialStep();
    }

    function clearTutorialPulses() {
        dom.padP1.querySelectorAll('.digit-btn').forEach(b => b.classList.remove('pulse-highlight'));
        dom.padP2.querySelectorAll('.digit-btn').forEach(b => b.classList.remove('pulse-highlight'));
        dom.boardGrid.querySelectorAll('.grid-cell').forEach(c => c.classList.remove('pulse-highlight', 'hint-available'));
    }

    function highlightTutorialLine(values) {
        state.tutorialLock = true;
        values.forEach((val, idx) => {
            const tid = setTimeout(() => {
                const el = dom.boardGrid.querySelector(`[data-value="${val}"]`);
                if (el) el.classList.add('hint-available');
                if (idx === values.length - 1) {
                    state.tutorialLock = false;
                }
            }, idx * 220);
            state.tutorialTimeouts.push(tid);
        });
    }

    function runTutorialStep() {
        if (state.tutorialLock) return;
        if (state.tutorialStepIdx >= TutorialSteps.length) return;

        const step = TutorialSteps[state.tutorialStepIdx];
        const msg = t(step.key);
        dom.helperBarText.textContent = msg;
        dom.tutorialStepBadge.textContent = t('tutorial_step_badge', { cur: state.tutorialStepIdx + 1, total: TutorialSteps.length });
        dom.tutorialContinueHint.textContent = t('tutorial_sub_helper_text');
        dom.btnTutorialNext.textContent = t('tutorial_sub_helper_text');

        clearTutorialPulses();
        dom.btnTutorialNext.classList.remove('hidden');

        switch (step.action) {
            case 'welcome':
                dom.tutorialFullOverlay.classList.remove('hidden');
                dom.tutorialFullText.textContent = msg;
                break;

            case 'showOpponentButtons':
                dom.tutorialFullOverlay.classList.remove('hidden');
                dom.tutorialFullText.textContent = msg;
                dom.panelP2.classList.remove('hidden');
                dom.padP2.querySelectorAll('.digit-btn').forEach(b => {
                    b.disabled = false;
                    b.classList.add('pulse-highlight');
                });
                break;

            case 'showUserButtons':
                dom.tutorialFullOverlay.classList.remove('hidden');
                dom.tutorialFullText.textContent = msg;
                dom.panelP1.classList.remove('hidden');
                dom.padP1.querySelectorAll('.digit-btn').forEach(b => {
                    b.disabled = false;
                    b.classList.add('pulse-highlight');
                });
                break;

            case 'showGameGrid':
                dom.tutorialFullOverlay.classList.add('hidden');
                dom.boardGrid.classList.remove('hidden');
                dom.padP1.querySelectorAll('.digit-btn').forEach(b => b.disabled = true);
                dom.padP2.querySelectorAll('.digit-btn').forEach(b => b.disabled = true);
                dom.boardGrid.querySelectorAll('.grid-cell').forEach(c => c.classList.add('pulse-highlight'));
                break;

            case 'showHorizontalWin':
                highlightTutorialLine([2, 35, 40]);
                break;

            case 'showVerticalWin':
                highlightTutorialLine([42, 12, 7]);
                break;

            case 'showDiagonalWin':
                highlightTutorialLine([4, 35, 36]);
                break;

            case 'clearAndShowRule4':
            case 'waitClick':
                break;

            case 'botFirstMove7':
                executeTutorialMove(7);
                break;

            case 'userFirstMove5':
                dom.btnTutorialNext.classList.add('hidden');
                enableTutorialUserButton(5, 35);
                break;

            case 'botSecondMove6':
                executeTutorialMove(6);
                break;

            case 'userSecondMove3':
                dom.btnTutorialNext.classList.add('hidden');
                enableTutorialUserButton(3, 18);
                break;

            case 'botThirdMove2':
                executeTutorialMove(2);
                dom.btnTutorialNext.classList.remove('hidden');
                break;

            case 'userFinalMove8':
                dom.btnTutorialNext.classList.add('hidden');
                dom.padP1.querySelectorAll('.digit-btn').forEach(b => {
                    const d = Number(b.dataset.digit);
                    b.disabled = !state.engine.isMoveValid(d);
                });
                const c16 = dom.boardGrid.querySelector('[data-value="16"]');
                if (c16) c16.classList.add('hint-available');
                break;

            case 'retryFinalMove8':
                dom.btnTutorialNext.classList.add('hidden');
                enableTutorialUserButton(8, 16);
                break;
        }
    }

    function enableTutorialUserButton(digit, targetCellVal) {
        dom.padP1.querySelectorAll('.digit-btn').forEach(b => {
            const d = Number(b.dataset.digit);
            b.disabled = d !== digit;
            if (d === digit) b.classList.add('pulse-highlight');
        });
        if (targetCellVal) {
            const cEl = dom.boardGrid.querySelector(`[data-value="${targetCellVal}"]`);
            if (cEl) cEl.classList.add('hint-available');
        }
    }

    function executeTutorialMove(digit) {
        const res = state.engine.makeMove(digit);
        if (!res.ok) return;
        Sound.play('pop');
        state.lastCapturedValue = res.capturedCell ? res.capturedCell.value : null;

        const cellEls = dom.boardGrid.children;
        for (let i = 0; i < 36; i++) {
            const cell = state.engine.gridElements[i];
            const el = cellEls[i];
            el.classList.remove('owned-p1', 'owned-p2', 'hint-available', 'last-captured');
            if (cell.owner === 1) el.classList.add('owned-p1');
            else if (cell.owner === 2) el.classList.add('owned-p2');
        }
        if (res.capturedCell) {
            const cEl = dom.boardGrid.querySelector(`[data-value="${res.capturedCell.value}"]`);
            if (cEl) {
                cEl.classList.add('last-captured', 'capture-anim');
            }
        }

        const prev = state.engine.moveHistory[state.engine.moveHistory.length - 1];
        [dom.padP1, dom.padP2].forEach((pad, idx) => {
            const pNum = idx + 1;
            pad.querySelectorAll('.digit-btn').forEach(btn => {
                btn.classList.remove('selected-p1', 'selected-p2');
                if (prev && prev.player === pNum && Number(btn.dataset.digit) === prev.number) {
                    btn.classList.add(pNum === 1 ? 'selected-p1' : 'selected-p2');
                }
            });
        });

        dom.lastPickValue.textContent = String(digit);
        const names = getPlayerNames();
        const activeName = state.engine.currentPlayer === 1 ? names.p1 : names.p2;
        dom.turnBadgeText.textContent = `${t('hud_turn_label')}: ${activeName}`;
        dom.turnBadge.classList.toggle('p2-active', state.engine.currentPlayer === 2);

        if (res.won) {
            handleGameEnded({ winnerSide: res.winner, winningLine: res.winningLine, timeout: false });
        }
    }

    function handleTutorialDigitClick(playerNum, digit) {
        if (playerNum !== 1) return;
        const step = TutorialSteps[state.tutorialStepIdx];
        if (!step) return;

        if (step.action === 'userFinalMove8' && digit !== 8) {
            state.tutorialStepIdx += 1;
            runTutorialStep();
            return;
        }

        if (step.requireDigit && digit === step.requireDigit) {
            dom.padP1.querySelectorAll('.digit-btn').forEach(b => b.disabled = true);
            clearTutorialPulses();
            executeTutorialMove(digit);
            if (state.engine.status === 'playing') {
                state.tutorialStepIdx += 1;
                runTutorialStep();
            }
        }
    }

    function advanceTutorialStep() {
        if (state.mode !== 'tutorial' || state.tutorialLock) return;
        const step = TutorialSteps[state.tutorialStepIdx];
        if (step && step.requireDigit) return;
        if (state.tutorialStepIdx + 1 < TutorialSteps.length) {
            state.tutorialStepIdx += 1;
            runTutorialStep();
        }
    }

    // ==================== FULLSCREEN & EVENTS ====================
    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }

    function handleBrandReturn() {
        if (state.view === 'game') {
            if (state.mode === 'tutorial') switchView('menu');
            else showConfirmPopup('menu');
        }
    }

    function bindEvents() {
        document.querySelectorAll('[data-close]').forEach(btn => {
            btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
        });

        dom.brandHomeBtn.addEventListener('click', handleBrandReturn);
        dom.brandHomeBtn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleBrandReturn();
            }
        });

        dom.btnBackToMenu.addEventListener('click', () => {
            if (state.mode === 'tutorial') switchView('menu');
            else showConfirmPopup('menu');
        });
        dom.btnRestartGame.addEventListener('click', () => showConfirmPopup('restart'));
        dom.btnRotateMode.addEventListener('click', () => {
            state.rotateTabletop = !state.rotateTabletop;
            dom.btnRotateMode.classList.toggle('active', state.rotateTabletop);
            renderGameUI();
        });
        dom.btnSoundToggle.addEventListener('click', () => {
            Sound.toggleMute();
            applyTranslations();
        });
        dom.btnLangToggle.addEventListener('click', () => {
            setLanguage(getLanguage() === 'tr' ? 'en' : 'tr');
            applyTranslations();
        });
        dom.btnFullscreen.addEventListener('click', toggleFullscreen);

        // Main menu buttons (direct play or difficulty choice only — no forms)
        dom.btnMenuDuel.addEventListener('click', () => startMatch({ mode: 'duel' }));
        dom.btnMenuSingle.addEventListener('click', () => openDifficultyModal('single'));
        dom.btnMenuTimed.addEventListener('click', () => openDifficultyModal('timed'));
        dom.btnMenuTutorial.addEventListener('click', () => startMatch({ mode: 'tutorial', botLevel: 1 }));

        dom.diffSelectGrid.querySelectorAll('.diff-choice-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const level = Number(btn.dataset.level) || 2;
                closeModal('modalDifficulty');
                startMatch({ mode: state.pendingBotMode, botLevel: level });
            });
        });

        dom.btnHintAvailable.addEventListener('click', () => handleHintClick('available'));
        dom.btnHintFatal.addEventListener('click', () => handleHintClick('fatal'));
        dom.btnHintAuto.addEventListener('click', () => handleHintClick('auto'));

        dom.tutorialFullOverlay.addEventListener('click', advanceTutorialStep);
        dom.btnOverlayReturnHome.addEventListener('click', (e) => {
            e.stopPropagation();
            switchView('menu');
        });
        dom.btnTutorialReturnHome.addEventListener('click', () => {
            switchView('menu');
        });
        dom.helperBar.addEventListener('click', () => {
            if (state.mode === 'tutorial') advanceTutorialStep();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !dom.modalDifficulty.classList.contains('hidden')) {
                closeModal('modalDifficulty');
                return;
            }
            if (state.view !== 'game' || !state.engine || state.engine.status !== 'playing') return;
            if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
            if (e.key >= '1' && e.key <= '9') {
                onDigitClicked(state.engine.currentPlayer, Number(e.key));
            }
        });
    }

    function init() {
        cacheDom();
        bindEvents();
        applyTranslations();
        switchView('menu');
        window.addEventListener('resize', scheduleBoardResize);
        if (typeof ResizeObserver === 'function' && dom.boardWrapper?.parentElement) {
            const ro = new ResizeObserver(scheduleBoardResize);
            ro.observe(dom.boardWrapper.parentElement);
            ro.observe(document.body);
        }
    }

    document.addEventListener('DOMContentLoaded', init);
}());
