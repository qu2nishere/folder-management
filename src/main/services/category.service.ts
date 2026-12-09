import { randomUUID } from 'node:crypto';
import type { CategoryRepository } from '@main/repositories';
import { AppError } from '@main/security';
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from '@shared/schemas';
import type { Category } from '@shared/types';

export class CategoryService {
  constructor(private readonly categoryRepo: CategoryRepository) {}

  list(): Category[] {
    return this.categoryRepo.list();
  }

  create(rawInput: CreateCategoryInput): Category {
    const input = createCategorySchema.parse(rawInput);
    const duplicate = this.categoryRepo.findByNameCaseInsensitive(input.name);
    if (duplicate) {
      throw new AppError('CONFLICT', `Danh mục "${input.name}" đã tồn tại`);
    }

    const now = new Date().toISOString();
    return this.categoryRepo.create({
      id: randomUUID(),
      name: input.name,
      color: input.color ?? '#2563eb',
      createdAt: now,
      updatedAt: now,
    });
  }

  update(rawInput: UpdateCategoryInput): Category {
    const input = updateCategorySchema.parse(rawInput);
    const existing = this.categoryRepo.findById(input.id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục để cập nhật');
    }

    if (input.name !== undefined) {
      const duplicate = this.categoryRepo.findByNameCaseInsensitive(input.name);
      if (duplicate && duplicate.id !== input.id) {
        throw new AppError('CONFLICT', `Danh mục "${input.name}" đã tồn tại`);
      }
    }

    const updated = this.categoryRepo.update(input.id, {
      name: input.name,
      color: input.color,
      updatedAt: new Date().toISOString(),
    });
    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục để cập nhật');
    }
    return updated;
  }

  delete(id: string): { id: string } {
    const parsed = categoryIdSchema.parse({ id });
    const deleted = this.categoryRepo.hardDelete(parsed.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục để xóa');
    }
    return { id: parsed.id };
  }
}
