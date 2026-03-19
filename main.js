const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const url = require("url");

// Mantener una referencia global del objeto window
let mainWindow;

function createWindow() {
  const { screen } = require("electron");
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  let preloadPath;
  if (app.isPackaged) {
    preloadPath = path.join(__dirname, "preload.js");
  } else {
    preloadPath = path.join(__dirname, "preload.js");
  }

  console.log("Ruta al archivo preload:", preloadPath);

  // Ventana configurada para orientación vertical 1080x1920
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 1920,
    frame: false,
    kiosk: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: preloadPath,
    },
  });

  // Detectar orientación de la pantalla
  const isVerticalScreen = height > width;
  global.sharedData = {
    isVerticalScreen: isVerticalScreen,
    screenWidth: width,
    screenHeight: height,
  };

  // Cargar la aplicación Angular
  let startUrl;

  if (process.env.NODE_ENV === "development") {
    startUrl = "http://localhost:4201";
    console.log("Ejecutando en modo desarrollo, cargando desde:", startUrl);

    mainWindow.webContents.session.webRequest.onBeforeSendHeaders(
      (details, callback) => {
        callback({
          requestHeaders: { Origin: "*", ...details.requestHeaders },
        });
      }
    );

    // Habilitar DevTools en desarrollo
    mainWindow.webContents.openDevTools();
  } else {
    startUrl = url.format({
      pathname: path.join(
        __dirname,
        "dist/games-kiosk/browser/index.html"
      ),
      protocol: "file:",
      slashes: true,
    });
    console.log("Ejecutando en modo producción, cargando desde:", startUrl);
  }

  mainWindow.loadURL(startUrl);

  mainWindow.on("closed", function () {
    mainWindow = null;
  });
}

app.on("ready", createWindow);

app.on("window-all-closed", function () {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", function () {
  if (mainWindow === null) {
    createWindow();
  }
});

// Comunicación IPC para control de pantalla completa
ipcMain.on("exit-kiosk-mode", (event, password) => {
  if (password === "1234") {
    if (mainWindow) {
      mainWindow.setKiosk(false);
      mainWindow.setFullScreen(false);
      mainWindow.setSize(1080, 1920);
      mainWindow.center();
      event.reply("exit-kiosk-result", { success: true });
    }
  } else {
    event.reply("exit-kiosk-result", { success: false });
  }
});

ipcMain.on("enter-kiosk-mode", () => {
  if (mainWindow) {
    mainWindow.setKiosk(true);
  }
});

// Cerrar la aplicación
ipcMain.on("close-app", () => {
  app.quit();
});
