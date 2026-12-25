/**
 * PomoTimer :: Arch Linux (r/unixporn) + 8-Bit Arcade Engine
 */

const STORAGE_KEYS = {
  STATE: 'pomotimer_arch_state_v1',
  TASKS: 'pomotimer_arch_tasks_v1',
};

const SUPPORTED_LANGS = ['en', 'pt'];
const POMO_XP_REWARD = 25;
const QUEST_XP_REWARD = 10;

function detectClientLanguage(navObj = typeof navigator !== 'undefined' ? navigator : undefined) {
  const candidates =
    navObj && Array.isArray(navObj.languages) && navObj.languages.length > 0
      ? navObj.languages
      : [navObj?.language || 'en'];
  const primary = String(candidates[0] || 'en').toLowerCase();
  return primary.startsWith('pt') ? 'pt' : 'en';
}

function normalizeLang(lang) {
  return lang === 'pt' ? 'pt' : 'en';
}

const I18N = {
  en: {
    wsNavAria: 'WM Workspaces',
    wsAllTitle: 'Show all windows',
    wsTimerTitle: 'Focus Timer',
    wsTasksTitle: 'Focus Tasks',
    wsFetchTitle: 'Focus Fastfetch',
    wsManTitle: 'Focus Manual',
    sfxBtnTitle: 'Toggle 8-bit audio',
    crtBtnTitle: 'Toggle CRT effect',
    themeBtnTitle: 'Switch Mocha / Latte theme',
    langBtnTitle: 'Switch language (EN / PT)',
    settingsBtnTitle: 'Edit dotfiles.conf',
    clockAria: 'System clock',
    modeTabsAria: 'Pomodoro modes',
    tabFocusLabel: 'POMODORO',
    tabShortLabel: 'SHORT BREAK',
    tabLongLabel: 'LONG BREAK',
    sessionMinLabel: 'SESSION (MIN)',
    breakMinLabel: 'BREAK (MIN)',
    decSessionAria: 'Decrease session time',
    incSessionAria: 'Increase session time',
    decBreakAria: 'Decrease break time',
    incBreakAria: 'Increase break time',
    hpProgressLabel: 'HP / PROGRESS',
    btnStart: '[▶ START]',
    btnPause: '[⏸ PAUSE]',
    btnReset: '[↻ RESET]',
    btnNext: '[⏭ NEXT]',
    stateRunning: '[RUNNING]',
    stateIdle: '[IDLE]',
    substatusExecuting: '> EXECUTING {mode}...',
    substatusReady: '> {mode} :: READY',
    tickerActive: 'ACTIVE',
    tickerStandby: 'STANDBY',
    hudLevel: 'LVL {level} ARCH RICER',
    hudCompletedLabel: 'COMPLETED:',
    hudCycleLabel: 'CYCLE:',
    tasksPendingBadge: '[{count} PENDING]',
    activeQuestTag: '[ACTIVE QUEST]',
    activeQuestNone: 'No quest selected — click [🎯]',
    taskPlaceholder: 'e.g., configure hyprland.conf...',
    taskTagAria: 'Task tag',
    taskEstAria: 'Estimated pomodoros',
    tagCustomOption: '[+ CUSTOM...]',
    customTagPlaceholder: 'TAG...',
    customTagAria: 'Custom tag name',
    estCustomOption: 'Custom 🍅...',
    customEstAria: 'Custom pomodoro count',
    filterGroupAria: 'Filter tasks',
    filterAll: 'ALL',
    filterPending: 'PENDING',
    filterCleared: 'CLEARED',
    clearCompletedTitle: 'Remove completed tasks',
    emptyQuests: '> no quests in this filter.',
    moveTopTitle: 'Move to top',
    moveUpTitle: 'Move up',
    moveDownTitle: 'Move down',
    dragHandleAria: 'Reorder quest {title}',
    movedToPosition: 'Moved {title} to position {pos} of {total}.',
    dragCancelled: 'Reordering cancelled.',
    focusQuestTitle: 'Set as Active Quest',
    deleteQuestTitle: 'Delete quest',
    fetchFocusLabel: 'Focus Time:',
    fetchClearedLabel: 'Cleared Quests:',
    fetchStreakLabel: 'Streak:',
    streakUnit: 'cycles',
    manTabsAria: 'Manual sections',
    manTabKeys: 'KEYBINDINGS',
    manTabFeatures: 'FEATURES',
    manTabPricing: 'PRICING',
    manTabAbout: 'ABOUT',
    manKeysNameHeading: 'NAME',
    manKeysNameBody: 'pomotimer — r/unixporn + 8-bit RPG HUD Pomodoro timer',
    manKeysBindingsHeading: 'KEYBINDINGS',
    manKeySpaceDesc: 'Start / Pause current timer',
    manKeyRDesc: 'Reset current timer phase',
    manKeyNDesc: 'Skip to next phase (Focus / Break)',
    manKeySlashPrefix: 'Focus',
    manKeySlashSuffix: 'input',
    manKeyDigitsDesc: 'Switch mode (Pomodoro / Short / Long)',
    manFeatEngineHeading: 'POMODORO ENGINE',
    manFeatEnginePrefix:
      'Alternate deep focus blocks (25m default) with short breaks (5m) and long breaks (15m). Adjust durations inline or in',
    manFeatEngineSuffix: 'with 8-bit chiptune alerts.',
    manFeatQuestHeading: 'QUEST LOG (TO-DO LIST)',
    manFeatQuestBody:
      'Manage tasks with tags, pomodoro estimates, and Active Quest targeting. Data is saved automatically in your browser (localStorage) or synced to your account.',
    manPricingHeading: 'LICENSE & PRICING',
    manPricingStrong: 'FREE FOREVER (GPL / FOSS Spirit):',
    manPricingBody:
      '100% free, no hidden fees, no subscriptions, and zero distractions. Pure Arch Linux productivity.',
    manAboutHeading: 'POMODORO TECHNIQUE',
    manAboutBody:
      'Created by Francesco Cirillo in the late 1980s, it breaks work into 25-minute intervals separated by short breaks to maintain focus, avoid burnout, and beat procrastination. Take a long break every 4 cycles.',
    closeSettingsAria: 'Close settings',
    confComment: '# Edit PomoTimer environment variables',
    cfgLangLabel: 'LOCALE_LANG =',
    btnCancel: '[ESC: CANCEL]',
    btnSave: '[💾 :wq SAVE]',
    authBtnTitle: 'Sign in or sync progress',
    authBtnGuest: '[👤 LOGIN]',
    closeAuthAria: 'Close account dialog',
    authTabsAria: 'Authentication options',
    authTabLogin: '▶ SIGN IN',
    authTabRegister: '+ CREATE ACCOUNT',
    authModeLoginTitle: '▶ MODE: SIGN IN',
    authModeLoginDesc: 'Access your existing account to load your level, XP, and quests.',
    authModeRegisterTitle: '+ MODE: CREATE ACCOUNT',
    authModeRegisterDesc: 'Create a cloud profile and save your current progress across devices.',
    authSwitchToRegister: 'No account yet? [Create one →]',
    authSwitchToLogin: 'Already have an account? [← Sign in]',
    authNameLabel: 'DISPLAY NAME',
    authEmailLabel: 'EMAIL',
    authPasswordLabel: 'PASSWORD',
    authShowPw: '[SHOW]',
    authHidePw: '[HIDE]',
    authPwHint: 'Minimum 8 characters. Paste and password managers are supported.',
    authSignInBtn: '[▶ SIGN IN]',
    authSigningInBtn: '[⏳ SIGNING IN...]',
    authRegisterBtn: '[+ CREATE ACCOUNT]',
    authRegisteringBtn: '[⏳ CREATING...]',
    authSignedInAs: 'SIGNED IN AS:',
    authSyncLabel: 'CLOUD SYNC:',
    authSynced: 'SYNCED',
    authSyncing: 'SYNCING...',
    authSyncError: 'OFFLINE / ERROR',
    authImportBtn: '[⬆ IMPORT LOCAL]',
    authImportingBtn: '[⏳ IMPORTING...]',
    authLogoutBtn: '[⏻ LOGOUT]',
    authLoggingOutBtn: '[⏳ SIGNING OUT...]',
    authPendingLogin: '⏳ Authenticating credentials with server...',
    authPendingRegister: '⏳ Creating your account and syncing progress...',
    authPendingImport: '⏳ Merging local guest progress into your account...',
    authPendingLogout: '⏳ Revoking server session...',
    authLoginSuccess: '✔ Signed in as {name}! Cloud sync active.',
    authRegisterSuccess: '✔ Account created! Welcome, {name}!',
    authLogoutWarn: 'Signed out locally, but the server session could not be revoked.',
    authImportDone: 'Local guest progress and tasks merged to your account.',
    authNetworkError: 'Could not reach the authentication server.',
  },
  pt: {
    wsNavAria: 'Workspaces do WM',
    wsAllTitle: 'Mostrar todas as janelas',
    wsTimerTitle: 'Focar Timer',
    wsTasksTitle: 'Focar Tasks',
    wsFetchTitle: 'Focar Fastfetch',
    wsManTitle: 'Focar Manual',
    sfxBtnTitle: 'Alternar áudio 8-bit',
    crtBtnTitle: 'Alternar efeito CRT',
    themeBtnTitle: 'Alternar tema Mocha / Latte',
    langBtnTitle: 'Alternar idioma (EN / PT)',
    settingsBtnTitle: 'Editar dotfiles.conf',
    clockAria: 'Relógio do sistema',
    modeTabsAria: 'Modos do Pomodoro',
    tabFocusLabel: 'POMODORO',
    tabShortLabel: 'PAUSA CURTA',
    tabLongLabel: 'PAUSA LONGA',
    sessionMinLabel: 'SESSÃO (MIN)',
    breakMinLabel: 'PAUSA (MIN)',
    decSessionAria: 'Diminuir tempo de sessão',
    incSessionAria: 'Aumentar tempo de sessão',
    decBreakAria: 'Diminuir tempo de pausa',
    incBreakAria: 'Aumentar tempo de pausa',
    hpProgressLabel: 'HP / PROGRESSO',
    btnStart: '[▶ INICIAR]',
    btnPause: '[⏸ PAUSAR]',
    btnReset: '[↻ RESETAR]',
    btnNext: '[⏭ PRÓXIMO]',
    stateRunning: '[RODANDO]',
    stateIdle: '[PARADO]',
    substatusExecuting: '> EXECUTANDO {mode}...',
    substatusReady: '> {mode} :: PRONTO',
    tickerActive: 'ATIVO',
    tickerStandby: 'AGUARDANDO',
    hudLevel: 'NVL {level} ARCH RICER',
    hudCompletedLabel: 'CONCLUÍDOS:',
    hudCycleLabel: 'CICLO:',
    tasksPendingBadge: '[{count} PENDENTES]',
    activeQuestTag: '[QUEST ATIVA]',
    activeQuestNone: 'Nenhuma quest selecionada — clique em [🎯]',
    taskPlaceholder: 'ex: configurar hyprland.conf...',
    taskTagAria: 'Tag da tarefa',
    taskEstAria: 'Pomodoros estimados',
    tagCustomOption: '[+ PERSONALIZADA...]',
    customTagPlaceholder: 'TAG...',
    customTagAria: 'Nome da tag personalizada',
    estCustomOption: 'Personalizado 🍅...',
    customEstAria: 'Quantidade personalizada de pomodoros',
    filterGroupAria: 'Filtrar tarefas',
    filterAll: 'TODAS',
    filterPending: 'PENDENTES',
    filterCleared: 'CONCLUÍDAS',
    clearCompletedTitle: 'Remover tarefas concluídas',
    emptyQuests: '> nenhuma quest neste filtro.',
    moveTopTitle: 'Mover para o topo',
    moveUpTitle: 'Mover para cima',
    moveDownTitle: 'Mover para baixo',
    dragHandleAria: 'Reordenar quest {title}',
    movedToPosition: '{title} movida para a posição {pos} de {total}.',
    dragCancelled: 'Reordenação cancelada.',
    focusQuestTitle: 'Definir como Quest Ativa',
    deleteQuestTitle: 'Excluir quest',
    fetchFocusLabel: 'Tempo de Foco:',
    fetchClearedLabel: 'Quests Concluídas:',
    fetchStreakLabel: 'Sequência:',
    streakUnit: 'ciclos',
    manTabsAria: 'Seções do Manual',
    manTabKeys: 'ATALHOS',
    manTabFeatures: 'RECURSOS',
    manTabPricing: 'PREÇO',
    manTabAbout: 'SOBRE',
    manKeysNameHeading: 'NOME',
    manKeysNameBody: 'pomotimer — cronômetro Pomodoro r/unixporn + 8-bit RPG HUD',
    manKeysBindingsHeading: 'ATALHOS',
    manKeySpaceDesc: 'Iniciar / Pausar timer atual',
    manKeyRDesc: 'Resetar fase do cronômetro',
    manKeyNDesc: 'Avançar para próxima fase (Foco / Pausa)',
    manKeySlashPrefix: 'Focar campo',
    manKeySlashSuffix: '',
    manKeyDigitsDesc: 'Alternar modo (Pomodoro / Curta / Longa)',
    manFeatEngineHeading: 'MOTOR POMODORO',
    manFeatEnginePrefix:
      'Alterne blocos de foco intenso (padrão 25m) com pausas curtas (5m) e longas (15m). Ajuste durações inline ou em',
    manFeatEngineSuffix: 'com alertas 8-bit chiptune.',
    manFeatQuestHeading: 'QUEST LOG (LISTA DE TAREFAS)',
    manFeatQuestBody:
      'Gerencie tarefas com tags, estimativa de pomodoros e seleção de Quest Ativa. Seus dados são salvos automaticamente no navegador (localStorage) ou sincronizados na sua conta.',
    manPricingHeading: 'LICENÇA & PREÇO',
    manPricingStrong: 'GRÁTIS PARA SEMPRE (Espírito GPL / FOSS):',
    manPricingBody:
      '100% gratuito, sem taxas ocultas, sem assinaturas e sem distrações. Produtividade pura no estilo Arch Linux.',
    manAboutHeading: 'TÉCNICA POMODORO',
    manAboutBody:
      'Criada por Francesco Cirillo no final dos anos 80, divide o trabalho em intervalos de 25 minutos separados por pausas curtas para manter o foco, evitar burnout e vencer a procrastinação. A cada 4 ciclos, faça uma pausa longa.',
    closeSettingsAria: 'Fechar configurações',
    confComment: '# Edite as variáveis de ambiente do PomoTimer',
    cfgLangLabel: 'LOCALE_LANG =',
    btnCancel: '[ESC: CANCELAR]',
    btnSave: '[💾 :wq SALVAR]',
    authBtnTitle: 'Entrar ou sincronizar progresso',
    authBtnGuest: '[👤 ENTRAR]',
    closeAuthAria: 'Fechar janela da conta',
    authTabsAria: 'Opções de autenticação',
    authTabLogin: '▶ ENTRAR',
    authTabRegister: '+ CRIAR CONTA',
    authModeLoginTitle: '▶ MODO: ENTRAR NA CONTA',
    authModeLoginDesc: 'Acesse sua conta existente para carregar seu nível, XP e quests.',
    authModeRegisterTitle: '+ MODO: CRIAR NOVA CONTA',
    authModeRegisterDesc: 'Crie um perfil na nuvem e salve seu progresso atual em qualquer dispositivo.',
    authSwitchToRegister: 'Ainda não tem conta? [Criar agora →]',
    authSwitchToLogin: 'Já possui uma conta? [← Entrar]',
    authNameLabel: 'NOME DE EXIBIÇÃO',
    authEmailLabel: 'EMAIL',
    authPasswordLabel: 'SENHA',
    authShowPw: '[VER]',
    authHidePw: '[OCULTAR]',
    authPwHint: 'Mínimo de 8 caracteres. Colar senha e gerenciadores são suportados.',
    authSignInBtn: '[▶ ENTRAR]',
    authSigningInBtn: '[⏳ ENTRANDO...]',
    authRegisterBtn: '[+ CRIAR CONTA]',
    authRegisteringBtn: '[⏳ CRIANDO...]',
    authSignedInAs: 'CONECTADO COMO:',
    authSyncLabel: 'SYNC NUVEM:',
    authSynced: 'SINCRONIZADO',
    authSyncing: 'SINCRONIZANDO...',
    authSyncError: 'OFFLINE / ERRO',
    authImportBtn: '[⬆ IMPORTAR LOCAL]',
    authImportingBtn: '[⏳ IMPORTANDO...]',
    authLogoutBtn: '[⏻ SAIR]',
    authLoggingOutBtn: '[⏳ SAINDO...]',
    authPendingLogin: '⏳ Autenticando credenciais no servidor...',
    authPendingRegister: '⏳ Criando sua conta e sincronizando progresso...',
    authPendingImport: '⏳ Mesclando progresso local na sua conta...',
    authPendingLogout: '⏳ Encerrando sessão no servidor...',
    authLoginSuccess: '✔ Conectado como {name}! Sync na nuvem ativo.',
    authRegisterSuccess: '✔ Conta criada! Bem-vindo(a), {name}!',
    authLogoutWarn: 'Sessão encerrada localmente, mas não foi possível revogar no servidor.',
    authImportDone: 'Progresso e tarefas locais importados para sua conta.',
    authNetworkError: 'Não foi possível conectar ao servidor de autenticação.',
  },
};

