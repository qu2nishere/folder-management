import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { createElectronBackupDialogAdapter } from '@main/adapters/backup';
import { createElectronFilesystemAdapter } from '@main/adapters/filesystem';
import { createSystemGitAdapter } from '@main/adapters/git';
import { createElectronAppLauncherAdapter } from '@main/adapters/launcher';
import { createElectronShellAdapter } from '@main/adapters/shell';
import { createElectronShortcutAdapter } from '@main/adapters/shortcut';
import { createMainWindow } from '@main/app/createMainWindow';
import { DatabaseContext } from '@main/database';
import { registerAllIpcHandlers } from '@main/ipc';
import { IPC_CHANNELS } from '@shared/contracts';
import {
  CategoryRepository,
  DailyPlanRepository,
  ExternalAppRepository,
  MilestoneRepository,
  NoteRepository,
  ProjectRepository,
  ResourceRepository,
  ScheduleRepository,
  SettingsRepository,
  TaskRepository,
} from '@main/repositories';
import {
  BackupService,
  CategoryService,
  DailyPlanService,
  DashboardService,
  ExternalAppService,
  GitService,
  MilestoneService,
  NoteService,
  ProjectService,
  ResourceService,
  ScheduleService,
  SettingsService,
  TaskService,
} from '@main/services';

if (process.platform === 'win32') {
  app.setAppUserModelId('com.projecthub.desktop');
}

if (process.env.PROJECT_HUB_USER_DATA) {
  app.setPath('userData', process.env.PROJECT_HUB_USER_DATA);
}

let mainWindow: BrowserWindow | null = null;
let dbContext: DatabaseContext | null = null;
let settingsServiceRef: SettingsService | null = null;

function resolvePaths() {
  const distDir = path.resolve(__dirname, '..');
  const preloadPath = path.join(distDir, 'preload', 'index.cjs');
  const rendererDistDir = path.join(distDir, 'renderer');
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const dbPath =
    process.env.PROJECT_HUB_DB_PATH ||
    path.join(app.getPath('userData'), 'project-hub.sqlite');

  return {
    preloadPath,
    rendererDistDir,
    devServerUrl,
    dbPath,
  };
}

function bootstrap(): void {
  const { preloadPath, rendererDistDir, devServerUrl, dbPath } = resolvePaths();
  const senderConfig = { rendererDistDir, devServerUrl };

  dbContext = new DatabaseContext(dbPath);
  const projectRepo = new ProjectRepository(dbContext);
  const resourceRepo = new ResourceRepository(dbContext);
  const milestoneRepo = new MilestoneRepository(dbContext);
  const categoryRepo = new CategoryRepository(dbContext);
  const taskRepo = new TaskRepository(dbContext);
  const noteRepo = new NoteRepository(dbContext);
  const scheduleRepo = new ScheduleRepository(dbContext);
  const settingsRepo = new SettingsRepository(dbContext);
  const dailyPlanRepo = new DailyPlanRepository(dbContext);
  const externalAppRepo = new ExternalAppRepository(dbContext);

  const fsAdapter = createElectronFilesystemAdapter(() => mainWindow);
  const shellAdapter = createElectronShellAdapter();
  const launcherAdapter = createElectronAppLauncherAdapter(() => mainWindow);
  const backupDialogAdapter = createElectronBackupDialogAdapter(() => mainWindow);
  const shortcutAdapter = createElectronShortcutAdapter();
  const gitAdapter = createSystemGitAdapter();

  const projectService = new ProjectService(projectRepo, fsAdapter, shellAdapter);
  const resourceService = new ResourceService(
    resourceRepo,
    projectRepo,
    fsAdapter,
    shellAdapter,
  );
  const milestoneService = new MilestoneService(milestoneRepo, projectRepo);
  const categoryService = new CategoryService(categoryRepo);
  const taskService = new TaskService(
    dbContext,
    taskRepo,
    projectRepo,
    milestoneRepo,
    categoryRepo,
    resourceRepo,
  );
  const noteService = new NoteService(noteRepo, projectRepo);
  const scheduleService = new ScheduleService(scheduleRepo, projectRepo);
  const dashboardService = new DashboardService(
    projectRepo,
    taskRepo,
    milestoneRepo,
    resourceRepo,
    scheduleRepo,
  );
  const settingsService = new SettingsService(
    settingsRepo,
    shellAdapter,
    {
      dbPath,
      appVersion: app.getVersion(),
    },
    shortcutAdapter,
  );
  settingsServiceRef = settingsService;
  const backupService = new BackupService(
    dbContext,
    settingsService,
    backupDialogAdapter,
  );
  const gitService = new GitService(
    projectRepo,
    resourceRepo,
    resourceService,
    gitAdapter,
  );
  const dailyPlanService = new DailyPlanService(dailyPlanRepo, taskRepo);
  const externalAppService = new ExternalAppService(
    externalAppRepo,
    projectRepo,
    resourceRepo,
    fsAdapter,
    launcherAdapter,
  );

  registerAllIpcHandlers(
    {
      projectService,
      resourceService,
      taskService,
      milestoneService,
      categoryService,
      noteService,
      scheduleService,
      dashboardService,
      settingsService,
      backupService,
      gitService,
      dailyPlanService,
      externalAppService,
    },
    senderConfig,
  );

  const openWindow = () => {
    mainWindow = createMainWindow({ preloadPath, senderConfig });
    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  };

  openWindow();

  settingsService.initializeShortcut(() => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      openWindow();
    }
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send(IPC_CHANNELS.APP_QUICK_ACCESS_TRIGGERED);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      openWindow();
    }
  });
}

app.whenReady().then(bootstrap);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  settingsServiceRef?.disposeShortcut();
});

app.on('before-quit', () => {
  if (dbContext) {
    try {
      dbContext.close();
    } catch {
      // Ignore close error on shutdown
    }
    dbContext = null;
  }
});
