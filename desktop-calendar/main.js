const { app, BrowserWindow, Tray, Menu, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const DATA_FILE = path.join(app.getPath('userData'), 'plans.json');
let win = null;
let tray = null;

function loadPlans() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    }
  } catch (_) {}
  return {};
}

function savePlans(plans) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(plans, null, 2), 'utf-8');
}

function createTray() {
  const iconPath = path.join(__dirname, 'tray-icon.png');
  tray = new Tray(iconPath);
  tray.setToolTip('桌面日历');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示/隐藏', click: () => {
        if (win.isVisible()) {
          win.hide();
        } else {
          win.show();
          win.focus();
        }
      }
    },
    { type: 'separator' },
    {
      label: '退出', click: () => {
        app.isQuitting = true;
        app.quit();
      }
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (win.isVisible()) {
      win.hide();
    } else {
      win.show();
      win.focus();
    }
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 960,
    height: 720,
    transparent: true,
    frame: false,
    resizable: true,
    alwaysOnTop: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile('index.html');

  win.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });

  ipcMain.handle('load-plans', () => loadPlans());
  ipcMain.handle('save-plans', (_e, plans) => {
    savePlans(plans);
    return true;
  });

  ipcMain.on('minimize', () => win.minimize());
  ipcMain.on('close', () => win.close());
  ipcMain.on('toggle-lock', (_e, locked) => win.setResizable(!locked));
  ipcMain.on('set-opacity', (_e, val) => win.setOpacity(val));
}

app.whenReady().then(() => {
  createWindow();
  createTray();
});

app.on('before-quit', () => { app.isQuitting = true; });
app.on('window-all-closed', () => { /* don't quit, stay in tray */ });
