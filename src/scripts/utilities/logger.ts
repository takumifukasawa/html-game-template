import {isDev} from "@/src/scripts/utilities/environments.ts";

/**
 * 環境に応じてログ出力を制御するユーティリティ
 * 本番環境では一切のログを出力しない
 */

/** 通常のログ出力 */
export const log = (...args: unknown[]): void => {
    if (isDev) {
        console.log(...args);
    }
};

/** エラーログ出力 */
export const logError = (...args: unknown[]): void => {
    if (isDev) {
        console.error(...args);
    }
};

/** 警告ログ出力 */
export const logWarn = (...args: unknown[]): void => {
    if (isDev) {
        console.warn(...args);
    }
};

/** 情報ログ出力 */
export const logInfo = (...args: unknown[]): void => {
    if (isDev) {
        console.info(...args);
    }
};

/** デバッグログ出力 */
export const logDebug = (...args: unknown[]): void => {
    if (isDev) {
        console.debug(...args);
    }
};
