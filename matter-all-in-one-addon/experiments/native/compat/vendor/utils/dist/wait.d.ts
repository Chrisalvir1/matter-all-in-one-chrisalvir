/** Derived from @matterbridge/utils@3.11.6 dist/wait.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { AnsiLogger } from 'node-ansi-logger';
export declare function waiter(name: string, check: () => boolean, exitWithReject?: boolean, resolveTimeout?: number, resolveInterval?: number, debug?: boolean): Promise<boolean>;
export declare function wait(timeout?: number, name?: string, debug?: boolean): Promise<void>;
export declare function withTimeout<T>(promise: Promise<T>, timeoutMillisecs?: number, reThrow?: boolean): Promise<T>;
export declare function fireAndForget(promise: Promise<unknown>, log: AnsiLogger, context: string): void;
