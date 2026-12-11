import {Scene, SceneLoader, Ragdoll, Vector3, PhysicsViewer, ShadowGenerator} from "@babylonjs/core";
import {Button} from "@babylonjs/gui";
import {mixamoRagdollConfig} from "./ragdollConfig.ts";
// import { getPhysicsParamsForBone } from "./physicsConfig.ts";

/** public/models/ の glb を読み込み、Mixamo リグ用の設定で Ragdoll を作る。失敗したら null */
export const loadRagdoll = async (scene: Scene, modelPath: string): Promise<Ragdoll | null> => {
    try {
        const result = await SceneLoader.ImportMeshAsync("", "/models/", modelPath, scene);

        const skeleton = result.skeletons[0];
        if (!skeleton) {
            console.error("Skeleton not found");
            return null;
        }

        // アニメーション開始（TPoseモデルのためアニメーションがない可能性）
        if (skeleton.animations && skeleton.animations.length > 0) {
            scene.beginAnimation(skeleton, 0, 10, true, 1.0);
        }

        // デバッグ情報
        console.log(
            "Available meshes:",
            result.meshes.map((m) => m.name),
        );
        console.log(
            "Available transformNodes:",
            result.transformNodes.map((n) => n.name),
        );

        // ルートノードを取得（サンプルと同様の方法で探す）
        const rootNode =
            scene.getTransformNodeByName("RootNode") ||
            scene.getTransformNodeByName("Armature") ||
            result.transformNodes[0] ||
            result.meshes[0];

        console.log("Selected rootNode:", rootNode?.name);

        if (rootNode) {
            rootNode.position = new Vector3(0, 1, 0);
        }

        // Ragdoll作成
        const ragdoll = new Ragdoll(skeleton, rootNode, mixamoRagdollConfig);

        // // 物理パラメーターを適用
        // applyPhysicsParameters(ragdoll);

        return ragdoll;
    } catch (error) {
        console.error("Model loading failed:", error);
        return null;
    }
};

/** 地面以外のメッシュに影を設定 */
export const addRagdollShadowCasters = (scene: Scene, shadowGenerator: ShadowGenerator): void => {
    scene.meshes.forEach((mesh) => {
        if (!mesh.name.includes("ground")) {
            mesh.receiveShadows = true;
            shadowGenerator.addShadowCaster(mesh, true);
        }
    });
};

/** 物理ボディを持つノードをすべて PhysicsViewer に表示 */
export const showPhysicsBodies = (scene: Scene, physicsViewer: PhysicsViewer): void => {
    scene.transformNodes.forEach((node) => {
        if (node.physicsBody) {
            physicsViewer.showBody(node.physicsBody);
        }
    });
};

/**
 * ボタンにラグドール開始と衝撃を割り当てる。
 * getPhysicsViewer はクリック時点の PhysicsViewer（非表示なら null）を返す
 */
export const bindRagdollButtons = (
    scene: Scene,
    ragdoll: Ragdoll,
    buttonRagdoll: Button,
    buttonImpulse: Button,
    getPhysicsViewer: () => PhysicsViewer | null,
): void => {
    buttonRagdoll.onPointerClickObservable.add(() => {
        ragdoll.ragdoll();

        // ラグドール開始後に物理ボディを再検索
        setTimeout(() => {
            const physicsViewer = getPhysicsViewer();
            if (physicsViewer) {
                showPhysicsBodies(scene, physicsViewer);
            }
        }, 100);
    });

    buttonImpulse.onPointerClickObservable.add(() => {
        const aggregate = ragdoll.getAggregate(0);
        if (aggregate && aggregate.body) {
            aggregate.body.applyImpulse(new Vector3(200, 200, 200), Vector3.ZeroReadOnly);
        }
    });
};

// 使用されていないため、一時的にコメントアウト
/*
const applyPhysicsParameters = (ragdoll: Ragdoll): void => {
    // 各ボーンの物理パラメーターを設定
    mixamoRagdollConfig.forEach((config, index) => {
        config.bones.forEach((boneName: string) => {
            const aggregate = ragdoll.getAggregate(index);
            if (aggregate && aggregate.body && aggregate.shape) {
                const physicsParams = getPhysicsParamsForBone(boneName);

                // 質量の設定
                if (physicsParams.mass !== undefined) {
                    aggregate.body.setMassProperties({
                        mass: physicsParams.mass
                    });
                }

                // マテリアル（摩擦と反発係数）の設定
                if (physicsParams.friction !== undefined || physicsParams.restitution !== undefined) {
                    aggregate.shape.material = {
                        friction: physicsParams.friction || 0.5,
                        restitution: physicsParams.restitution || 0.2
                    };
                }

                // 減衰の設定
                if (physicsParams.linearDamping !== undefined) {
                    aggregate.body.setLinearDamping(physicsParams.linearDamping);
                }
                if (physicsParams.angularDamping !== undefined) {
                    aggregate.body.setAngularDamping(physicsParams.angularDamping);
                }
            }
        });
    });
};
*/
