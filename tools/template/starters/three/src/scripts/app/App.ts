import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import type {RigidBody, World} from "@dimforge/rapier3d-compat";
import {createThreeApp, setThreeAppSize, startThreeAppLoop, type ThreeApp} from "@/src/scripts/core/three/threeApp.ts";
import {addResizeListener} from "@/src/scripts/core/resizeListeners.ts";
import {listenTapOutsideCanvas} from "@/src/scripts/core/globalTap.ts";
import {applyDemoProfile} from "./DemoProfile.ts";
import {GameConfig} from "./GameConfig.ts";

export type AppArgs = {
    canvas: HTMLCanvasElement;
    ratio: number;
};

/**
 * Sample application root (three.js + Rapier) -- replace it with the real game.
 *
 * A box drops onto a floor under Rapier gravity; tap anywhere to pop it up.
 * It exists to show the template wiring in one place:
 *  - the renderer/sizing comes from core/three/threeApp (canvas from src/main.ts)
 *  - Rapier is initialised asynchronously and stepped with a fixed timestep
 *  - values come from GameConfig; `?demo=1` overrides come from DemoProfile
 *  - taps on the letterbox bars outside the canvas also count
 *  - in dev, window.__game = {app, tap} so tools/capture/autopilot.cjs can
 *    drive the game through the same code path as a real tap
 */
export type App = {
    readonly three: ThreeApp;
    readonly scene: THREE.Scene;
    readonly camera: THREE.PerspectiveCamera;
    readonly box: THREE.Mesh;
    world: World | null;
    boxBody: RigidBody | null;
    accumulator: number;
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
    app.boxBody.applyImpulse({x: side() * p.tapImpulseSide, y: p.tapImpulseUp, z: side() * p.tapImpulseSide}, true);
    app.boxBody.applyTorqueImpulse({x: side() * p.tapTorque, y: side() * p.tapTorque, z: side() * p.tapTorque}, true);
};

const initPhysics = async (app: App): Promise<void> => {
    // rapier3d-compat embeds its wasm, so no bundler config is needed.
    await RAPIER.init();
    const cfg = GameConfig;
    const world = new RAPIER.World({x: 0, y: -cfg.physics.gravity, z: 0});
    world.timestep = cfg.physics.timestep;

    world.createCollider(
        RAPIER.ColliderDesc.cuboid(cfg.floor.size / 2, cfg.floor.thickness / 2, cfg.floor.size / 2)
            .setTranslation(0, -cfg.floor.thickness / 2, 0)
            .setRestitution(cfg.physics.restitution),
    );

    const half = cfg.box.size / 2;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, cfg.box.spawnHeight, 0));
    world.createCollider(RAPIER.ColliderDesc.cuboid(half, half, half).setRestitution(cfg.physics.restitution), body);

    app.world = world;
    app.boxBody = body;
    app.ready = true;
};

const update = (app: App, dt: number): void => {
    const {world, boxBody} = app;
    if (world && boxBody) {
        // Fixed timestep: the same number of physics steps per second on every device.
        app.accumulator += dt;
        while (app.accumulator >= world.timestep) {
            world.step();
            app.accumulator -= world.timestep;
        }
        const p = boxBody.translation();
        const q = boxBody.rotation();
        app.box.position.set(p.x, p.y, p.z);
        app.box.quaternion.set(q.x, q.y, q.z, q.w);
        if (p.y < GameConfig.box.resetBelowY) {
            boxBody.setTranslation({x: 0, y: GameConfig.box.spawnHeight, z: 0}, true);
            boxBody.setLinvel({x: 0, y: 0, z: 0}, true);
            boxBody.setAngvel({x: 0, y: 0, z: 0}, true);
        }
    }
    app.three.renderer.render(app.scene, app.camera);
};

export const createApp = (args: AppArgs): App => {
    // Recording-friendly overrides, only with ?demo=1. Must run before the
    // scene reads GameConfig.
    applyDemoProfile();
    const cfg = GameConfig;

    const three = createThreeApp({canvas: args.canvas, ratio: args.ratio, maxAspect: cfg.design.maxAspect});
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(cfg.colors.background);

    const camera = new THREE.PerspectiveCamera(cfg.camera.fovDeg, 1, 0.1, 100);
    camera.position.set(cfg.camera.position.x, cfg.camera.position.y, cfg.camera.position.z);
    camera.lookAt(cfg.camera.lookAt.x, cfg.camera.lookAt.y, cfg.camera.lookAt.z);
    addResizeListener(three, (width, height) => {
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    });

    scene.add(new THREE.HemisphereLight(cfg.colors.skyLight, cfg.colors.groundLight, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(3, 6, 2);
    scene.add(sun);

    const floor = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.floor.size, cfg.floor.thickness, cfg.floor.size),
        new THREE.MeshStandardMaterial({color: cfg.colors.floor}),
    );
    floor.position.y = -cfg.floor.thickness / 2;
    scene.add(floor);

    const box = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.box.size, cfg.box.size, cfg.box.size),
        new THREE.MeshStandardMaterial({color: cfg.colors.box}),
    );
    box.position.y = cfg.box.spawnHeight;
    scene.add(box);

    const app: App = {three, scene, camera, box, world: null, boxBody: null, accumulator: 0, ready: false};

    args.canvas.addEventListener("pointerdown", () => tap(app));
    listenTapOutsideCanvas(args.canvas, () => tap(app));

    if (import.meta.env.DEV) {
        // Dev-only global for debugging and tools/capture.
        (window as unknown as Record<string, unknown>).__game = {app, tap: () => tap(app)};
    }

    void initPhysics(app);
    startThreeAppLoop(three, (_time, dt) => update(app, dt));
    return app;
};

/** Call with the viewport size in CSS px (src/main.ts does this on resize). */
export const setAppSize = (app: App, width: number, height: number): void => {
    setThreeAppSize(app.three, width, height);
};
