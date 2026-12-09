import type { TrustedSenderConfig } from '@main/security';
import type { ProjectService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type {
  CreateProjectInput,
  ProjectListFilterInput,
  UpdateProjectInput,
} from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerProjectIpc(
  projectService: ProjectService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.PROJECTS_LIST,
    senderConfig,
    (filter?: ProjectListFilterInput) => projectService.list(filter),
  );

  registerSecureHandler(IPC_CHANNELS.PROJECTS_GET, senderConfig, (id: string) =>
    projectService.getById(id),
  );

  registerSecureHandler(
    IPC_CHANNELS.PROJECTS_CREATE,
    senderConfig,
    (input: CreateProjectInput) => projectService.create(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.PROJECTS_UPDATE,
    senderConfig,
    (input: UpdateProjectInput) => projectService.update(input),
  );

  registerSecureHandler(IPC_CHANNELS.PROJECTS_ARCHIVE, senderConfig, (id: string) =>
    projectService.archive(id),
  );

  registerSecureHandler(IPC_CHANNELS.PROJECTS_DELETE, senderConfig, (id: string) =>
    projectService.delete(id),
  );

  registerSecureHandler(
    IPC_CHANNELS.PROJECTS_OPEN_ROOT_FOLDER,
    senderConfig,
    (id: string) => projectService.openRootFolder(id),
  );
}