const DEFAULT_TASKS_I18N = {
  en: {
    q1: 'pacman -Syu && configure dotfiles',
    q2: 'Complete 1 Deep Work cycle',
    q3: 'Review study notes',
  },
  pt: {
    q1: 'pacman -Syu && configurar dotfiles',
    q2: 'Completar 1 ciclo de Deep Work',
    q3: 'Revisar anotações de estudo',
  },
};

function buildDefaultTasks(lang) {
  const dict = DEFAULT_TASKS_I18N[normalizeLang(lang)];
  return [
    { id: 'q1', text: dict.q1, tag: 'RICE', est: 2, donePomos: 0, completed: false, xpAwarded: false },
    { id: 'q2', text: dict.q2, tag: 'CODE', est: 1, donePomos: 0, completed: false, xpAwarded: false },
    { id: 'q3', text: dict.q3, tag: 'STUDY', est: 2, donePomos: 1, completed: true, xpAwarded: false },
  ];
}

const DEFAULT_CONFIG = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  autoBreak: false,
  autoFocus: false,
  sfxEnabled: true,
  sfxVolume: 50,
  crtEnabled: true,
  theme: 'mocha',
  lang: 'en',
};

const state = {
  config: { ...DEFAULT_CONFIG },
  mode: 'focus', // 'focus' | 'shortBreak' | 'longBreak'
  isRunning: false,
  timeLeft: DEFAULT_CONFIG.focusMin * 60,
  totalTime: DEFAULT_CONFIG.focusMin * 60,
  intervalId: null,
  completedPomos: 0,
  focusMinutesTotal: 0,
  streak: 0,
  xp: 0,
  level: 1,
  cycle: 1,
  activeQuestId: null,
  taskFilter: 'all',
  tasks: [],
  user: null,
  isHydratedFromCloud: false,
};

