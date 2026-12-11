type Callback = (lastTime: number, interval: number) => void;

/**
 * Fixed-timestep driver: calls `callback` once per 1 / targetFPS seconds of
 * elapsed time, catching up with several calls after a slow frame (up to
 * maxChaseCount; beyond that it jumps ahead with one call).
 */
export type TimeAccumulator = {
    targetFPS: number;
    maxChaseCount: number;
    callback: Callback;
    lastTime: number;
};

export const createTimeAccumulator = (targetFPS: number, callback: Callback, maxChaseCount = 60): TimeAccumulator => ({
    targetFPS,
    maxChaseCount,
    callback,
    lastTime: -Infinity,
});

export const startTimeAccumulator = (acc: TimeAccumulator, time: number): void => {
    acc.lastTime = time;
};

export const execTimeAccumulator = (acc: TimeAccumulator, time: number): void => {
    const interval = 1 / acc.targetFPS;

    if (time - interval >= acc.lastTime) {
        const elapsedTime = time - acc.lastTime;
        const n = Math.floor(elapsedTime / interval);

        if (n > acc.maxChaseCount) {
            console.warn("[execTimeAccumulator] jump frame");
            acc.lastTime += interval * n;
            acc.callback(acc.lastTime, interval);
            return;
        }

        const loopNum = Math.min(acc.maxChaseCount, n);
        for (let i = 0; i < loopNum; i++) {
            acc.lastTime += interval;
            acc.callback(acc.lastTime, interval);
        }
    }
};
