import Phaser from "phaser";
import {createLocalStore, getStoredNumber, setStoredNumber, type LocalStore} from "@/src/scripts/core/localStore.ts";
import {listenTapOutsideCanvas} from "@/src/scripts/core/globalTap.ts";
import {GameConfig} from "./GameConfig.ts";

type Phase = "ready" | "playing" | "gameover";

const BALL_TEXTURE = "ball";

/**
 * Sample scene -- replace it with the real game.
 *
 * A ball falls under gravity and ping-pongs between the side walls; tap
 * anywhere to hop. Falling off the bottom is game over; score = seconds
 * survived. It exists to show the template wiring in one place:
 *  - values come from GameConfig and scale with the screen height
 *  - the best score persists through core/localStore
 *  - taps on the letterbox bars outside the canvas also count
 *  - resize is handled
 *  - in dev, window.__scene = {state, tap} so tools/capture/autopilot.cjs
 *    can drive the game through the same code path as a real tap.
 *
 * The scene is a Phaser scene config object (no Phaser.Scene subclass); all
 * per-run state lives in a MainState that create() builds again on restart.
 */
export type MainState = {
    readonly scene: Phaser.Scene;
    readonly store: LocalStore;
    readonly scaleFactor: number;
    readonly ball: Phaser.Physics.Matter.Image;
    readonly wallGraphics: Phaser.GameObjects.Graphics;
    readonly scoreText: Phaser.GameObjects.Text;
    readonly bestText: Phaser.GameObjects.Text;
    readonly hintText: Phaser.GameObjects.Text;
    phase: Phase;
    walls: MatterJS.BodyType[];
    lastWidth: number;
    lastHeight: number;
    score: number;
    best: number;
    startedAt: number;
    gameOverAt: number;
};

const ballRadius = (scaleFactor: number): number => GameConfig.ball.radius * scaleFactor;

const createBallTexture = (scene: Phaser.Scene, scaleFactor: number): void => {
    if (scene.textures.exists(BALL_TEXTURE)) {
        scene.textures.remove(BALL_TEXTURE);
    }
    const r = Math.ceil(ballRadius(scaleFactor));
    const g = scene.make.graphics({x: 0, y: 0}, false);
    g.fillStyle(GameConfig.colors.ball, 1);
    g.fillCircle(r, r, r);
    g.generateTexture(BALL_TEXTURE, r * 2, r * 2);
    g.destroy();
};

const createBall = (scene: Phaser.Scene, scaleFactor: number): Phaser.Physics.Matter.Image => {
    const {width, height} = scene.scale;
    const ball = scene.matter.add.image(
        width * GameConfig.ball.spawnXRatio,
        height * GameConfig.ball.spawnYRatio,
        BALL_TEXTURE,
    );
    ball.setCircle(ballRadius(scaleFactor));
    ball.setBounce(GameConfig.physics.restitution);
    ball.setFriction(0, 0, 0);
    ball.setStatic(true);
    return ball;
};

/** Removes `oldWalls`, adds walls for the current size and redraws them. Returns the new walls. */
const buildWalls = (
    scene: Phaser.Scene,
    graphics: Phaser.GameObjects.Graphics,
    oldWalls: MatterJS.BodyType[],
    scaleFactor: number,
): MatterJS.BodyType[] => {
    const {width, height} = scene.scale;
    const t = GameConfig.physics.wallThickness * scaleFactor;
    if (oldWalls.length > 0) {
        scene.matter.world.remove(oldWalls);
    }
    const options = {
        isStatic: true,
        restitution: GameConfig.physics.restitution,
        friction: 0,
        frictionStatic: 0,
    };
    const walls = [
        scene.matter.add.rectangle(-t / 2, height / 2, t, height * 4, options), // left
        scene.matter.add.rectangle(width + t / 2, height / 2, t, height * 4, options), // right
        scene.matter.add.rectangle(width / 2, -t / 2, width * 4, t, options), // ceiling
    ];

    graphics.clear();
    graphics.lineStyle(4 * scaleFactor, GameConfig.colors.wall, 1);
    graphics.lineBetween(2, 0, 2, height);
    graphics.lineBetween(width - 2, 0, width - 2, height);
    return walls;
};

const createHud = (scene: Phaser.Scene, scaleFactor: number, best: number) => {
    const {width, height} = scene.scale;
    const s = scaleFactor;
    const style = (px: number, color: string): Phaser.Types.GameObjects.Text.TextStyle => ({
        fontFamily: GameConfig.ui.fontFamily,
        fontSize: `${Math.round(px * s)}px`,
        color,
        align: "center",
    });
    const bestText = scene.add
        .text(width / 2, 20 * s, `BEST ${best}`, style(28, GameConfig.colors.hint))
        .setOrigin(0.5, 0)
        .setVisible(GameConfig.ui.showBest);
    const scoreText = scene.add.text(width / 2, 60 * s, "0", style(72, GameConfig.colors.text)).setOrigin(0.5, 0);
    const hintText = scene.add
        .text(width / 2, height * 0.78, "TAP TO START", style(40, GameConfig.colors.hint))
        .setOrigin(0.5);
    return {bestText, scoreText, hintText};
};

