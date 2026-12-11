import {
    Color3,
    DirectionalLight,
    FreeCamera,
    HavokPlugin,
    HemisphericLight,
    type Mesh,
    MeshBuilder,
    PhysicsAggregate,
    PhysicsShapeType,
    Scene,
    StandardMaterial,
    Vector3,
} from "@babylonjs/core";
import HavokPhysics from "@babylonjs/havok";
// The package's "exports" map hides the wasm from bare imports, so take it by
// path; vite serves it in dev and emits it as a hashed asset in the build.
import havokWasmUrl from "@/node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import {
    createBabylonApp,
    runBabylonAppLoop,
    setBabylonAppSize,
    type BabylonApp,
} from "@/src/scripts/core/babylon/babylonApp.ts";
import {listenTapOutsideCanvas} from "@/src/scripts/core/globalTap.ts";
import {applyDemoProfile} from "./DemoProfile.ts";
import {GameConfig} from "./GameConfig.ts";

export type AppArgs = {
    canvas: HTMLCanvasElement;
    ratio: number;
};

/**
 * Sample application root (Babylon.js + Havok) -- replace it with the real game.
 *
 * A box drops onto a floor under Havok gravity; tap anywhere to pop it up.
 * It exists to show the template wiring in one place:
 *  - the engine/sizing comes from core/babylon/babylonApp (canvas from src/main.ts)
 *  - Havok is initialised asynchronously from its wasm
 *  - values come from GameConfig; `?demo=1` overrides come from DemoProfile
 *  - taps on the letterbox bars outside the canvas also count
 *  - in dev, window.__game = {app, tap} so tools/capture/autopilot.cjs can
 *    drive the game through the same code path as a real tap
 */
export type App = {
    readonly babylon: BabylonApp;
    readonly scene: Scene;
    readonly floor: Mesh;
    readonly box: Mesh;
    boxBody: PhysicsAggregate | null;
    /** True once physics is initialised. */
    ready: boolean;
};

/** The single input verb. The capture autopilot calls it too. */
export const tap = (app: App): void => {
    if (!app.boxBody) {
        return;
    }
    const p = GameConfig.physics;
    const side = () => (Math.random() - 0.5) * 2;
    const impulse = new Vector3(side() * p.tapImpulseSide, p.tapImpulseUp, side() * p.tapImpulseSide);
    const at = app.box.getAbsolutePosition().add(new Vector3(side() * p.tapOffset, 0, side() * p.tapOffset));
    app.boxBody.body.applyImpulse(impulse, at);
};

const createMaterial = (scene: Scene, name: string, hex: string): StandardMaterial => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    return m;
};

const initPhysics = async (app: App): Promise<void> => {
    const cfg = GameConfig;
    const havok = await HavokPhysics({locateFile: () => havokWasmUrl});
    app.scene.enablePhysics(new Vector3(0, -cfg.physics.gravity, 0), new HavokPlugin(true, havok));

    new PhysicsAggregate(app.floor, PhysicsShapeType.BOX, {mass: 0, restitution: cfg.physics.restitution}, app.scene);
    const boxBody = new PhysicsAggregate(
        app.box,
        PhysicsShapeType.BOX,
        {mass: 1, restitution: cfg.physics.restitution},
        app.scene,
    );
    // Let the mesh transform drive the body too, so the respawn below can
    // simply move the mesh.
    boxBody.body.disablePreStep = false;
    app.boxBody = boxBody;
    app.ready = true;
};

const update = (app: App): void => {
    if (app.boxBody && app.box.position.y < GameConfig.box.resetBelowY) {
        app.box.position.set(0, GameConfig.box.spawnHeight, 0);
        app.boxBody.body.setLinearVelocity(Vector3.Zero());
        app.boxBody.body.setAngularVelocity(Vector3.Zero());
    }
    app.scene.render();
};

export const createApp = (args: AppArgs): App => {
    // Recording-friendly overrides, only with ?demo=1. Must run before the
    // scene reads GameConfig.
    applyDemoProfile();
    const cfg = GameConfig;

    const babylon = createBabylonApp({canvas: args.canvas, ratio: args.ratio, maxAspect: cfg.design.maxAspect});
    const scene = new Scene(babylon.engine);
    scene.clearColor = Color3.FromHexString(cfg.colors.background).toColor4(1);

    const camera = new FreeCamera(
        "camera",
        new Vector3(cfg.camera.position.x, cfg.camera.position.y, cfg.camera.position.z),
        scene,
    );
    camera.setTarget(new Vector3(cfg.camera.lookAt.x, cfg.camera.lookAt.y, cfg.camera.lookAt.z));
    camera.fov = (cfg.camera.fovDeg * Math.PI) / 180;

    const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
    hemi.intensity = 0.8;
    const sun = new DirectionalLight("sun", new Vector3(-1, -2, 0.7), scene);
    sun.intensity = 1.2;

    const floor = MeshBuilder.CreateBox(
        "floor",
        {width: cfg.floor.size, height: cfg.floor.thickness, depth: cfg.floor.size},
        scene,
    );
    floor.position.y = -cfg.floor.thickness / 2;
    floor.material = createMaterial(scene, "floorMat", cfg.colors.floor);

    const box = MeshBuilder.CreateBox("box", {size: cfg.box.size}, scene);
    box.position.y = cfg.box.spawnHeight;
    box.material = createMaterial(scene, "boxMat", cfg.colors.box);

    const app: App = {babylon, scene, floor, box, boxBody: null, ready: false};

    args.canvas.addEventListener("pointerdown", () => tap(app));
    listenTapOutsideCanvas(args.canvas, () => tap(app));

    if (import.meta.env.DEV) {
        // Dev-only global for debugging and tools/capture.
        (window as unknown as Record<string, unknown>).__game = {app, tap: () => tap(app)};
    }

    void initPhysics(app);
    runBabylonAppLoop(babylon, () => update(app));
    return app;
};

/** Call with the viewport size in CSS px (src/main.ts does this on resize). */
export const setAppSize = (app: App, width: number, height: number): void => {
    setBabylonAppSize(app.babylon, width, height);
};
