const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// Data storage path — always writable
const userDataPath = app.getPath('userData');
const dataFile = path.join(userDataPath, 'medical-point-data.json');
const configFile = path.join(userDataPath, 'medical-point-config.json');
const updatesDir = path.join(userDataPath, 'updates');

// Ensure updates directory exists
if (!fs.existsSync(updatesDir)) {
  fs.mkdirSync(updatesDir, { recursive: true });
}

function loadJSON(filePath, defaultVal) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (e) {
    console.error('Error loading', filePath, e);
  }
  return defaultVal;
}

function saveJSON(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Error saving', filePath, e);
    return false;
  }
}

// Resolve file path: check updates folder first, fall back to app src
function resolveFile(filename) {
  const updatePath = path.join(updatesDir, filename);
  if (fs.existsSync(updatePath)) {
    return updatePath;
  }
  return path.join(__dirname, filename);
}

let mainWindow;
let config;

function createWindow() {
  config = loadJSON(configFile, null);

  if (!config || !config.medicalPointName) {
    showSetupWindow();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: config.medicalPointName + ' — Medical Point System',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, '..', 'assets', 'icon.ico')
  });

  // Load index.html — check for updated version first
  mainWindow.loadFile(resolveFile('index.html'));
  mainWindow.setMenuBarVisibility(false);
}

function showSetupWindow() {
  const setupWin = new BrowserWindow({
    width: 550,
    height: 420,
    resizable: false,
    title: 'Medical Point — Initial Setup',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, '..', 'assets', 'icon.ico')
  });

  setupWin.loadFile(path.join(__dirname, 'setup.html'));
  setupWin.setMenuBarVisibility(false);

  ipcMain.once('setup-complete', (event, data) => {
    config = {
      medicalPointName: data.name,
      medicalPointNameAr: data.nameAr || data.name,
      setupDate: new Date().toISOString()
    };
    saveJSON(configFile, config);
    setupWin.close();
    createWindow();
  });
}

// IPC handlers for data
ipcMain.handle('load-data', () => {
  return loadJSON(dataFile, { records: [], specialities: [], doctors: {}, serviceTypes: [], workTypes: [], nationalities: [], missingItems: [] });
});

ipcMain.handle('save-data', (event, data) => {
  return saveJSON(dataFile, data);
});

ipcMain.handle('get-config', () => {
  return config;
});

ipcMain.handle('update-config', (event, newConfig) => {
  config = { ...config, ...newConfig };
  saveJSON(configFile, config);
  if (mainWindow) {
    mainWindow.setTitle(config.medicalPointName + ' — Medical Point System');
  }
  return config;
});

ipcMain.handle('export-data', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Data',
    defaultPath: `medical-point-backup-${new Date().toISOString().slice(0,10)}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (!result.canceled && result.filePath) {
    const data = loadJSON(dataFile, {});
    data._config = config;
    saveJSON(result.filePath, data);
    return true;
  }
  return false;
});

ipcMain.handle('import-data', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Data',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (!result.canceled && result.filePaths.length > 0) {
    const imported = loadJSON(result.filePaths[0], null);
    if (imported) {
      saveJSON(dataFile, imported);
      return imported;
    }
  }
  return null;
});

// Write update files — try app directory first, fallback to appdata
ipcMain.handle('write-update-file', (event, filename, content) => {
  const allowed = ['app.js', 'index.html', 'setup.html', 'style.css'];
  if (!allowed.includes(filename)) {
    throw new Error('File not allowed: ' + filename);
  }
  // Try writing directly to app src directory
  const targetPath = path.join(__dirname, filename);
  try {
    // Backup original
    const backupPath = targetPath + '.bak';
    if (fs.existsSync(targetPath)) {
      fs.copyFileSync(targetPath, backupPath);
    }
    fs.writeFileSync(targetPath, content, 'utf-8');
    return true;
  } catch (e) {
    // If direct write fails (permissions), write to appdata updates folder
    console.log('Direct write failed, using appdata:', e.message);
    const targetPath2 = path.join(updatesDir, filename);
    fs.writeFileSync(targetPath2, content, 'utf-8');
    return true;
  }
});

ipcMain.handle('get-updates-path', () => updatesDir);
ipcMain.handle('load-update-file', (event, filename) => {
  const allowed = ['app.js', 'index.html', 'setup.html', 'style.css'];
  if (!allowed.includes(filename)) return null;
  const filePath = path.join(updatesDir, filename);
  try { if (fs.existsSync(filePath)) return fs.readFileSync(filePath, 'utf-8'); } catch(e) {}
  return null;
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