function t(key, vars = {}) {
  const lang = normalizeLang(state.config.lang);
  let str = I18N[lang]?.[key] ?? I18N.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

// DOM References
const el =
  typeof document !== 'undefined'
    ? {
        waybarClock: document.getElementById('waybarClock'),
        waybarTicker: document.getElementById('waybarTicker'),
        wmGrid: document.getElementById('wmGrid'),
        wsBtns: document.querySelectorAll('.ws-btn'),
        windows: document.querySelectorAll('.wm-window'),
        toggleSfxBtn: document.getElementById('toggleSfxBtn'),
        toggleCrtBtn: document.getElementById('toggleCrtBtn'),
        toggleThemeBtn: document.getElementById('toggleThemeBtn'),
        toggleLangBtn: document.getElementById('toggleLangBtn'),
        authBtn: document.getElementById('authBtn'),
        authDialog: document.getElementById('auth-dialog'),
        authFeedback: document.getElementById('authFeedback'),
        authGuestPanel: document.getElementById('authGuestPanel'),
        authAccountPanel: document.getElementById('authAccountPanel'),
        authTabs: document.querySelectorAll('.auth-tab'),
        authModeTitle: document.getElementById('authModeTitle'),
        authModeDesc: document.getElementById('authModeDesc'),
        loginForm: document.getElementById('loginForm'),
        loginEmail: document.getElementById('loginEmail'),
        loginPassword: document.getElementById('loginPassword'),
        loginSubmitBtn: document.getElementById('loginSubmitBtn'),
        registerForm: document.getElementById('registerForm'),
        regName: document.getElementById('regName'),
        regEmail: document.getElementById('regEmail'),
        regPassword: document.getElementById('regPassword'),
        registerSubmitBtn: document.getElementById('registerSubmitBtn'),
        accountName: document.getElementById('accountName'),
        accountEmail: document.getElementById('accountEmail'),
        accountSyncStatus: document.getElementById('accountSyncStatus'),
        importLocalBtn: document.getElementById('importLocalBtn'),
        logoutBtn: document.getElementById('logoutBtn'),
        openSettingsBtn: document.getElementById('openSettingsBtn'),
        dialog: document.getElementById('dotfiles-dialog'),
        dotfilesForm: document.getElementById('dotfilesForm'),
        cfgFocusMin: document.getElementById('cfgFocusMin'),
        cfgShortMin: document.getElementById('cfgShortMin'),
        cfgLongMin: document.getElementById('cfgLongMin'),
        cfgVolume: document.getElementById('cfgVolume'),
        cfgLang: document.getElementById('cfgLang'),
        cfgAutoBreak: document.getElementById('cfgAutoBreak'),
        cfgAutoFocus: document.getElementById('cfgAutoFocus'),
        cfgCrt: document.getElementById('cfgCrt'),

        // Timer
        timerStateBadge: document.getElementById('timerStateBadge'),
        arcadeStage: document.getElementById('arcadeStage'),
        timerDisplay: document.getElementById('timerDisplay'),
        timerSubstatus: document.getElementById('timerSubstatus'),
        hpSegments: document.getElementById('hpSegments'),
        hpPercentText: document.getElementById('hpPercentText'),
        nativeProgress: document.getElementById('nativeProgress'),
        startPauseBtn: document.getElementById('startPauseBtn'),
        resetBtn: document.getElementById('resetBtn'),
        nextBtn: document.getElementById('nextBtn'),
        modeTabs: document.querySelectorAll('.mode-tab'),
        tabFocusMin: document.getElementById('tabFocusMin'),
        tabShortMin: document.getElementById('tabShortMin'),
        tabLongMin: document.getElementById('tabLongMin'),
        quickSessionVal: document.getElementById('quickSessionVal'),
        quickBreakVal: document.getElementById('quickBreakVal'),
        incSessionBtn: document.getElementById('incSessionBtn'),
        decSessionBtn: document.getElementById('decSessionBtn'),
        incBreakBtn: document.getElementById('incBreakBtn'),
        decBreakBtn: document.getElementById('decBreakBtn'),

        // RPG HUD
        rpgLevel: document.getElementById('rpgLevel'),
        hudCompleted: document.getElementById('hudCompleted'),
        hudCycle: document.getElementById('hudCycle'),
        xpFill: document.getElementById('xpFill'),
        xpText: document.getElementById('xpText'),

        // Tasks
        activeQuestText: document.getElementById('activeQuestText'),
        tasksCountBadge: document.getElementById('tasksCountBadge'),
        taskForm: document.getElementById('taskForm'),
        newTaskInput: document.getElementById('newTaskInput'),
        taskTagSelect: document.getElementById('taskTagSelect'),
        customTagInput: document.getElementById('customTagInput'),
        taskEstSelect: document.getElementById('taskEstSelect'),
        customEstInput: document.getElementById('customEstInput'),
        filterBtns: document.querySelectorAll('.filter-btn[data-filter]'),
        clearCompletedBtn: document.getElementById('clearCompletedBtn'),
        questList: document.getElementById('questList'),
        questLiveRegion: document.getElementById('questLiveRegion'),

        // Fastfetch
        fetchFocusTime: document.getElementById('fetchFocusTime'),
        fetchClearedQuests: document.getElementById('fetchClearedQuests'),
        fetchPomodoros: document.getElementById('fetchPomodoros'),
        fetchStreak: document.getElementById('fetchStreak'),

        // Manual
        manTabs: document.querySelectorAll('.man-tab'),
        manPanels: document.querySelectorAll('.man-panel'),
      }
    : {};

/* =========================================================
 * 8-Bit Chiptune Web Audio Synthesizer
 * ======================================================= */
let audioCtx = null;

function playTone(notes) {
  if (!state.config.sfxEnabled) return;
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const vol = Math.max(0.01, (state.config.sfxVolume / 100) * 0.15);
    let offset = audioCtx.currentTime;

    notes.forEach(([freq, duration, type = 'square']) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, offset);
      gain.gain.setValueAtTime(vol, offset);
      gain.gain.exponentialRampToValueAtTime(0.001, offset + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(offset);
      osc.stop(offset + duration);
      offset += duration * 0.9;
    });
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

const sfx = {
  click: () => playTone([[660, 0.04]]),
  start: () => playTone([[440, 0.06], [554, 0.06], [659, 0.09]]),
  pause: () => playTone([[523, 0.06], [392, 0.09]]),
  complete: () => playTone([[523, 0.08], [659, 0.08], [784, 0.08], [1046, 0.22]]),
  questDone: () => playTone([[587, 0.06], [880, 0.14]]),
};

/* =========================================================
 * Persistence (guest-only localStorage + legacy cookie cleanup)
 * ======================================================= */
function clampInt(val, min, max, fallback) {
  const num = Number.parseInt(val, 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function clampNonNegInt(val, fallback = 0) {
  const num = Number.parseInt(val, 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, num);
}

function expireLegacyTasksCookie() {
  try {
    const secure =
      typeof window !== 'undefined' && window.location?.protocol === 'https:' ? ';Secure' : '';
    document.cookie = `tasks=;Max-Age=0;path=/;SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

function saveAll({ skipCloudSync = false } = {}) {
  if (!state.user) {
    try {
      const persistedState = {
        config: state.config,
        completedPomos: state.completedPomos,
        focusMinutesTotal: state.focusMinutesTotal,
        streak: state.streak,
        xp: state.xp,
        level: state.level,
        cycle: state.cycle,
        activeQuestId: state.activeQuestId,
      };
      localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(persistedState));
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(state.tasks));
    } catch {
      // Ignore storage quota errors
    }
  } else if (!skipCloudSync) {
    scheduleCloudSync();
  }
}

function loadAll() {
  const detectedLang = detectClientLanguage();
  let hasStoredLang = false;

  try {
    const savedState = localStorage.getItem(STORAGE_KEYS.STATE);
    if (savedState) {
      const parsed = JSON.parse(savedState);
      if (parsed.config && typeof parsed.config.lang === 'string') {
        hasStoredLang = true;
      }
      state.config = {
        ...DEFAULT_CONFIG,
        ...(parsed.config || {}),
        lang: hasStoredLang ? normalizeLang(parsed.config.lang) : detectedLang,
      };
      state.completedPomos = clampNonNegInt(parsed.completedPomos, 0);
      state.focusMinutesTotal = clampNonNegInt(parsed.focusMinutesTotal, 0);
      state.streak = clampNonNegInt(parsed.streak, 0);
      state.xp = clampInt(parsed.xp, 0, 99, 0);
      state.level = Math.max(1, clampNonNegInt(parsed.level, 1));
      state.cycle = clampInt(parsed.cycle, 1, 4, 1);
      state.activeQuestId = parsed.activeQuestId || null;
    } else {
      state.config.lang = detectedLang;
    }

    const savedTasks = localStorage.getItem(STORAGE_KEYS.TASKS);
    if (savedTasks) {
      const loadedTasks = JSON.parse(savedTasks).map((task) => ({
        ...task,
        xpAwarded:
          typeof task.xpAwarded === 'boolean'
            ? task.xpAwarded
            : Boolean(task.completed && (state.level > 1 || state.xp > 0)),
      }));
      const pending = loadedTasks.filter((task) => !task.completed);
      const completed = loadedTasks.filter((task) => task.completed);
      state.tasks = [...pending, ...completed];
    } else {
      state.tasks = buildDefaultTasks(state.config.lang);
    }
  } catch {
    state.config.lang = detectedLang;
    state.tasks = buildDefaultTasks(state.config.lang);
  }
}

/* =========================================================
 * Internationalization (i18n)
 * ======================================================= */
function syncDefaultStarterTasksLanguage(newLang) {
  const targetLang = normalizeLang(newLang);
  const otherLang = targetLang === 'pt' ? 'en' : 'pt';
  state.tasks.forEach((task) => {
    if (
      DEFAULT_TASKS_I18N[otherLang][task.id] &&
      task.text === DEFAULT_TASKS_I18N[otherLang][task.id]
    ) {
      task.text = DEFAULT_TASKS_I18N[targetLang][task.id];
    }
  });
}

function applyLanguage() {
  const lang = normalizeLang(state.config.lang);
  state.config.lang = lang;
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';

  if (el.toggleLangBtn) {
    el.toggleLangBtn.textContent = `[🌐 LANG: ${lang.toUpperCase()}]`;
  }

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });

  document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    const revealed = btn.getAttribute('aria-pressed') === 'true';
    btn.textContent = revealed ? t('authHidePw') : t('authShowPw');
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.setAttribute('placeholder', t(node.dataset.i18nPlaceholder));
  });

  document.querySelectorAll('[data-i18n-aria]').forEach((node) => {
    node.setAttribute('aria-label', t(node.dataset.i18nAria));
  });

  document.querySelectorAll('[data-i18n-title]').forEach((node) => {
    node.setAttribute('title', t(node.dataset.i18nTitle));
  });

  syncDefaultStarterTasksLanguage(lang);
  renderTimer();
  renderTasks();
  renderStats();
}

/* =========================================================
 * Timer Engine
 * ======================================================= */
function getModeDurationMinutes(mode) {
  if (mode === 'shortBreak') return state.config.shortBreakMin;
  if (mode === 'longBreak') return state.config.longBreakMin;
  return state.config.focusMin;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function setMode(mode, autoStart = false) {
  stopTimerInterval();
  state.mode = mode;
  state.isRunning = false;
  const mins = getModeDurationMinutes(mode);
  state.totalTime = mins * 60;
  state.timeLeft = mins * 60;

  el.modeTabs.forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  el.arcadeStage.dataset.mode = mode;
  renderTimer();

  if (autoStart) {
    startTimer();
  }
}

function startTimer() {
  if (state.isRunning) return;
  state.isRunning = true;
  sfx.start();

  state.intervalId = setInterval(() => {
    if (state.timeLeft > 0) {
      state.timeLeft -= 1;
      renderTimer();
    } else {
      handlePhaseComplete();
    }
  }, 1000);

  renderTimer();
}

function pauseTimer() {
  if (!state.isRunning) return;
  stopTimerInterval();
  state.isRunning = false;
  sfx.pause();
  renderTimer();
}

function stopTimerInterval() {
  if (state.intervalId !== null) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
}

function resetTimer() {
  sfx.click();
  stopTimerInterval();
  state.isRunning = false;
  state.totalTime = getModeDurationMinutes(state.mode) * 60;
  state.timeLeft = state.totalTime;
  renderTimer();
}

function handlePhaseComplete() {
  stopTimerInterval();
  state.isRunning = false;
  sfx.complete();

  if (state.mode === 'focus') {
    state.completedPomos += 1;
    state.focusMinutesTotal += state.config.focusMin;
    state.streak += 1;
    adjustXp(POMO_XP_REWARD);

    if (state.activeQuestId) {
      const quest = state.tasks.find((tItem) => tItem.id === state.activeQuestId);
      if (quest) {
        quest.donePomos += 1;
      }
    }

    const nextMode = state.cycle >= 4 ? 'longBreak' : 'shortBreak';
    state.cycle = state.cycle >= 4 ? 1 : state.cycle + 1;
    saveAll();
    renderTasks();
    renderStats();
    setMode(nextMode, state.config.autoBreak);
  } else {
    saveAll();
    renderStats();
    setMode('focus', state.config.autoFocus);
  }
}

function nextPhase() {
  sfx.click();
  if (state.mode === 'focus') {
    const nextMode = state.cycle >= 4 ? 'longBreak' : 'shortBreak';
    setMode(nextMode, false);
  } else {
    setMode('focus', false);
  }
}

function adjustXp(delta) {
  const currentTotal = Math.max(0, (state.level - 1) * 100 + state.xp);
  const nextTotal = Math.max(0, currentTotal + delta);
  state.level = Math.floor(nextTotal / 100) + 1;
  state.xp = nextTotal % 100;
}

function grantXp(amount) {
  adjustXp(amount);
}

function resolveTaskTag(selectValue, customInputValue) {
  if (selectValue !== '__CUSTOM__') {
    return selectValue || 'CODE';
  }
  const cleaned = String(customInputValue || '')
    .trim()
    .replace(/[\[\]]/g, '')
    .slice(0, 14)
    .toUpperCase();
  return cleaned || 'CUSTOM';
}

function resolveTaskEstimate(selectValue, customInputValue) {
  if (selectValue !== '__CUSTOM__') {
    return Math.min(99, Math.max(1, Number.parseInt(selectValue, 10) || 1));
  }
  const parsed = Number.parseInt(customInputValue, 10);
  if (Number.isNaN(parsed)) return 1;
  return Math.min(99, Math.max(1, parsed));
}

function getPendingCount() {
  return state.tasks.filter((task) => !task.completed).length;
}

function repositionTaskOnToggle(task) {
  const idx = state.tasks.indexOf(task);
  if (idx === -1) return;
  state.tasks.splice(idx, 1);
  if (task.completed) {
    state.tasks.push(task);
  } else {
    const firstCompletedIdx = state.tasks.findIndex((item) => item.completed);
    if (firstCompletedIdx === -1) {
      state.tasks.push(task);
    } else {
      state.tasks.splice(firstCompletedIdx, 0, task);
    }
  }
}

function moveTaskToIndex(taskId, targetIndex) {
  const pendingCount = getPendingCount();
  if (pendingCount <= 1) return { moved: false, newIndex: 0, pendingCount };

  const currentIndex = state.tasks.findIndex((item) => item.id === taskId);
  if (currentIndex === -1 || state.tasks[currentIndex].completed) {
    return { moved: false, newIndex: currentIndex, pendingCount };
  }

  const clampedTarget = Math.min(pendingCount - 1, Math.max(0, targetIndex));
  if (clampedTarget === currentIndex) {
    return { moved: false, newIndex: currentIndex, pendingCount };
  }

  const [movedTask] = state.tasks.splice(currentIndex, 1);
  state.tasks.splice(clampedTarget, 0, movedTask);
  return { moved: true, newIndex: clampedTarget, pendingCount };
}

function moveTaskToTop(taskId) {
  return moveTaskToIndex(taskId, 0);
}

function moveTaskByOffset(taskId, delta) {
  const currentIndex = state.tasks.findIndex((item) => item.id === taskId);
  if (currentIndex === -1) return { moved: false, newIndex: -1, pendingCount: getPendingCount() };
  return moveTaskToIndex(taskId, currentIndex + delta);
}

let liveAnnounceTimer = null;
function announceQuestMove(message) {
  if (!el.questLiveRegion) return;
  el.questLiveRegion.textContent = '';
  clearTimeout(liveAnnounceTimer);
  liveAnnounceTimer = setTimeout(() => {
    el.questLiveRegion.textContent = message;
  }, 150);
}

function restoreQuestFocus(taskId, preferredSelector) {
  if (!el.questList) return;
  const item = Array.from(el.questList.children).find(
    (node) => node.dataset?.taskId === String(taskId)
  );
  if (!item) return;
  item.scrollIntoView({ block: 'nearest', inline: 'nearest' });

  const candidates = [
    preferredSelector,
    '[data-move-role="down"]',
    '[data-move-role="up"]',
    '[data-move-role="top"]',
    '.quest-drag-handle',
  ];
  for (const selector of candidates) {
    if (!selector) continue;
    const btn = item.querySelector(selector);
    if (btn && !btn.disabled) {
      btn.focus({ preventScroll: true });
      return;
    }
  }
}

function toggleTaskCompletion(task, isCompleted) {
  task.completed = Boolean(isCompleted);
  if (task.completed) {
    if (!task.xpAwarded) {
      adjustXp(QUEST_XP_REWARD);
      task.xpAwarded = true;
    }
    sfx.questDone();
  } else {
    if (task.xpAwarded) {
      adjustXp(-QUEST_XP_REWARD);
      task.xpAwarded = false;
    }
    sfx.click();
  }
  repositionTaskOnToggle(task);
}

/* =========================================================
 * Rendering
 * ======================================================= */
function initHpSegments() {
  el.hpSegments.innerHTML = '';
  for (let i = 0; i < 20; i += 1) {
    const block = document.createElement('div');
    block.className = 'hp-block is-filled';
    el.hpSegments.appendChild(block);
  }
}

function renderTimer() {
  const formatted = formatTime(state.timeLeft);
  el.timerDisplay.textContent = formatted;

  const pct = state.totalTime > 0 ? Math.round((state.timeLeft / state.totalTime) * 100) : 0;
  el.hpPercentText.textContent = `${pct}%`;
  el.nativeProgress.value = pct;

  const filledBlocks = Math.ceil((pct / 100) * 20);
  const blocks = el.hpSegments.children;
  for (let i = 0; i < blocks.length; i += 1) {
    blocks[i].classList.toggle('is-filled', i < filledBlocks);
  }

  el.startPauseBtn.textContent = state.isRunning ? t('btnPause') : t('btnStart');
  el.timerStateBadge.textContent = state.isRunning ? t('stateRunning') : t('stateIdle');

  const modeLabel =
    state.mode === 'focus'
      ? 'FOCUS_MODE'
      : state.mode === 'shortBreak'
      ? 'SHORT_BREAK'
      : 'LONG_BREAK';

  el.timerSubstatus.textContent = state.isRunning
    ? t('substatusExecuting', { mode: modeLabel })
    : t('substatusReady', { mode: modeLabel });

  el.waybarTicker.textContent = `[${modeLabel} :: ${formatted} :: ${
    state.isRunning ? t('tickerActive') : t('tickerStandby')
  }]`;

  document.title = `${formatted} - arch@pomotimer`;

  // Sync quick adjuster & tab labels
  el.tabFocusMin.textContent = state.config.focusMin;
  el.tabShortMin.textContent = state.config.shortBreakMin;
  el.tabLongMin.textContent = state.config.longBreakMin;
  el.quickSessionVal.textContent = state.config.focusMin;
  el.quickBreakVal.textContent = state.config.shortBreakMin;
}

function renderStats() {
  el.rpgLevel.textContent = t('hudLevel', { level: state.level });
  el.hudCompleted.textContent = state.completedPomos;
  el.hudCycle.textContent = `${state.cycle}/4`;
  el.xpFill.style.width = `${state.xp}%`;
  el.xpText.textContent = `${state.xp}/100`;

  const clearedCount = state.tasks.filter((task) => task.completed).length;
  el.fetchFocusTime.textContent = `${state.focusMinutesTotal} min`;
  el.fetchClearedQuests.textContent = `${clearedCount}`;
  el.fetchPomodoros.textContent = `${state.completedPomos}`;
  el.fetchStreak.textContent = `${state.streak} ${t('streakUnit')}`;
}

function renderTasks() {
  const pendingCount = state.tasks.filter((task) => !task.completed).length;
  el.tasksCountBadge.textContent = t('tasksPendingBadge', { count: pendingCount });

  const activeQuest = state.tasks.find((task) => task.id === state.activeQuestId);
  el.activeQuestText.textContent = activeQuest
    ? `${activeQuest.text} (${activeQuest.donePomos}/${activeQuest.est} 🍅)`
    : t('activeQuestNone');

  const filtered = state.tasks.filter((task) => {
    if (state.taskFilter === 'pending') return !task.completed;
    if (state.taskFilter === 'cleared') return task.completed;
    return true;
  });

  el.questList.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'quest-item';
    empty.textContent = t('emptyQuests');
    el.questList.appendChild(empty);
    renderStats();
    return;
  }

  filtered.forEach((task) => {
    const li = document.createElement('li');
    li.className = 'quest-item';
    li.dataset.taskId = task.id;
    if (task.completed) li.classList.add('is-done');
    if (task.id === state.activeQuestId) li.classList.add('is-active-quest');

    const pendingIndex = !task.completed ? state.tasks.indexOf(task) : -1;
    const canReorder = !task.completed && state.taskFilter !== 'cleared' && pendingCount > 1;

    if (!task.completed && state.taskFilter !== 'cleared') {
      const handle = document.createElement('button');
      handle.type = 'button';
      handle.className = 'quest-drag-handle';
      handle.textContent = '⋮⋮';
      handle.setAttribute('aria-label', t('dragHandleAria', { title: task.text }));
      if (!canReorder) handle.disabled = true;
      handle.addEventListener('keydown', (e) => {
        let res = null;
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          res = moveTaskByOffset(task.id, -1);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          res = moveTaskByOffset(task.id, 1);
        } else if (e.key === 'Home') {
          e.preventDefault();
          res = moveTaskToTop(task.id);
        }
        if (res && res.moved) {
          sfx.click();
          saveAll();
          renderTasks();
          restoreQuestFocus(task.id, '.quest-drag-handle');
          announceQuestMove(
            t('movedToPosition', { title: task.text, pos: res.newIndex + 1, total: res.pendingCount })
          );
        }
      });
      li.appendChild(handle);
    }

    const label = document.createElement('label');
    label.className = 'quest-label';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.addEventListener('change', () => {
      toggleTaskCompletion(task, checkbox.checked);
      saveAll();
      renderTasks();
    });

    const span = document.createElement('span');
    span.className = 'quest-title';
    span.textContent = task.text;

    label.appendChild(checkbox);
    label.appendChild(span);

    const meta = document.createElement('div');
    meta.className = 'quest-meta';

    const tag = document.createElement('span');
    tag.className = 'quest-tag';
    tag.textContent = `[${task.tag}]`;

    const count = document.createElement('span');
    count.className = 'quest-pomo-count';
    count.textContent = `${task.donePomos}/${task.est}🍅`;

    if (!task.completed && state.taskFilter !== 'cleared') {
      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.className = 'quest-action-btn';
      topBtn.dataset.moveRole = 'top';
      topBtn.title = t('moveTopTitle');
      topBtn.setAttribute('aria-label', `${t('moveTopTitle')}: ${task.text}`);
      topBtn.textContent = '[⬆]';
      topBtn.disabled = pendingIndex <= 0;
      topBtn.addEventListener('click', () => {
        sfx.click();
        const res = moveTaskToTop(task.id);
        if (res.moved) {
          saveAll();
          renderTasks();
          restoreQuestFocus(task.id, '[data-move-role="top"]');
          announceQuestMove(t('movedToPosition', { title: task.text, pos: 1, total: res.pendingCount }));
        }
      });

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'quest-action-btn';
      upBtn.dataset.moveRole = 'up';
      upBtn.title = t('moveUpTitle');
      upBtn.setAttribute('aria-label', `${t('moveUpTitle')}: ${task.text}`);
      upBtn.textContent = '[↑]';
      upBtn.disabled = pendingIndex <= 0;
      upBtn.addEventListener('click', () => {
        sfx.click();
        const res = moveTaskByOffset(task.id, -1);
        if (res.moved) {
          saveAll();
          renderTasks();
          restoreQuestFocus(task.id, '[data-move-role="up"]');
          announceQuestMove(
            t('movedToPosition', { title: task.text, pos: res.newIndex + 1, total: res.pendingCount })
          );
        }
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'quest-action-btn';
      downBtn.dataset.moveRole = 'down';
      downBtn.title = t('moveDownTitle');
      downBtn.setAttribute('aria-label', `${t('moveDownTitle')}: ${task.text}`);
      downBtn.textContent = '[↓]';
      downBtn.disabled = pendingIndex === -1 || pendingIndex >= pendingCount - 1;
      downBtn.addEventListener('click', () => {
        sfx.click();
        const res = moveTaskByOffset(task.id, 1);
        if (res.moved) {
          saveAll();
          renderTasks();
          restoreQuestFocus(task.id, '[data-move-role="down"]');
          announceQuestMove(
            t('movedToPosition', { title: task.text, pos: res.newIndex + 1, total: res.pendingCount })
          );
        }
      });

      meta.append(tag, count, topBtn, upBtn, downBtn);
    } else {
      meta.append(tag, count);
    }

    const focusBtn = document.createElement('button');
    focusBtn.type = 'button';
    focusBtn.className = 'quest-action-btn';
    focusBtn.title = t('focusQuestTitle');
    focusBtn.textContent = task.id === state.activeQuestId ? '[★]' : '[🎯]';
    focusBtn.addEventListener('click', () => {
      sfx.click();
      state.activeQuestId = state.activeQuestId === task.id ? null : task.id;
      saveAll();
      renderTasks();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'quest-action-btn quest-del-btn';
    delBtn.title = t('deleteQuestTitle');
    delBtn.textContent = '[✖]';
    delBtn.addEventListener('click', () => {
      sfx.click();
      state.tasks = state.tasks.filter((taskItem) => taskItem.id !== task.id);
      if (state.activeQuestId === task.id) state.activeQuestId = null;
      saveAll();
      renderTasks();
    });

    meta.append(focusBtn, delBtn);
    li.append(label, meta);
    el.questList.appendChild(li);
  });

  renderStats();
}

function applyVisualConfig() {
  document.documentElement.dataset.theme = state.config.theme;
  document.body.classList.toggle('crt-enabled', state.config.crtEnabled);

  el.toggleSfxBtn.textContent = `[🔊 SFX: ${state.config.sfxEnabled ? 'ON' : 'OFF'}]`;
  el.toggleSfxBtn.setAttribute('aria-pressed', String(state.config.sfxEnabled));

  el.toggleCrtBtn.textContent = `[📺 CRT: ${state.config.crtEnabled ? 'ON' : 'OFF'}]`;
  el.toggleCrtBtn.setAttribute('aria-pressed', String(state.config.crtEnabled));

  el.toggleThemeBtn.textContent = `[${state.config.theme === 'mocha' ? '🌙 RICE: MOCHA' : '☀ RICE: LATTE'}]`;
}

/* =========================================================
 * Dialog & Event Listeners
 * ======================================================= */
function syncDialogFields() {
  el.cfgFocusMin.value = state.config.focusMin;
  el.cfgShortMin.value = state.config.shortBreakMin;
  el.cfgLongMin.value = state.config.longBreakMin;
  el.cfgVolume.value = state.config.sfxVolume;
  if (el.cfgLang) el.cfgLang.value = state.config.lang;
  el.cfgAutoBreak.checked = state.config.autoBreak;
  el.cfgAutoFocus.checked = state.config.autoFocus;
  el.cfgCrt.checked = state.config.crtEnabled;
}

function setupDialog() {
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    el.openSettingsBtn.addEventListener('click', () => {
      syncDialogFields();
      el.dialog.showModal();
    });
  } else {
    el.openSettingsBtn.addEventListener('click', syncDialogFields);
  }

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    el.dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, el.dialog);
    });
    el.dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, el.dialog)) {
        el.dialog.close('cancel');
      }
    });
  }

  el.dialog.addEventListener('close', () => {
    if (el.dialog.returnValue === 'save') {
      state.config.focusMin = Math.min(120, Math.max(1, Number(el.cfgFocusMin.value) || 25));
      state.config.shortBreakMin = Math.min(60, Math.max(1, Number(el.cfgShortMin.value) || 5));
      state.config.longBreakMin = Math.min(90, Math.max(1, Number(el.cfgLongMin.value) || 15));
      state.config.sfxVolume = Number(el.cfgVolume.value) || 50;
      if (el.cfgLang) {
        state.config.lang = normalizeLang(el.cfgLang.value);
      }
      state.config.autoBreak = el.cfgAutoBreak.checked;
      state.config.autoFocus = el.cfgAutoFocus.checked;
      state.config.crtEnabled = el.cfgCrt.checked;

      applyVisualConfig();
      if (!state.isRunning) {
        setMode(state.mode, false);
      }
      applyLanguage();
      saveAll();
      sfx.questDone();
    }
    el.dialog.returnValue = '';
  });
}

function setupListeners() {
  // Waybar clock
  const updateClock = () => {
    const now = new Date();
    el.waybarClock.textContent = now.toTimeString().slice(0, 8);
  };
  updateClock();
  setInterval(updateClock, 1000);

  // Workspaces
  el.wsBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      el.wsBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      el.wmGrid.dataset.workspace = btn.dataset.ws;
    });
  });

  // Window focus border
  el.windows.forEach((win) => {
    win.addEventListener('pointerdown', () => {
      el.windows.forEach((w) => w.classList.remove('is-focused'));
      win.classList.add('is-focused');
    });
  });

  // Waybar quick toggles
  el.toggleSfxBtn.addEventListener('click', () => {
    state.config.sfxEnabled = !state.config.sfxEnabled;
    applyVisualConfig();
    saveAll();
    if (state.config.sfxEnabled) sfx.click();
  });

  el.toggleCrtBtn.addEventListener('click', () => {
    sfx.click();
    state.config.crtEnabled = !state.config.crtEnabled;
    applyVisualConfig();
    saveAll();
  });

  el.toggleThemeBtn.addEventListener('click', () => {
    sfx.click();
    state.config.theme = state.config.theme === 'mocha' ? 'latte' : 'mocha';
    applyVisualConfig();
    saveAll();
  });

  if (el.toggleLangBtn) {
    el.toggleLangBtn.addEventListener('click', () => {
      sfx.click();
      state.config.lang = state.config.lang === 'en' ? 'pt' : 'en';
      applyLanguage();
      saveAll();
    });
  }

  // Timer controls
  el.startPauseBtn.addEventListener('click', () => {
    if (state.isRunning) pauseTimer();
    else startTimer();
  });

  el.resetBtn.addEventListener('click', resetTimer);
  el.nextBtn.addEventListener('click', nextPhase);

  el.modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      sfx.click();
      setMode(tab.dataset.mode, false);
    });
  });

  // Inline +/- adjusters
  el.incSessionBtn.addEventListener('click', () => {
    sfx.click();
    state.config.focusMin = Math.min(120, state.config.focusMin + 1);
    if (state.mode === 'focus' && !state.isRunning) setMode('focus', false);
    else renderTimer();
    saveAll();
  });

  el.decSessionBtn.addEventListener('click', () => {
    sfx.click();
    state.config.focusMin = Math.max(1, state.config.focusMin - 1);
    if (state.mode === 'focus' && !state.isRunning) setMode('focus', false);
    else renderTimer();
    saveAll();
  });

  el.incBreakBtn.addEventListener('click', () => {
    sfx.click();
    state.config.shortBreakMin = Math.min(60, state.config.shortBreakMin + 1);
    if (state.mode === 'shortBreak' && !state.isRunning) setMode('shortBreak', false);
    else renderTimer();
    saveAll();
  });

  el.decBreakBtn.addEventListener('click', () => {
    sfx.click();
    state.config.shortBreakMin = Math.max(1, state.config.shortBreakMin - 1);
    if (state.mode === 'shortBreak' && !state.isRunning) setMode('shortBreak', false);
    else renderTimer();
    saveAll();
  });

  if (el.taskTagSelect && el.customTagInput) {
    el.taskTagSelect.addEventListener('change', () => {
      const isCustom = el.taskTagSelect.value === '__CUSTOM__';
      el.customTagInput.hidden = !isCustom;
      el.customTagInput.required = isCustom;
      if (isCustom) el.customTagInput.focus();
    });
  }

  if (el.taskEstSelect && el.customEstInput) {
    el.taskEstSelect.addEventListener('change', () => {
      const isCustom = el.taskEstSelect.value === '__CUSTOM__';
      el.customEstInput.hidden = !isCustom;
      el.customEstInput.required = isCustom;
      if (isCustom) el.customEstInput.focus();
    });
  }

  // Tasks form & filters
  el.taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = el.newTaskInput.value.trim();
    if (!text) return;

    const tag = resolveTaskTag(el.taskTagSelect.value, el.customTagInput?.value);
    const est = resolveTaskEstimate(el.taskEstSelect.value, el.customEstInput?.value);

    sfx.click();
    state.tasks.unshift({
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `q_${crypto.randomUUID()}`
          : `q_${Date.now()}`,
      text,
      tag,
      est,
      donePomos: 0,
      completed: false,
      xpAwarded: false,
    });
    el.newTaskInput.value = '';
    if (el.customTagInput && !el.customTagInput.hidden) {
      el.customTagInput.value = '';
    }
    saveAll();
    renderTasks();
  });

  el.filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      state.taskFilter = btn.dataset.filter;
      el.filterBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      renderTasks();
    });
  });

  el.clearCompletedBtn.addEventListener('click', () => {
    sfx.click();
    state.tasks = state.tasks.filter((task) => !task.completed);
    if (state.activeQuestId && !state.tasks.some((task) => task.id === state.activeQuestId)) {
      state.activeQuestId = null;
    }
    saveAll();
    renderTasks();
  });

  // Manual tabs
  el.manTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      sfx.click();
      const target = tab.dataset.man;
      el.manTabs.forEach((tabItem) => {
        const active = tabItem === tab;
        tabItem.classList.toggle('is-active', active);
        tabItem.setAttribute('aria-selected', String(active));
      });
      el.manPanels.forEach((panel) => {
        panel.classList.toggle('is-active', panel.dataset.manPanel === target);
      });
    });
  });

  // Vim / WM Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      el.dialog?.open ||
      el.authDialog?.open
    ) {
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      if (state.isRunning) pauseTimer();
      else startTimer();
    } else if (e.key === 'r' || e.key === 'R') {
      resetTimer();
    } else if (e.key === 'n' || e.key === 'N') {
      nextPhase();
    } else if (e.key === '/') {
      e.preventDefault();
      el.newTaskInput.focus();
    } else if (e.key === '1') {
      setMode('focus', false);
    } else if (e.key === '2') {
      setMode('shortBreak', false);
    } else if (e.key === '3') {
      setMode('longBreak', false);
    }
  });
}

/* =========================================================
 * Pointer Drag-and-Drop for Pending Quests
 * ======================================================= */
function setupQuestDragAndDrop() {
  if (!el.questList) return;

  let activeDrag = null;

  const clearDropMarker = () => {
    el.questList.removeAttribute('data-drop');
    el.questList.style.removeProperty('--drop-x');
    el.questList.style.removeProperty('--drop-y');
    el.questList.style.removeProperty('--drop-w');
  };

  const getPendingItems = () =>
    Array.from(el.questList.querySelectorAll('.quest-item:not(.is-done)'));

  const updateDropSpot = (clientY) => {
    if (!activeDrag) return;
    const pendingItems = getPendingItems();
    if (pendingItems.length <= 1) {
      clearDropMarker();
      return;
    }

    const listRect = el.questList.getBoundingClientRect();
    const clampedY = Math.min(listRect.bottom, Math.max(listRect.top, clientY));
    const pointerInList = clampedY - listRect.top - el.questList.clientTop + el.questList.scrollTop;

    let targetIndex = pendingItems.length;
    for (let i = 0; i < pendingItems.length; i += 1) {
      const item = pendingItems[i];
      const midpoint = item.offsetTop + item.offsetHeight / 2;
      if (pointerInList < midpoint) {
        targetIndex = i;
        break;
      }
    }

    const sourceIndex = pendingItems.indexOf(activeDrag.item);
    activeDrag.targetIndex = targetIndex > sourceIndex ? targetIndex - 1 : targetIndex;

    // Skip no-op drop marker when dropping in own slot
    if (targetIndex === sourceIndex || targetIndex === sourceIndex + 1) {
      clearDropMarker();
      return;
    }

    let markerY;
    if (targetIndex < pendingItems.length) {
      const refRect = pendingItems[targetIndex].getBoundingClientRect();
      markerY = refRect.top - 4;
    } else {
      const lastRect = pendingItems[pendingItems.length - 1].getBoundingClientRect();
      markerY = lastRect.bottom + 4;
    }
    markerY = Math.min(listRect.bottom, Math.max(listRect.top, markerY));

    el.questList.setAttribute('data-drop', 'true');
    el.questList.style.setProperty('--drop-x', `${listRect.left + 8}px`);
    el.questList.style.setProperty('--drop-y', `${markerY}px`);
    el.questList.style.setProperty('--drop-w', `${Math.max(0, listRect.width - 16)}px`);
  };

  const endDrag = (commit) => {
    if (!activeDrag) return;
    const { item, handle, pointerId, taskId, targetIndex } = activeDrag;
    activeDrag = null;

    document.documentElement.classList.remove('is-dragging-quest');
    item.classList.remove('is-lifted');
    item.style.removeProperty('translate');
    clearDropMarker();

    if (handle.hasPointerCapture(pointerId)) {
      handle.releasePointerCapture(pointerId);
    }

    if (commit && typeof targetIndex === 'number') {
      const res = moveTaskToIndex(taskId, targetIndex);
      if (res.moved) {
        sfx.click();
        saveAll();
        renderTasks();
        const movedTask = state.tasks.find((tItem) => tItem.id === taskId);
        if (movedTask) {
          announceQuestMove(
            t('movedToPosition', { title: movedTask.text, pos: res.newIndex + 1, total: res.pendingCount })
          );
        }
      }
    }
  };

  el.questList.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || activeDrag) return;
    const handle = e.target.closest('.quest-drag-handle');
    if (!handle || handle.disabled) return;
    const item = handle.closest('.quest-item');
    if (!item || item.classList.contains('is-done')) return;

    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    document.documentElement.classList.add('is-dragging-quest');
    item.classList.add('is-lifted');

    activeDrag = {
      item,
      handle,
      pointerId: e.pointerId,
      taskId: item.dataset.taskId,
      startY: e.clientY,
      targetIndex: null,
    };
  });

  document.addEventListener('pointermove', (e) => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    const dy = e.clientY - activeDrag.startY;
    activeDrag.item.style.translate = `0 ${dy}px`;
    updateDropSpot(e.clientY);
  });

  document.addEventListener('pointerup', (e) => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    endDrag(true);
  });

  document.addEventListener('pointercancel', (e) => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    endDrag(false);
  });

  el.questList.addEventListener('lostpointercapture', (e) => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    endDrag(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeDrag) {
      e.preventDefault();
      endDrag(false);
      announceQuestMove(t('dragCancelled'));
    }
  });
}

/* =========================================================
 * Auth & PostgreSQL Cloud Sync
 * ======================================================= */
let cloudSyncTimer = null;
let authBusy = false;

function setAuthBusy(busy, activeOp = null) {
  authBusy = busy;
  const buttons = [el.loginSubmitBtn, el.registerSubmitBtn, el.importLocalBtn, el.logoutBtn];
  buttons.forEach((btn) => {
    if (!btn) return;
    btn.disabled = busy;
    btn.classList.toggle('is-loading', busy);
  });
  el.authTabs?.forEach((tab) => {
    tab.disabled = busy;
  });

  if (el.loginSubmitBtn) {
    el.loginSubmitBtn.textContent =
      busy && activeOp === 'login' ? t('authSigningInBtn') : t('authSignInBtn');
  }
  if (el.registerSubmitBtn) {
    el.registerSubmitBtn.textContent =
      busy && activeOp === 'register' ? t('authRegisteringBtn') : t('authRegisterBtn');
  }
  if (el.importLocalBtn) {
    el.importLocalBtn.textContent =
      busy && activeOp === 'import' ? t('authImportingBtn') : t('authImportBtn');
  }
  if (el.logoutBtn) {
    el.logoutBtn.textContent =
      busy && activeOp === 'logout' ? t('authLoggingOutBtn') : t('authLogoutBtn');
  }
}

function resetAuthForms({ clearIdentity = false } = {}) {
  if (el.loginPassword) {
    el.loginPassword.value = '';
    el.loginPassword.type = 'password';
  }
  if (el.regPassword) {
    el.regPassword.value = '';
    el.regPassword.type = 'password';
  }
  if (clearIdentity) {
    if (el.loginEmail) el.loginEmail.value = '';
    if (el.regEmail) el.regEmail.value = '';
    if (el.regName) el.regName.value = '';
  }
  el.authDialog?.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = t('authShowPw');
  });
}

function resetToGuestState() {
  stopTimerInterval();
  state.isRunning = false;
  clearTimeout(cloudSyncTimer);
  state.user = null;
  state.isHydratedFromCloud = false;

  const currentLang = normalizeLang(state.config.lang);
  state.completedPomos = 0;
  state.focusMinutesTotal = 0;
  state.streak = 0;
  state.xp = 0;
  state.level = 1;
  state.cycle = 1;
  state.activeQuestId = null;
  state.config = { ...DEFAULT_CONFIG, lang: currentLang };
  state.tasks = buildDefaultTasks(currentLang);

  loadAll();
  expireLegacyTasksCookie();
  resetAuthForms({ clearIdentity: true });
  applyVisualConfig();
  setMode('focus', false);
  applyLanguage();
  renderAuthUi();
}

async function apiFetch(url, options = {}) {
  const headers = {
    'X-Requested-With': 'PomoArch',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };
  return fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers,
  });
}

function getSerializableProgress() {
  return {
    completedPomos: state.completedPomos,
    focusMinutesTotal: state.focusMinutesTotal,
    streak: state.streak,
    xp: state.xp,
    level: state.level,
    cycle: state.cycle,
    activeQuestId: state.activeQuestId,
    config: state.config,
  };
}

function setSyncStatus(key, isError = false) {
  if (!el.accountSyncStatus) return;
  el.accountSyncStatus.textContent = t(key);
  el.accountSyncStatus.classList.toggle('c-green', !isError);
}

function showAuthFeedback(message, variant = 'error') {
  if (!el.authFeedback) return;
  if (!message) {
    el.authFeedback.hidden = true;
    el.authFeedback.textContent = '';
    el.authFeedback.classList.remove('is-success', 'is-pending');
    return;
  }
  const normalizedVariant =
    variant === true ? 'success' : variant === false ? 'error' : variant;
  el.authFeedback.hidden = false;
  el.authFeedback.textContent = message;
  el.authFeedback.classList.toggle('is-success', normalizedVariant === 'success');
  el.authFeedback.classList.toggle('is-pending', normalizedVariant === 'pending');
}

function setAuthMode(mode, { focusFirst = false } = {}) {
  const targetMode = mode === 'register' ? 'register' : 'login';
  if (el.authGuestPanel) {
    el.authGuestPanel.dataset.authMode = targetMode;
  }
  el.authTabs?.forEach((tBtn) => {
    const active = tBtn.dataset.authTab === targetMode;
    tBtn.classList.toggle('is-active', active);
    tBtn.setAttribute('aria-selected', String(active));
  });
  if (el.loginForm) el.loginForm.hidden = targetMode !== 'login';
  if (el.registerForm) el.registerForm.hidden = targetMode !== 'register';
  if (el.authModeTitle) {
    el.authModeTitle.dataset.i18n =
      targetMode === 'register' ? 'authModeRegisterTitle' : 'authModeLoginTitle';
    el.authModeTitle.textContent = t(el.authModeTitle.dataset.i18n);
  }
  if (el.authModeDesc) {
    el.authModeDesc.dataset.i18n =
      targetMode === 'register' ? 'authModeRegisterDesc' : 'authModeLoginDesc';
    el.authModeDesc.textContent = t(el.authModeDesc.dataset.i18n);
  }
  if (focusFirst) {
    const targetInput = targetMode === 'register' ? el.regName : el.loginEmail;
    targetInput?.focus();
  }
}

function renderAuthUi() {
  if (!el.authBtn || !el.authGuestPanel || !el.authAccountPanel) return;

  if (state.user) {
    const shortName = String(state.user.displayName || state.user.email).slice(0, 14);
    el.authBtn.textContent = `[👤 ${shortName}]`;
    el.authBtn.classList.add('is-signed-in');
    el.authGuestPanel.hidden = true;
    el.authAccountPanel.hidden = false;
    el.accountName.textContent = state.user.displayName;
    el.accountEmail.textContent = state.user.email;
  } else {
    el.authBtn.textContent = t('authBtnGuest');
    el.authBtn.classList.remove('is-signed-in');
    el.authGuestPanel.hidden = false;
    el.authAccountPanel.hidden = true;
  }
}

function hydrateStateFromCloud(data) {
  if (!data) return;
  if (data.progress) {
    state.completedPomos = clampNonNegInt(data.progress.completedPomos, state.completedPomos);
    state.focusMinutesTotal = clampNonNegInt(
      data.progress.focusMinutesTotal,
      state.focusMinutesTotal
    );
    state.streak = clampNonNegInt(data.progress.streak, state.streak);
    state.xp = clampInt(data.progress.xp, 0, 99, state.xp);
    state.level = Math.max(1, clampNonNegInt(data.progress.level, state.level));
    state.cycle = clampInt(data.progress.cycle, 1, 4, state.cycle);
    state.activeQuestId = data.progress.activeQuestId ?? null;
    if (data.progress.config && typeof data.progress.config === 'object') {
      state.config = {
        ...DEFAULT_CONFIG,
        ...state.config,
        ...data.progress.config,
        lang: normalizeLang(data.progress.config.lang || state.config.lang),
      };
    }
  }
  if (Array.isArray(data.tasks)) {
    const pending = data.tasks.filter((task) => !task.completed);
    const completed = data.tasks.filter((task) => task.completed);
    state.tasks = [...pending, ...completed];
  }
  state.isHydratedFromCloud = true;
  applyVisualConfig();
  if (!state.isRunning) {
    setMode(state.mode, false);
  }
  applyLanguage();
}

function scheduleCloudSync() {
  if (!state.user) return;
  clearTimeout(cloudSyncTimer);
  setSyncStatus('authSyncing');
  cloudSyncTimer = setTimeout(() => {
    syncStateToServer();
  }, 500);
}

async function syncStateToServer() {
  if (!state.user) return;
  try {
    const res = await apiFetch('/api/state', {
      method: 'PUT',
      body: JSON.stringify({
        progress: getSerializableProgress(),
        tasks: state.tasks,
      }),
    });
    if (res.status === 401) {
      resetToGuestState();
      return;
    }
    setSyncStatus(res.ok ? 'authSynced' : 'authSyncError', !res.ok);
  } catch {
    setSyncStatus('authSyncError', true);
  }
}

async function fetchCloudState() {
  if (!state.user) return;
  try {
    const res = await apiFetch('/api/state', { method: 'GET' });
    if (res.status === 401) {
      resetToGuestState();
      return;
    }
    if (res.ok) {
      const data = await res.json();
      hydrateStateFromCloud(data);
      setSyncStatus('authSynced');
    } else {
      setSyncStatus('authSyncError', true);
    }
  } catch {
    setSyncStatus('authSyncError', true);
  }
}

async function checkAuthSession() {
  if (typeof fetch !== 'function' || window.location.protocol === 'file:') {
    renderAuthUi();
    return;
  }
  try {
    const res = await apiFetch('/api/auth/me', { method: 'GET' });
    if (!res.ok) {
      renderAuthUi();
      return;
    }
    const data = await res.json();
    if (data.authenticated && data.user) {
      state.user = data.user;
      renderAuthUi();
      await fetchCloudState();
    } else {
      state.user = null;
      renderAuthUi();
    }
  } catch {
    // Graceful guest/offline fallback when backend is unavailable
    state.user = null;
    renderAuthUi();
  }
}

function setupAuthDialog() {
  if (!el.authDialog || !el.authBtn) return;

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    el.authBtn.addEventListener('click', () => {
      showAuthFeedback('');
      renderAuthUi();
      el.authDialog.showModal();
    });
  } else {
    el.authBtn.addEventListener('click', () => {
      showAuthFeedback('');
      renderAuthUi();
    });
  }

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    el.authDialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, el.authDialog);
    });
    el.authDialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, el.authDialog)) {
        el.authDialog.close('cancel');
      }
    });
  }

  el.authDialog.addEventListener('close', () => {
    el.authDialog.returnValue = '';
    showAuthFeedback('');
    resetAuthForms();
  });

  // Tab switching & bottom mode switch links
  el.authTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      if (authBusy) return;
      sfx.click();
      showAuthFeedback('');
      resetAuthForms();
      setAuthMode(tab.dataset.authTab, { focusFirst: true });
    });
  });

  el.authDialog.querySelectorAll('[data-switch-auth]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (authBusy) return;
      sfx.click();
      showAuthFeedback('');
      resetAuthForms();
      setAuthMode(btn.dataset.switchAuth, { focusFirst: true });
    });
  });
  setAuthMode('login');

  // Show/hide password toggles
  el.authDialog.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePw);
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(reveal));
      btn.textContent = reveal ? t('authHidePw') : t('authShowPw');
    });
  });

  // Sign In submit
  el.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true, 'login');
    showAuthFeedback(t('authPendingLogin'), 'pending');
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: el.loginEmail.value.trim(),
          password: el.loginPassword.value,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showAuthFeedback(data.error || t('authNetworkError'), 'error');
        return;
      }
      resetAuthForms();
      state.user = data.user;
      sfx.questDone();
      renderAuthUi();
      showAuthFeedback(
        t('authLoginSuccess', { name: data.user.displayName || data.user.email }),
        'success'
      );
      await fetchCloudState();
    } catch {
      showAuthFeedback(t('authNetworkError'), 'error');
    } finally {
      setAuthBusy(false);
    }
  });

  // Register submit
  el.registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true, 'register');
    showAuthFeedback(t('authPendingRegister'), 'pending');
    const hadCloudData = state.isHydratedFromCloud;
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          displayName: el.regName.value.trim(),
          email: el.regEmail.value.trim(),
          password: el.regPassword.value,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showAuthFeedback(data.error || t('authNetworkError'), 'error');
        return;
      }
      resetAuthForms();
      state.user = data.user;
      sfx.questDone();
      renderAuthUi();
      showAuthFeedback(
        t('authRegisterSuccess', { name: data.user.displayName || data.user.email }),
        'success'
      );
      if (!hadCloudData) {
        await syncStateToServer();
      } else {
        await fetchCloudState();
      }
    } catch {
      showAuthFeedback(t('authNetworkError'), 'error');
    } finally {
      setAuthBusy(false);
    }
  });

  function readGuestLocalStateForImport() {
    let parsedState = null;
    let parsedTasks = null;
    try {
      const rawState = localStorage.getItem(STORAGE_KEYS.STATE);
      if (rawState) parsedState = JSON.parse(rawState);
    } catch {
      parsedState = null;
    }
    try {
      const rawTasks = localStorage.getItem(STORAGE_KEYS.TASKS);
      if (rawTasks) parsedTasks = JSON.parse(rawTasks);
    } catch {
      parsedTasks = null;
    }

    const level = Math.max(1, clampNonNegInt(parsedState?.level, 1));
    const xp = clampInt(parsedState?.xp, 0, 99, 0);
    const guestProgress = {
      completedPomos: clampNonNegInt(parsedState?.completedPomos, 0),
      focusMinutesTotal: clampNonNegInt(parsedState?.focusMinutesTotal, 0),
      streak: clampNonNegInt(parsedState?.streak, 0),
      xp,
      level,
      cycle: clampInt(parsedState?.cycle, 1, 4, 1),
      activeQuestId: parsedState?.activeQuestId || null,
      config:
        parsedState?.config && typeof parsedState.config === 'object'
          ? {
              ...DEFAULT_CONFIG,
              ...parsedState.config,
              lang: normalizeLang(parsedState.config.lang),
            }
          : { ...DEFAULT_CONFIG, lang: normalizeLang(state.config.lang) },
    };

    const guestTasks = Array.isArray(parsedTasks) ? parsedTasks : [];
    return { progress: guestProgress, tasks: guestTasks };
  }

  // Import local guest progress/tasks
  el.importLocalBtn.addEventListener('click', async () => {
    if (authBusy) return;
    setAuthBusy(true, 'import');
    showAuthFeedback(t('authPendingImport'), 'pending');
    try {
      const guestPayload = readGuestLocalStateForImport();
      const res = await apiFetch('/api/state/import', {
        method: 'POST',
        body: JSON.stringify(guestPayload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        resetToGuestState();
        return;
      }
      if (!res.ok) {
        showAuthFeedback(data.error || t('authNetworkError'), 'error');
        return;
      }
      hydrateStateFromCloud(data);
      setSyncStatus('authSynced');
      showAuthFeedback(t('authImportDone'), 'success');
      sfx.questDone();
    } catch {
      showAuthFeedback(t('authNetworkError'), 'error');
    } finally {
      setAuthBusy(false);
    }
  });

  // Logout
  el.logoutBtn.addEventListener('click', async () => {
    if (authBusy) return;
    setAuthBusy(true, 'logout');
    showAuthFeedback(t('authPendingLogout'), 'pending');
    let logoutFailed = false;
    try {
      const res = await apiFetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) {
        logoutFailed = true;
      }
    } catch {
      logoutFailed = true;
    } finally {
      resetToGuestState();
      setAuthMode('login');
      if (logoutFailed) {
        showAuthFeedback(t('authLogoutWarn'), 'error');
      }
      sfx.click();
      setAuthBusy(false);
    }
  });
}

/* =========================================================
 * Boot
 * ======================================================= */
if (typeof document !== 'undefined') {
  expireLegacyTasksCookie();
  loadAll();
  initHpSegments();
  applyVisualConfig();
  setMode('focus', false);
  applyLanguage();
  setupDialog();
  setupAuthDialog();
  setupListeners();
  setupQuestDragAndDrop();
  checkAuthSession();
}
