import {Engine, type EngineOptions} from "@babylonjs/core";
import {playSize, prepareCanvas} from "@/src/scripts/core/viewport.ts";
import {emitResize, type ResizeSource} from "@/src/scripts/core/resizeListeners.ts";

export type BabylonAppOptions = {
    /** The canvas created by src/main.ts. The engine draws into it and never creates its own. */
    canvas: HTMLCanvasElement;
    /** Internal render size = CSS size * ratio, so the game stays crisp on high-DPI screens. */
    ratio: number;
    /** Max play-field aspect ratio (width / height); wider viewports are letterboxed. 0 = no cap. See core/viewport.ts. */
    maxAspect?: number;
    /** Default true. */
    antialias?: boolean;
    /** Extra Engine options (adaptToDeviceRatio is managed by createBabylonApp via `ratio`). */
    engineOptions?: Omit<EngineOptions, "adaptToDeviceRatio">;
};

/**
 * A Babylon.js Engine on the canvas created by src/main.ts. These functions
 * own the sizing: portrait letterboxing, high-DPI render scale, resize
 * handling and the render loop. Scenes, cameras and physics stay in game
 * code. `width` / `height` are the play-field size in CSS px (after
 * letterboxing); follow them with addResizeListener (core/resizeListeners.ts).
 */
export type BabylonApp = ResizeSource & {
    readonly engine: Engine;
    readonly canvas: HTMLCanvasElement;
    readonly maxAspect: number;
};

export const createBabylonApp = (options: BabylonAppOptions): BabylonApp => {
    const {canvas} = options;
    prepareCanvas(canvas);
    const engine = new Engine(canvas, options.antialias ?? true, {
        stencil: true,
        ...options.engineOptions,
        adaptToDeviceRatio: false,
    });
    // Babylon's hardware scaling is the inverse of a pixel ratio (1 = CSS size).
    engine.setHardwareScalingLevel(1 / options.ratio);
    const app: BabylonApp = {
        engine,
        canvas,
        maxAspect: options.maxAspect ?? 0,
        width: 1,
        height: 1,
        resizeListeners: [],
    };
    setBabylonAppSize(app, window.innerWidth, window.innerHeight);
    return app;
};

/** Call with the viewport size in CSS px (src/main.ts does this on resize). */
export const setBabylonAppSize = (app: BabylonApp, width: number, height: number): void => {
    const {pw, ph} = playSize(width, height, app.maxAspect);
    app.canvas.style.width = `${pw}px`;
    app.canvas.style.height = `${ph}px`;
    // Re-reads the CSS size and applies the hardware scaling level.
    app.engine.resize();
    emitResize(app, pw, ph);
};

/** Start the render loop (typically `() => scene.render()`). */
export const runBabylonAppLoop = (app: BabylonApp, render: () => void): void => {
    app.engine.runRenderLoop(render);
};

export const stopBabylonAppLoop = (app: BabylonApp): void => {
    app.engine.stopRenderLoop();
};
