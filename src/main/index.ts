import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import type Database from 'better-sqlite3';
import { createElectronFilesystemAdapter } from '@main/adapters/filesystem';
import { createElectronShellAdapter } from '@main/adapters/shell';
import { createMainWindow } from '@main/app/createMainWindow';
import { openDatabase } from '@main/database';
import { registerAllIpcHandlers } from '@main/ipc';
import {
  CategoryRepository,
  MilestoneRepository,
  NoteRepository,
  ProjectRepository,
  ResourceRepository,
  ScheduleRepository,
  TaskRepository,
} from '@main/repositories';
import {
  CategoryService,
  DashboardService,
  MilestoneService,
  NoteService,
  ProjectService,
  ResourceService,
  ScheduleService,
  TaskService,
} from '@main/services';

let mainWindow: BrowserWindow | null = null;
let database: Database.Database | null = null;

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

  database = openDatabase(dbPath);
  const projectRepo = new ProjectRepository(database);
  const resourceRepo = new ResourceRepository(database);
  const milestoneRepo = new MilestoneRepository(database);
  const categoryRepo = new CategoryRepository(database);
  const taskRepo = new TaskRepository(database);
  const noteRepo = new NoteRepository(database);
  const scheduleRepo = new ScheduleRepository(database);

  const fsAdapter = createElectronFilesystemAdapter(() => mainWindow);
  const shellAdapter = createElectronShellAdapter();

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
    database,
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

app.on('before-quit', () => {
  if (database) {
    try {
      database.close();
    } catch {
      // Ignore close error on shutdown
    }
    database = null;
  }
});
