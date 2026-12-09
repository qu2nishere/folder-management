import { ZodError } from 'zod';
import type { ApiError, ApiErrorCode, ApiResult } from '@shared/contracts';

export class AppError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof AppError) {
    return {
      code: error.code,
      message: error.message,
    };
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return {
      code: 'VALIDATION_ERROR',
      message: firstIssue?.message ?? 'Dữ liệu đầu vào không hợp lệ',
    };
  }

  return {
    code: 'INTERNAL_ERROR',
    message: 'Đã xảy ra lỗi nội bộ khi xử lý yêu cầu',
  };
}

export function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data };
}

export function fail<T = never>(error: unknown): ApiResult<T> {
  return { ok: false, error: toApiError(error) };
}
