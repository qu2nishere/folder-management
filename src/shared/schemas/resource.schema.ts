import { z } from 'zod';
import {
  isAllowedHttpUrl,
  isBlockedExecutablePath,
  MAX_WORKSPACE_BATCH_OPEN,
} from '../constants/security';
import { RESOURCE_AVAILABILITIES, RESOURCE_TYPES } from '../types/domain';

export const resourceTypeSchema = z.enum(RESOURCE_TYPES);
export const resourceAvailabilitySchema = z.enum(RESOURCE_AVAILABILITIES);

export const resourceIdSchema = z.object({
  id: z.string().uuid('Resource ID không hợp lệ'),
});

export const resourceListFilterSchema = z.object({
  projectId: z.string().uuid('Project ID không hợp lệ').optional(),
  type: z.union([resourceTypeSchema, z.literal('ALL')]).optional(),
  availability: z.union([resourceAvailabilitySchema, z.literal('ALL')]).optional(),
  search: z.string().trim().max(200).optional(),
  pinnedOnly: z.boolean().optional(),
});

const optionalDescriptionSchema = z
  .string()
  .trim()
  .max(1000, 'Mô tả tối đa 1000 ký tự')
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

export const createResourceSchema = z
  .object({
    projectId: z.string().uuid('Project ID không hợp lệ'),
    name: z
      .string()
      .trim()
      .min(1, 'Tên tài nguyên không được để trống')
      .max(160, 'Tên tài nguyên tối đa 160 ký tự'),
    type: resourceTypeSchema,
    target: z
      .string()
      .trim()
      .min(1, 'Đường dẫn hoặc URL không được để trống')
      .max(2000, 'Đường dẫn quá dài'),
    description: optionalDescriptionSchema,
    isPinned: z.boolean().optional().default(false),
    inWorkspace: z.boolean().optional().default(true),
    isRelative: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'URL') {
      if (!isAllowedHttpUrl(data.target)) {
        ctx.addIssue({
          code: 'custom',
          path: ['target'],
          message: 'URL chỉ hỗ trợ giao thức http:// hoặc https:// hợp lệ',
        });
      }
      return;
    }

    if (
      (data.type === 'FILE' || data.type === 'WORKSPACE') &&
      isBlockedExecutablePath(data.target)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['target'],
        message: 'Không cho phép liên kết hoặc mở trực tiếp file thực thi / script nguy hiểm',
      });
    }
  });

export const updateResourceSchema = z
  .object({
    id: z.string().uuid('Resource ID không hợp lệ'),
    name: z
      .string()
      .trim()
      .min(1, 'Tên tài nguyên không được để trống')
      .max(160, 'Tên tài nguyên tối đa 160 ký tự')
      .optional(),
    type: resourceTypeSchema.optional(),
    target: z
      .string()
      .trim()
      .min(1, 'Đường dẫn hoặc URL không được để trống')
      .max(2000, 'Đường dẫn quá dài')
      .optional(),
    description: optionalDescriptionSchema,
    isPinned: z.boolean().optional(),
    inWorkspace: z.boolean().optional(),
    isRelative: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.target) return;
    if (data.type === 'URL' && !isAllowedHttpUrl(data.target)) {
      ctx.addIssue({
        code: 'custom',
        path: ['target'],
        message: 'URL chỉ hỗ trợ giao thức http:// hoặc https:// hợp lệ',
      });
    }
    if (
      (data.type === 'FILE' || data.type === 'WORKSPACE') &&
      isBlockedExecutablePath(data.target)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['target'],
        message: 'Không cho phép liên kết hoặc mở trực tiếp file thực thi / script nguy hiểm',
      });
    }
  });

export const pickResourceSchema = z.object({
  mode: z.enum(['file', 'folder']),
  defaultPath: z.string().trim().max(1000).optional(),
});

export const checkResourceSchema = z
  .object({
    id: z.string().uuid('Resource ID không hợp lệ').optional(),
    projectId: z.string().uuid('Project ID không hợp lệ').optional(),
  })
  .refine((data) => Boolean(data.id || data.projectId), {
    message: 'Cần cung cấp resource id hoặc projectId để kiểm tra',
  });

export const openBatchResourcesSchema = z
  .object({
    projectId: z.string().uuid('Project ID không hợp lệ'),
    resourceIds: z
      .array(z.string().uuid('Resource ID không hợp lệ'))
      .max(
        MAX_WORKSPACE_BATCH_OPEN,
        `Chỉ được mở tối đa ${MAX_WORKSPACE_BATCH_OPEN} tài nguyên trong một lần`,
      )
      .default([]),
    includeRootFolder: z.boolean().optional().default(false),
    saveSelection: z.boolean().optional().default(true),
  })
  .refine((data) => data.resourceIds.length > 0 || data.includeRootFolder, {
    message: 'Hãy chọn ít nhất một tài nguyên hoặc thư mục gốc để mở',
  });

export const convertToRelativeSchema = z.object({
  projectId: z.string().uuid('Project ID không hợp lệ'),
});

export type ResourceListFilterInput = z.input<typeof resourceListFilterSchema>;
export type CreateResourceInput = z.input<typeof createResourceSchema>;
export type UpdateResourceInput = z.input<typeof updateResourceSchema>;
export type PickResourceInput = z.input<typeof pickResourceSchema>;
export type CheckResourceInput = z.input<typeof checkResourceSchema>;
export type OpenBatchResourcesInput = z.input<typeof openBatchResourcesSchema>;
export type ConvertToRelativeInput = z.input<typeof convertToRelativeSchema>;
