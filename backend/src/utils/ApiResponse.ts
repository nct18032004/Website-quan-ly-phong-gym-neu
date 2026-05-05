export class ApiResponse {
  static success<T>(data: T, message = "OK") {
    return { success: true as const, message, data };
  }

  static paginated<T>(
    items: T[],
    meta: { page: number; limit: number; total: number },
    message = "OK"
  ) {
    return {
      success: true as const,
      message,
      data: items,
      meta: {
        ...meta,
        totalPages: Math.ceil(meta.total / meta.limit) || 0,
      },
    };
  }

  static error(message: string, code?: string, details?: unknown) {
    return { success: false as const, message, code, details };
  }
}
