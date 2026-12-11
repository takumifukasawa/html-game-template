import * as THREE from "three";
import {playSize, prepareCanvas} from "@/src/scripts/core/viewport.ts";
import {emitResize, type ResizeSource} from "@/src/scripts/core/resizeListeners.ts";

export type ThreeAppOptions = {
    /** The canvas created by src/main.ts. The renderer draws into it and never creates its own. */
    canvas: HTMLCanvasElement;
    /** Internal render size = CSS size * ratio (the renderer's pixel ratio), so the game stays crisp on high-DPI screens. */
    ratio: number;
    /** Max play-field aspect ratio (width / height); wider viewports are letterboxed. 0 = no cap. See core/viewport.ts. */
    maxAspect?: number;
    /** Canvas MSAA. Default true. Pass false when rendering through EffectComposer (bloom etc.): the scene goes into a render target, so canvas MSAA only smooths the final full-screen quad and wastes GPU time. */
    antialias?: boolean;
    /** Extra WebGLRenderer parameters (canvas / antialias are set by createThreeApp). */
    renderer?: Omit<THREE.WebGLRendererParameters, "canvas" | "antialias">;
};

/**
 * A three.js WebGLRenderer on the canvas created by src/main.ts. These
 * functions own the sizing: portrait letterboxing, high-DPI render scale,
 * resize handling and the animation loop. Scenes, cameras and physics stay in
 * game code. `width` / `height` are the play-field size in CSS px (after
 * letterboxing); follow them with addResizeListener (core/resizeListeners.ts).
 */
export type ThreeApp = ResizeSource & {
    readonly renderer: THREE.WebGLRenderer;
    readonly canvas: HTMLCanvasElement;
    readonly maxAspect: number;
};

export const createThreeApp = (options: ThreeAppOptions): ThreeApp => {
    const {canvas} = options;
    prepareCanvas(canvas);
    const renderer = new THREE.WebGLRenderer({
        powerPreference: "high-performance",
        ...options.renderer,
        canvas,
        antialias: options.antialias ?? true,
    });
    renderer.setPixelRatio(options.ratio);
    const app: ThreeApp = {
        renderer,
        canvas,
        maxAspect: options.maxAspect ?? 0,
        width: 1,
        height: 1,
        resizeListeners: [],
    };
    setThreeAppSize(app, window.innerWidth, window.innerHeight);
    return app;
};

/** Call with the viewport size in CSS px (src/main.ts does this on resize). */
export const setThreeAppSize = (app: ThreeApp, width: number, height: number): void => {
    const {pw, ph} = playSize(width, height, app.maxAspect);
    // updateStyle=true: CSS size = pw x ph, drawing buffer = that * pixel ratio.
    app.renderer.setSize(pw, ph, true);
    emitResize(app, pw, ph);
};

/**
 * Start the render loop. `time` is seconds; `dt` is the seconds since the
 * previous frame, clamped to `maxDt` so a backgrounded tab does not come
 * back with one huge step.
 */
export const startThreeAppLoop = (app: ThreeApp, loop: (time: number, dt: number) => void, maxDt = 0.1): void => {
    let last = performance.now() / 1000;
    app.renderer.setAnimationLoop(() => {
        const now = performance.now() / 1000;
        const dt = Math.min(now - last, maxDt);
        last = now;
        loop(now, dt);
    });
};

export const stopThreeAppLoop = (app: ThreeApp): void => {
    app.renderer.setAnimationLoop(null);
};
