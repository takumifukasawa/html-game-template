import {createPhaserApp, setPhaserAppSize, type PhaserApp} from "@/src/scripts/core/phaser/phaserApp.ts";
import {applyDemoProfile} from "./DemoProfile.ts";
import {GameConfig} from "./GameConfig.ts";
import {createMainScene} from "./mainScene.ts";

export type AppArgs = {
    canvas: HTMLCanvasElement;
    ratio: number;
};

/**
 * Application root, created by src/main.ts with the canvas it made.
 * Wires the game (config, scenes, physics) into the template's PhaserApp.
 */
export type App = {
    readonly phaser: PhaserApp;
};

export const createApp = (args: AppArgs): App => {
    // Recording-friendly overrides, only with ?demo=1. Must run before the
    // scene reads GameConfig.
    applyDemoProfile();

    const phaser = createPhaserApp({
        canvas: args.canvas,
        ratio: args.ratio,
        maxAspect: GameConfig.design.maxAspect,
        config: {
            backgroundColor: GameConfig.colors.background,
            physics: {
                default: "matter",
                matter: {
                    gravity: {x: 0, y: GameConfig.physics.gravityY},
                    // Fixed 60 Hz timestep so bounces are reproducible on
                    // devices that drop frames.
                    runner: {fps: 60, frameDeltaSmoothing: false},
                    debug: false,
                },
            },
            scene: [createMainScene()],
        },
    });
    return {phaser};
};

/** Call with the viewport size in CSS px (src/main.ts does this on resize). */
export const setAppSize = (app: App, width: number, height: number): void => {
    setPhaserAppSize(app.phaser, width, height);
};
