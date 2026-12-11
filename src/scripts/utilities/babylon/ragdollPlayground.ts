import {
    Engine,
    Scene,
    HemisphericLight,
    DirectionalLight,
    Vector3,
    ArcRotateCamera,
    Color3,
    MeshBuilder,
    ShadowGenerator,
    PhysicsViewer,
    PhysicsAggregate,
    PhysicsShapeType,
    HavokPlugin,
} from "@babylonjs/core";
import "@babylonjs/loaders";
import HavokPhysics from "@babylonjs/havok";
import {AdvancedDynamicTexture, Button, Control} from "@babylonjs/gui";
import {
    addRagdollShadowCasters,
    bindRagdollButtons,
    loadRagdoll,
    showPhysicsBodies,
} from "@/src/scripts/utilities/babylon/ragdollLoader.ts";

export type RagdollPlaygroundArgs = {
    canvas: HTMLCanvasElement;
    ratio: number;
};

/** Mixamo リグのラグドールを Havok で試す画面。App の代わりに使う */
export type RagdollPlayground = {
    readonly canvas: HTMLCanvasElement;
    readonly ratio: number;
    readonly engine: Engine;
    readonly scene: Scene;
    readonly camera: ArcRotateCamera;
    readonly shadowGenerator: ShadowGenerator;
    havokPlugin: HavokPlugin | null;
    physicsViewer: PhysicsViewer | null;
    isWireframeVisible: boolean;
};

const createButton = (id: string, text: string, top: string): Button => {
    const button = Button.CreateSimpleButton(id, text);
    button.width = "150px";
    button.height = "50px";
    button.color = "white";
    button.background = "green";
    button.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
    button.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
    button.top = top;
    button.left = "-10px";
    return button;
};

const toggleWireframe = (pg: RagdollPlayground): void => {
    pg.isWireframeVisible = !pg.isWireframeVisible;

    // 表示中の PhysicsViewer は作り直す
    pg.physicsViewer?.dispose();
    pg.physicsViewer = null;

    if (pg.isWireframeVisible) {
        pg.physicsViewer = new PhysicsViewer();
        showPhysicsBodies(pg.scene, pg.physicsViewer);
    }
};

const setupGUI = (pg: RagdollPlayground): {buttonRagdoll: Button; buttonImpulse: Button} => {
    const advancedTexture = AdvancedDynamicTexture.CreateFullscreenUI("button", true, pg.scene);

    const buttonRagdoll = createButton("buttonRagdoll", "Ragdoll on", "10px");
    advancedTexture.addControl(buttonRagdoll);

    const buttonImpulse = createButton("buttonImpulse", "Impulse", "80px");
    advancedTexture.addControl(buttonImpulse);

    const buttonWireframe = createButton("buttonWireframe", "Wireframe OFF", "150px");
    advancedTexture.addControl(buttonWireframe);

    buttonWireframe.onPointerClickObservable.add(() => {
        toggleWireframe(pg);
        buttonWireframe.textBlock!.text = pg.isWireframeVisible ? "Wireframe ON" : "Wireframe OFF";
        buttonWireframe.background = pg.isWireframeVisible ? "red" : "green";
    });

    return {buttonRagdoll, buttonImpulse};
};

const loadModel = async (pg: RagdollPlayground, buttonRagdoll: Button, buttonImpulse: Button): Promise<void> => {
    // Mixamo リグの glb を public/models/ に置き、ファイル名をここに書く
    const ragdoll = await loadRagdoll(pg.scene, "Character.glb");

    if (!ragdoll) {
        console.error("Failed to load ragdoll");
        return;
    }

    addRagdollShadowCasters(pg.scene, pg.shadowGenerator);

    // ボタンイベントはモデル読み込み後に設定
    bindRagdollButtons(pg.scene, ragdoll, buttonRagdoll, buttonImpulse, () => pg.physicsViewer);
};

const setupScene = (pg: RagdollPlayground): void => {
    // 地面
    const ground = MeshBuilder.CreateGround("ground", {width: 10, height: 10}, pg.scene);
    const groundAggregate = new PhysicsAggregate(ground, PhysicsShapeType.BOX, {mass: 0}, pg.scene);

    // 地面の物理設定（GameConfigから読み込み予定）
    if (groundAggregate.shape) {
        groundAggregate.shape.material = {
            friction: 0.8,
            restitution: 0.1,
        };
    }

    // 環境設定
    const helper = pg.scene.createDefaultEnvironment({enableGroundShadow: true});
    if (helper) {
        helper.setMainColor(Color3.Gray());
        helper.ground!.position.y += 0.01;
    }

    const {buttonRagdoll, buttonImpulse} = setupGUI(pg);
    void loadModel(pg, buttonRagdoll, buttonImpulse);
};

const initPhysics = async (pg: RagdollPlayground): Promise<void> => {
    const havok = await HavokPhysics({
        locateFile: () => "/HavokPhysics.wasm",
    });
    pg.havokPlugin = new HavokPlugin(true, havok);
    pg.scene.enablePhysics(new Vector3(0, -9.8, 0), pg.havokPlugin);

    setupScene(pg);
};

export const createRagdollPlayground = (args: RagdollPlaygroundArgs): RagdollPlayground => {
    const {canvas, ratio} = args;
    const engine = new Engine(canvas, true, {
        preserveDrawingBuffer: true,
        stencil: true,
    });

    const scene = new Scene(engine);
    scene.useRightHandedSystem = true;

    // カメラ設定（サンプルと同じ）
    const camera = new ArcRotateCamera("camera1", 1.1, 1.4, 5, new Vector3(0, 1, 0), scene);
    camera.attachControl(canvas, true);

    // ライト設定
    const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene);
    light.intensity = 0.7;

    const light2 = new DirectionalLight("dir01", new Vector3(-1, -0.5, -1.0), scene);
    light2.position = new Vector3(3, 6, 4);

    // 影
    const shadowGenerator = new ShadowGenerator(1024, light2);
    shadowGenerator.useBlurExponentialShadowMap = true;
    shadowGenerator.blurKernel = 32;

    const pg: RagdollPlayground = {
        canvas,
        ratio,
        engine,
        scene,
        camera,
        shadowGenerator,
        havokPlugin: null,
        physicsViewer: null,
        isWireframeVisible: false,
    };

    void initPhysics(pg);

    // Babylon.jsの標準レンダリングループを開始
    // 物理エンジンの更新はこちらで行われる
    engine.runRenderLoop(() => scene.render());

    return pg;
};

/** Call with the viewport size in CSS px. */
export const setRagdollPlaygroundSize = (pg: RagdollPlayground, width: number, height: number): void => {
    pg.canvas.width = width * pg.ratio;
    pg.canvas.height = height * pg.ratio;
    pg.canvas.style.width = `${width}px`;
    pg.canvas.style.height = `${height}px`;
    pg.engine.resize();
};
