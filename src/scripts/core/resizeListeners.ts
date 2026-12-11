export type ResizeListener = (width: number, height: number) => void;

/** Something with a current size and resize listeners (ThreeApp, BabylonApp). */
export type ResizeSource = {
    width: number;
    height: number;
    readonly resizeListeners: ResizeListener[];
};

/** Stores the new size and calls every listener. */
export const emitResize = (source: ResizeSource, width: number, height: number): void => {
    source.width = width;
    source.height = height;
    for (const listener of source.resizeListeners) {
        listener(width, height);
    }
};

/** Runs `listener` now and after every resize (e.g. to update a camera's aspect). Returns a remover. */
export const addResizeListener = (source: ResizeSource, listener: ResizeListener): (() => void) => {
    source.resizeListeners.push(listener);
    listener(source.width, source.height);
    return () => {
        const i = source.resizeListeners.indexOf(listener);
        if (i >= 0) {
            source.resizeListeners.splice(i, 1);
        }
    };
};
