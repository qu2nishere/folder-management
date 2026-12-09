import type { TrustedSenderConfig } from '@main/security';
import type {
  CategoryService,
  MilestoneService,
  ProjectService,
  ResourceService,
  TaskService,
} from '@main/services';
import { registerCategoryIpc } from './categories.ipc';
import { registerMilestoneIpc } from './milestones.ipc';
import { registerProjectIpc } from './projects.ipc';
import { registerResourceIpc } from './resources.ipc';
import { registerTaskIpc } from './tasks.ipc';

export interface IpcServices {
  projectService: ProjectService;
  resourceService: ResourceService;
  taskService: TaskService;
  milestoneService: MilestoneService;
  categoryService: CategoryService;
}

export function registerAllIpcHandlers(
  services: IpcServices,
  senderConfig: TrustedSenderConfig,
): void {
  registerProjectIpc(services.projectService, senderConfig);
  registerResourceIpc(services.resourceService, services.taskService, senderConfig);
  registerTaskIpc(services.taskService, senderConfig);
  registerMilestoneIpc(services.milestoneService, senderConfig);
  registerCategoryIpc(services.categoryService, senderConfig);
}
