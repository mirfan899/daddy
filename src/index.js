if (require('electron-squirrel-startup')) {
    process.exit(0);
}

const { app, BrowserWindow, shell, ipcMain, desktopCapturer, screen } = require('electron');
const { createWindow, updateGlobalShortcuts } = require('./utils/window');
const { setupGeminiIpcHandlers, stopMacOSAudioCapture, sendToRenderer } = require('./utils/gemini');
const storage = require('./storage');

const geminiSessionRef = { current: null };
let mainWindow = null;

function createMainWindow() {
    mainWindow = createWindow(sendToRenderer, geminiSessionRef);
    return mainWindow;
}

// In-app browser: guest pages never get Node or preloads, and popups (e.g. Google sign-in) load in the same view.
app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', (_ev, webPreferences) => {
        delete webPreferences.preload;
        webPreferences.nodeIntegration = false;
        webPreferences.contextIsolation = true;
        webPreferences.sandbox = true;
    });
    if (contents.getType() === 'webview') {
        contents.setWindowOpenHandler(({ url }) => {
            if (/^https?:/i.test(url)) contents.loadURL(url);
            return { action: 'deny' };
        });
    }
});

app.whenReady().then(async () => {
    // Initialize storage (checks version, resets if needed)
    storage.initializeStorage();

    // Trigger screen recording permission prompt on macOS if not already granted
    if (process.platform === 'darwin') {
        // Ask for the microphone explicitly: a packaged app opened from Finder gets no prompt from getUserMedia alone.
        const { systemPreferences } = require('electron');
        const micStatus = systemPreferences.getMediaAccessStatus('microphone');
        console.log('Microphone access status:', micStatus);
        if (micStatus === 'not-determined') {
            const granted = await systemPreferences.askForMediaAccess('microphone').catch(() => false);
            console.log('Microphone access granted:', granted);
        }
        app.dock.hide();
        const { desktopCapturer } = require('electron');
        desktopCapturer.getSources({ types: ['screen'] }).catch(() => {});
    }

    createMainWindow();
    setupGeminiIpcHandlers(geminiSessionRef);
    setupStorageIpcHandlers();
    setupGeneralIpcHandlers();
});

