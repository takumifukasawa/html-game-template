import Phaser from "phaser";
import {playSize, prepareCanvas} from "@/src/scripts/core/viewport.ts";

export type PhaserAppOptions = {
    /** The canvas created by src/main.ts. Phaser renders into it and never creates its own. */
    canvas: HTMLCanvasElement;
    /** Internal render size = CSS size * ratio, so the game stays crisp on high-DPI screens. */
    ratio: number;
    /** Max play-field aspect ratio (width / height); wider viewports are letterboxed. 0 = no cap. See core/viewport.ts. */
    maxAspect?: number;
    /** Renderer. A custom canvas needs an explicit one (Phaser.AUTO is rejected). Default "webgl". */
    renderer?: "webgl" | "canvas";
    /** Game-specific Phaser config: scenes, physics, backgroundColor, ... */
    config?: Omit<Phaser.Types.Core.GameConfig, "canvas" | "width" | "height" | "type" | "scale">;
    /**
     * Name of a dev-only global that holds the Phaser.Game (for debugging and
     * tools such as tools/capture). Only set when import.meta.env.DEV.
     * Default "__game"; null disables it.
     */
    devGlobalName?: string | null;
};

/**
 * Phaser booted on the canvas created by src/main.ts. createPhaserApp owns the
 * sizing: portrait letterboxing, high-DPI render scale, and resize handling.
 * Game code (scenes, physics, colors) is passed in via `config`.
 */
export type PhaserApp = {
    readonly game: Phaser.Game;
    readonly canvas: HTMLCanvasElement;
    readonly ratio: number;
    readonly maxAspect: number;
    /** A size that arrived before the game booted; applied on READY. */
    pendingSize: {width: number; height: number} | null;
};

const applySize = (app: PhaserApp, width: number, height: number): void => {
    const {pw, ph} = playSize(width, height, app.maxAspect);
    app.game.scale.resize(Math.max(1, Math.floor(pw * app.ratio)), Math.max(1, Math.floor(ph * app.ratio)));
    app.canvas.style.width = `${pw}px`;
    app.canvas.style.height = `${ph}px`;
    // Make sure pointer coordinates map to the CSS-scaled canvas.
    app.game.scale.refresh();
};

export const createPhaserApp = (options: PhaserAppOptions): PhaserApp => {
    const {canvas, ratio} = options;
    const maxAspect = options.maxAspect ?? 0;

    prepareCanvas(canvas);

    const {pw, ph} = playSize(window.innerWidth, window.innerHeight, maxAspect);
    canvas.style.width = `${pw}px`;
    canvas.style.height = `${ph}px`;

    const game = new Phaser.Game({
        ...options.config,
        type: options.renderer === "canvas" ? Phaser.CANVAS : Phaser.WEBGL,
        canvas,
        width: Math.max(1, Math.floor(pw * ratio)),
        height: Math.max(1, Math.floor(ph * ratio)),
        scale: {mode: Phaser.Scale.NONE},
    });

    const app: PhaserApp = {game, canvas, ratio, maxAspect, pendingSize: null};

    const devGlobalName = options.devGlobalName === undefined ? "__game" : options.devGlobalName;
    if (import.meta.env.DEV && devGlobalName) {
        (window as unknown as Record<string, unknown>)[devGlobalName] = game;
    }

    game.events.once(Phaser.Core.Events.READY, () => {
        if (app.pendingSize) {
            applySize(app, app.pendingSize.width, app.pendingSize.height);
            app.pendingSize = null;
        }
    });

    return app;
};

/** Call with the viewport size in CSS px (src/main.ts does this on resize). */
export const setPhaserAppSize = (app: PhaserApp, width: number, height: number): void => {
    if (!app.game.isBooted) {
        app.pendingSize = {width, height};
        return;
    }
    applySize(app, width, height);
};
