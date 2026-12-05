/** Derived from @matterbridge/utils@3.11.6 dist/error.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { type AnsiLogger } from 'node-ansi-logger';
export declare function isErrnoException(e: unknown): e is NodeJS.ErrnoException;
export declare function getErrorMessage(error: unknown): string;
export declare function logError(log: AnsiLogger, message: string, error: unknown): void;
export declare function inspectError(log: AnsiLogger, message: string, error: unknown): string;