app.on('window-all-closed', () => {
    stopMacOSAudioCapture();
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('before-quit', () => {
    stopMacOSAudioCapture();
    require('./utils/localai').closeLocalSession();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
    }
});

function setupStorageIpcHandlers() {
    // ============ CONFIG ============
    ipcMain.handle('storage:get-config', async () => {
        try {
            return { success: true, data: storage.getConfig() };
        } catch (error) {
            console.error('Error getting config:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-config', async (event, config) => {
        try {
            storage.setConfig(config);
            return { success: true };
        } catch (error) {
            console.error('Error setting config:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:update-config', async (event, key, value) => {
        try {
            storage.updateConfig(key, value);
            return { success: true };
        } catch (error) {
            console.error('Error updating config:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ CREDENTIALS ============
    ipcMain.handle('storage:get-credentials', async () => {
        try {
            return { success: true, data: storage.getCredentials() };
        } catch (error) {
            console.error('Error getting credentials:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-credentials', async (event, credentials) => {
        try {
            storage.setCredentials(credentials);
            return { success: true };
        } catch (error) {
            console.error('Error setting credentials:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:get-api-key', async () => {
        try {
            return { success: true, data: storage.getApiKey() };
        } catch (error) {
            console.error('Error getting API key:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-api-key', async (event, apiKey) => {
        try {
            storage.setApiKey(apiKey);
            return { success: true };
        } catch (error) {
            console.error('Error setting API key:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:get-groq-api-key', async () => {
        try {
            return { success: true, data: storage.getGroqApiKey() };
        } catch (error) {
            console.error('Error getting Groq API key:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-groq-api-key', async (event, groqApiKey) => {
        try {
            storage.setGroqApiKey(groqApiKey);
            return { success: true };
        } catch (error) {
            console.error('Error setting Groq API key:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ PREFERENCES ============
    ipcMain.handle('storage:get-preferences', async () => {
        try {
            return { success: true, data: storage.getPreferences() };
        } catch (error) {
            console.error('Error getting preferences:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-preferences', async (event, preferences) => {
        try {
            storage.setPreferences(preferences);
            return { success: true };
        } catch (error) {
            console.error('Error setting preferences:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:update-preference', async (event, key, value) => {
        try {
            storage.updatePreference(key, value);
            return { success: true };
        } catch (error) {
            console.error('Error updating preference:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ KEYBINDS ============
    ipcMain.handle('storage:get-keybinds', async () => {
        try {
            return { success: true, data: storage.getKeybinds() };
        } catch (error) {
            console.error('Error getting keybinds:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-keybinds', async (event, keybinds) => {
        try {
            storage.setKeybinds(keybinds);
            return { success: true };
        } catch (error) {
            console.error('Error setting keybinds:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ HISTORY ============
    ipcMain.handle('storage:get-all-sessions', async () => {
        try {
            return { success: true, data: storage.getAllSessions() };
        } catch (error) {
            console.error('Error getting sessions:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:get-session', async (event, sessionId) => {
        try {
            return { success: true, data: storage.getSession(sessionId) };
        } catch (error) {
            console.error('Error getting session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:save-session', async (event, sessionId, data) => {
        try {
            storage.saveSession(sessionId, data);
            return { success: true };
        } catch (error) {
            console.error('Error saving session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:delete-session', async (event, sessionId) => {
        try {
            storage.deleteSession(sessionId);
            return { success: true };
        } catch (error) {
            console.error('Error deleting session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:delete-all-sessions', async () => {
        try {
            storage.deleteAllSessions();
            return { success: true };
        } catch (error) {
            console.error('Error deleting all sessions:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ LIMITS ============
    ipcMain.handle('storage:get-today-limits', async () => {
        try {
            return { success: true, data: storage.getTodayLimits() };
        } catch (error) {
            console.error('Error getting today limits:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ CLEAR ALL ============
    ipcMain.handle('storage:clear-all', async () => {
        try {
            storage.clearAllData();
            return { success: true };
        } catch (error) {
            console.error('Error clearing all data:', error);
            return { success: false, error: error.message };
        }
    });
}

function setupGeneralIpcHandlers() {
    ipcMain.handle('capture-screen', async (event, { quality = 'medium' } = {}) => {
        try {
            // Hide window so it is not visible in screenshot
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.setOpacity(0);
            }

            // Wait 150ms for the OS compositor to re-render without the window
            await new Promise(resolve => setTimeout(resolve, 150));

            // Target the display where the window is currently positioned
            let targetDisplay = screen.getPrimaryDisplay();
            if (mainWindow && !mainWindow.isDestroyed()) {
                targetDisplay = screen.getDisplayMatching(mainWindow.getBounds());
            }

            const { width, height } = targetDisplay.size;
            // Downscale to max 1280px wide for faster transfer to vision model
            const MAX_WIDTH = 1280;
            const scale = width > MAX_WIDTH ? MAX_WIDTH / width : 1;
            const thumbW = Math.round(width * scale);
            const thumbH = Math.round(height * scale);

            const sources = await desktopCapturer.getSources({
                types: ['screen'],
                thumbnailSize: { width: thumbW, height: thumbH },
            });

            // Restore window opacity immediately
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.setOpacity(1);
            }

            if (!sources || sources.length === 0) {
                return { success: false, error: 'No screen capture sources available' };
            }

            const source = sources.find(s => s.display_id === targetDisplay.id.toString()) || sources[0];
            // Crop to the display's work area (drops the Windows taskbar, wherever it is docked), minus the browser chrome
            // (tabs, address bar, bookmarks bar) at the top. Chrome/Edge draw that at ~120 logical px, so everything is
            // computed in logical px and scaled to the actual image size. Works for any resolution and DPI scaling.
            // ponytail: assumes a maximized browser with bookmarks bar; tune BROWSER_CHROME_DIP if your layout differs.
            const BROWSER_CHROME_DIP = 120;
            const full = source.thumbnail.getSize();
            const { bounds, workArea } = targetDisplay;
            const kx = full.width / width;
            const ky = full.height / height;
            const left = Math.round((workArea.x - bounds.x) * kx);
            const right = Math.round((workArea.x - bounds.x + workArea.width) * kx);
            const bottom = Math.round((workArea.y - bounds.y + workArea.height) * ky);
            const top = Math.min(Math.round((workArea.y - bounds.y + BROWSER_CHROME_DIP) * ky), bottom - 1);
            const crop = { x: left, y: top, width: Math.max(1, right - left), height: bottom - top };
            const img = source.thumbnail.crop(crop);

            let qualityVal = 70;
            if (quality === 'high') qualityVal = 85;
            else if (quality === 'low') qualityVal = 50;

            const buffer = img.toJPEG(qualityVal);
            const base64Data = buffer.toString('base64');

            return {
                success: true,
                data: base64Data,
                width: crop.width,
                height: crop.height,
            };
        } catch (error) {
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.setOpacity(1);
            }
            console.error('Error during screen capture:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('get-app-version', async () => {
        return app.getVersion();
    });

    ipcMain.handle('quit-application', async event => {
        try {
            stopMacOSAudioCapture();
            app.quit();
            return { success: true };
        } catch (error) {
            console.error('Error quitting application:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('open-external', async (event, url) => {
        try {
            await shell.openExternal(url);
            return { success: true };
        } catch (error) {
            console.error('Error opening external URL:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.on('update-keybinds', (event, newKeybinds) => {
        if (mainWindow) {
            // Also save to storage
            storage.setKeybinds(newKeybinds);
            updateGlobalShortcuts(newKeybinds, mainWindow, sendToRenderer, geminiSessionRef);
        }
    });

    // Debug logging from renderer
    ipcMain.on('log-message', (event, msg) => {
        console.log(msg);
    });
}
