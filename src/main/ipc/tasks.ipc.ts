import type { TrustedSenderConfig } from '@main/security';
import type { TaskService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type {
  CreateTaskInput,
  TaskListFilterInput,
  UpdateTaskInput,
} from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerTaskIpc(
  taskService: TaskService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.TASKS_LIST,
    senderConfig,
    (filter?: TaskListFilterInput) => taskService.list(filter),
  );

  registerSecureHandler(IPC_CHANNELS.TASKS_GET, senderConfig, (id: string) =>
    taskService.getById(id),
  );

  registerSecureHandler(
    IPC_CHANNELS.TASKS_CREATE,
    senderConfig,
    (input: CreateTaskInput) => taskService.create(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.TASKS_UPDATE,
    senderConfig,
    (input: UpdateTaskInput) => taskService.update(input),
  );

  registerSecureHandler(IPC_CHANNELS.TASKS_DELETE, senderConfig, (id: string) =>
    taskService.delete(id),
  );
}
