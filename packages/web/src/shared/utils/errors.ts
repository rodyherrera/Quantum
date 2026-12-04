import { ApiError } from '@pollium/readable-react/http/ApiError';

export const isNotFound = (cause: unknown): boolean => cause instanceof ApiError && cause.status === 404;
