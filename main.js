const { app, BrowserWindow, ipcMain, dialog, Notification } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

// Ruta del archivo de datos en el directorio de usuario de Windows
function getDataFilePath() {
  const userDataPath = app.getPath('userData');
  if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
  }
  return path.join(userDataPath, 'metatrack_goals.json');
}

// Datos de demostración iniciales
function getDefaultData() {
  const now = new Date();
  const dateInMonths = (m) => {
    const d = new Date(now);
    d.setMonth(d.getMonth() + m);
    return d.toISOString().split('T')[0];
  };

  return {
    goals: [
      {
        id: 'meta-1',
        title: 'Dominar Desarrollo de Software y Nuevas Tecnologías',
        description: 'Construir proyectos prácticos de alto impacto y publicar soluciones completas.',
        purpose: 'Crecimiento profesional y mayores oportunidades laborales.',
        category: 'carrera',
        timeframe: 'medium', // short, medium, long
        priority: 'high',
        targetDate: dateInMonths(6),
        progress: 60,
        status: 'in_progress', // not_started, in_progress, completed, paused
        createdAt: now.toISOString(),
        milestones: [
          { id: 'm1', text: 'Completar arquitectura y conceptos clave', done: true },
          { id: 'm2', text: 'Crear 3 proyectos completos de portafolio', done: true },
          { id: 'm3', text: 'Integrar base de datos y APIs avanzadas', done: true },
          { id: 'm4', text: 'Publicar aplicaciones en producción', done: false },
          { id: 'm5', text: 'Optimizar rendimiento y buenas prácticas', done: false }
        ]
      },
      {
        id: 'meta-2',
        title: 'Crear Fondo de Emergencia y Ahorro',
        description: 'Alcanzar el monto equivalente a 6 meses de gastos fijos.',
        purpose: 'Tranquilidad financiera y respaldo ante imprevistos.',
        category: 'finanzas',
        timeframe: 'long',
        priority: 'high',
        targetDate: dateInMonths(12),
        progress: 50,
        status: 'in_progress',
        createdAt: now.toISOString(),
        milestones: [
          { id: 'm21', text: 'Presupuestar gastos fijos mensuales', done: true },
          { id: 'm22', text: 'Ahorrar el primer mes de gastos', done: true },
          { id: 'm23', text: 'Alcanzar 3 meses de gastos en cuenta segura', done: false },
          { id: 'm24', text: 'Completar los 6 meses de colchón financiero', done: false }
        ]
      },
      {
        id: 'meta-3',
        title: 'Entrenar con Constancia y Mejorar Resistencia',
        description: 'Hacer ejercicio físico 4 días por semana y correr 10K.',
        purpose: 'Salud cardiovascular, mayor energía diaria y claridad mental.',
        category: 'salud',
        timeframe: 'short',
        priority: 'medium',
        targetDate: dateInMonths(3),
        progress: 66,
        status: 'in_progress',
        createdAt: now.toISOString(),
        milestones: [
          { id: 'm31', text: 'Establecer rutina fija matutina o nocturna', done: true },
          { id: 'm32', text: 'Alcanzar carrera continua de 5 km sin parar', done: true },
          { id: 'm33', text: 'Completar carrera o test de 10 km', done: false }
        ]
      },
      {
        id: 'meta-4',
        title: 'Hábito de Lectura y Aprendizaje Continuo',
        description: 'Leer al menos 12 libros de impacto al año (1 por mes).',
        purpose: 'Ampliar perspectiva y adquirir sabiduría aplicable.',
        category: 'aprendizaje',
        timeframe: 'long',
        priority: 'low',
        targetDate: dateInMonths(10),
        progress: 25,
        status: 'in_progress',
        createdAt: now.toISOString(),
        milestones: [
          { id: 'm41', text: 'Definir lista de los 12 títulos seleccionados', done: true },
          { id: 'm42', text: 'Leer 30 minutos todos los días', done: false },
          { id: 'm43', text: 'Escribir resumen y reflexiones de cada libro', done: false }
        ]
      }
    ],
    settings: {
      theme: 'dark',
      soundEnabled: true,
      notificationsEnabled: true
    }
  };
}

// Cargar datos
function loadDataFromFile() {
  const filePath = getDataFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.goals)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error al leer el archivo de metas:', err);
  }
  const defaultData = getDefaultData();
  saveDataToFile(defaultData);
  return defaultData;
}

// Guardar datos
function saveDataToFile(data) {
  const filePath = getDataFilePath();
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return { success: true };
  } catch (err) {
    console.error('Error al guardar datos:', err);
    return { success: false, error: err.message };
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1240,
    height: 840,
    minWidth: 980,
    minHeight: 650,
    title: 'MetaTrack - Gestor de Metas',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    backgroundColor: '#0f172a',
    autoHideMenuBar: true
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Configuración de IPC
ipcMain.handle('load-goals-data', async () => {
  return loadDataFromFile();
});

ipcMain.handle('save-goals-data', async (event, data) => {
  return saveDataToFile(data);
});

ipcMain.handle('export-data', async (event, data) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Exportar Respaldo de Metas',
    defaultPath: `metas_backup_${new Date().toISOString().split('T')[0]}.json`,
    filters: [{ name: 'Archivos JSON', extensions: ['json'] }]
  });

  if (!result.canceled && result.filePath) {
    try {
      fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf-8');
      return { success: true, filePath: result.filePath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  return { success: false, canceled: true };
});

ipcMain.handle('import-data', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar Respaldo de Metas',
    filters: [{ name: 'Archivos JSON', extensions: ['json'] }],
    properties: ['openFile']
  });

  if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
    try {
      const raw = fs.readFileSync(result.filePaths[0], 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.goals)) {
        saveDataToFile(parsed);
        return { success: true, data: parsed };
      } else {
        return { success: false, error: 'El archivo no contiene un formato de metas válido.' };
      }
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  return { success: false, canceled: true };
});

ipcMain.handle('show-goal-notification', async (event, { title, body }) => {
  if (Notification.isSupported()) {
    new Notification({
      title: title || '¡Meta Actualizada!',
      body: body || 'Progreso registrado exitosamente.',
      icon: path.join(__dirname, 'assets', 'icon.png')
    }).show();
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
