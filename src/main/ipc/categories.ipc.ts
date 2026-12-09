import type { TrustedSenderConfig } from '@main/security';
import type { CategoryService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type { CreateCategoryInput, UpdateCategoryInput } from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerCategoryIpc(
  categoryService: CategoryService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(IPC_CHANNELS.CATEGORIES_LIST, senderConfig, () =>
    categoryService.list(),
  );

  registerSecureHandler(
    IPC_CHANNELS.CATEGORIES_CREATE,
    senderConfig,
    (input: CreateCategoryInput) => categoryService.create(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.CATEGORIES_UPDATE,
    senderConfig,
    (input: UpdateCategoryInput) => categoryService.update(input),
  );

  registerSecureHandler(IPC_CHANNELS.CATEGORIES_DELETE, senderConfig, (id: string) =>
    categoryService.delete(id),
  );
}
