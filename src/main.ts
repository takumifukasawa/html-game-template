import {createApp, setAppSize} from "@/src/scripts/app/App.ts";
import {startFingerTapIndicator} from "@/src/scripts/utilities/fingerTapIndicator.ts";
import {isDev} from "@/src/scripts/utilities/environments.ts";

const wrapperElement = document.getElementById("wrapper")!;
const canvasElement = document.createElement("canvas") as HTMLCanvasElement;
wrapperElement.appendChild(canvasElement);

// Capped at 1.5, and never above the device's own ratio (a 1x screen does not draw 1.5x).
const ratio = Math.min(1.5, window.devicePixelRatio || 1);

const app = createApp({canvas: canvasElement, ratio});

// 開発環境でのみフィンガータップインジケーターを初期化（カーソルの制御もこの中で行う）
if (isDev) {
    startFingerTapIndicator();
}

const update = (_time: number) => {};

const getCurrentRealTime = () => performance.now() / 1000;

const setSize = () => {
    setAppSize(app, window.innerWidth, window.innerHeight);
};

const tick = () => {
    const time = getCurrentRealTime();
    update(time);
    window.requestAnimationFrame(tick);
};

setSize();
window.addEventListener("resize", setSize);
window.requestAnimationFrame(tick);