/** The single input verb. The capture autopilot calls it too. */
export const tap = (st: MainState): void => {
    const s = st.scaleFactor;
    switch (st.phase) {
        case "ready":
            st.phase = "playing";
            st.startedAt = st.scene.time.now;
            st.hintText.setVisible(false);
            st.ball.setStatic(false);
            st.ball.setVelocity(GameConfig.physics.horizontalSpeed * s, -GameConfig.physics.jumpVelocity * s);
            break;
        case "playing":
            // Overwrite vy only; vx keeps the wall-to-wall bounce going.
            st.ball.setVelocityY(-GameConfig.physics.jumpVelocity * s);
            break;
        case "gameover":
            if (st.scene.time.now - st.gameOverAt > GameConfig.flow.retryLockMs) {
                st.scene.scene.restart();
            }
            break;
    }
};

const gameOver = (st: MainState): void => {
    st.phase = "gameover";
    st.gameOverAt = st.scene.time.now;
    st.ball.setStatic(true);
    if (st.score > st.best) {
        st.best = st.score;
        setStoredNumber(st.store, "best", st.best);
        st.bestText.setText(`BEST ${st.best}`);
    }
    st.hintText.setText(`SCORE ${st.score}\nTAP TO RETRY`).setVisible(true);
};

const resize = (st: MainState): void => {
    const {width, height} = st.scene.scale;
    // scale.refresh() re-emits RESIZE with the same size; only real changes matter.
    if (width === st.lastWidth && height === st.lastHeight) {
        return;
    }
    st.lastWidth = width;
    st.lastHeight = height;
    if (st.phase === "ready") {
        // Nothing is in motion yet: rebuild everything for the new size.
        st.scene.scene.restart();
        return;
    }
    const s = st.scaleFactor;
    st.walls = buildWalls(st.scene, st.wallGraphics, st.walls, s);
    const r = ballRadius(s);
    st.ball.setPosition(Phaser.Math.Clamp(st.ball.x, r, width - r), Math.min(st.ball.y, height * 0.9));
    st.bestText.setPosition(width / 2, 20 * s);
    st.scoreText.setPosition(width / 2, 60 * s);
    st.hintText.setPosition(width / 2, height * 0.78);
};

const create = (scene: Phaser.Scene): MainState => {
    const {width, height} = scene.scale;
    const scaleFactor = height / GameConfig.design.refHeight;
    const store = createLocalStore(GameConfig.save.namespace);
    const best = getStoredNumber(store, "best", 0);

    scene.matter.world.setGravity(0, GameConfig.physics.gravityY * scaleFactor);

    createBallTexture(scene, scaleFactor);
    const wallGraphics = scene.add.graphics();
    const walls = buildWalls(scene, wallGraphics, [], scaleFactor);
    const ball = createBall(scene, scaleFactor);
    const {bestText, scoreText, hintText} = createHud(scene, scaleFactor, best);

    const st: MainState = {
        scene,
        store,
        scaleFactor,
        ball,
        wallGraphics,
        scoreText,
        bestText,
        hintText,
        phase: "ready",
        walls,
        lastWidth: width,
        lastHeight: height,
        score: 0,
        best,
        startedAt: 0,
        gameOverAt: 0,
    };

    const onTap = () => tap(st);
    const onResize = () => resize(st);
    scene.input.on("pointerdown", onTap);
    const disposeGlobalTap = listenTapOutsideCanvas(scene.game.canvas, onTap);
    scene.scale.on("resize", onResize);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        // Game objects and bodies are destroyed by the scene shutdown
        // itself; only detach the global listeners here.
        scene.scale.off("resize", onResize);
        disposeGlobalTap();
    });

    if (import.meta.env.DEV) {
        // Dev-only global for tools/capture (rebuilt on every restart).
        (window as unknown as Record<string, unknown>).__scene = {state: st, tap: onTap};
    }
    return st;
};

const update = (st: MainState): void => {
    if (st.phase !== "playing") {
        return;
    }
    st.score = Math.floor((st.scene.time.now - st.startedAt) / 1000);
    st.scoreText.setText(String(st.score));
    if (st.ball.y - ballRadius(st.scaleFactor) > st.scene.scale.height) {
        gameOver(st);
    }
};

/** Phaser scene config for the sample scene: pass it in the game config's `scene` list. */
export const createMainScene = (): Phaser.Types.Scenes.CreateSceneFromObjectConfig & {key: string} => {
    let st: MainState | null = null;
    return {
        key: "MainScene",
        create(this: Phaser.Scene) {
            st = create(this);
        },
        update() {
            if (st) {
                update(st);
            }
        },
    };
};
