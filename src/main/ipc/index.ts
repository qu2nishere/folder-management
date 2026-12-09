import type { TrustedSenderConfig } from '@main/security';
import type { ProjectService, ResourceService } from '@main/services';
import { registerProjectIpc } from './projects.ipc';
import { registerResourceIpc } from './resources.ipc';

export interface IpcServices {
  projectService: ProjectService;
  resourceService: ResourceService;
}

export function registerAllIpcHandlers(
  services: IpcServices,
  senderConfig: TrustedSenderConfig,
): void {
  registerProjectIpc(services.projectService, senderConfig);
  registerResourceIpc(services.resourceService, senderConfig);
}
