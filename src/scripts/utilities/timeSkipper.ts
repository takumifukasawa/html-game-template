type Callback = (lastTime: number, deltaTime: number) => void;

/**
 * Frame limiter: calls `callback` at most targetFPS times a second, once per
 * call with the whole elapsed time (no catching up).
 */
export type TimeSkipper = {
    targetFPS: number;
    callback: Callback;
    lastTime: number;
};

export const createTimeSkipper = (targetFPS: number, callback: Callback): TimeSkipper => ({
    targetFPS,
    callback,
    lastTime: -Infinity,
});

export const startTimeSkipper = (skipper: TimeSkipper, time: number): void => {
    skipper.lastTime = time;
};

export const execTimeSkipper = (skipper: TimeSkipper, time: number): void => {
    const interval = 1 / skipper.targetFPS;
    if (time - interval >= skipper.lastTime) {
        const elapsedTime = time - skipper.lastTime;
        const n = Math.floor(elapsedTime / interval);
        const deltaTime = interval * n;
        skipper.lastTime += deltaTime;
        skipper.callback(skipper.lastTime, deltaTime);
    }
};
