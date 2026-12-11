import {isDev} from "@/src/scripts/utilities/environments.ts";
import fingerTap1 from "@/src/assets/utilities/images/FingerTap1.png";
import fingerTap2 from "@/src/assets/utilities/images/FingerTap2.png";

const transformValue = "translate(-15%, -25%) scale(1.2)";
const opacityValue = "0.7";

const STYLE = `
    #finger-tap-indicator {
        position: fixed;
        width: 48px;
        height: 48px;
        background-size: contain;
        background-repeat: no-repeat;
        background-position: center;
        pointer-events: none;
        z-index: 99999;
        opacity: ${opacityValue};
        transition: opacity 0.1s ease-out;
        transform: ${transformValue};
    }

    #finger-tap-indicator.visible {
        display: block;
    }

    #finger-tap-indicator.show {
        opacity: ${opacityValue};
    }

    #finger-tap-indicator.pressed {
        transform: ${transformValue};
    }
`;

/** canvas がある場合、その上でカーソルを制御 */
const updateCursorVisibility = (enabled: boolean): void => {
    const canvas = document.querySelector("canvas");
    if (canvas) {
        canvas.style.cursor = enabled ? "none" : "auto";
    }
};

/**
 * 開発環境でタップ/クリック位置を視覚的に表示するインジケーター
 * Hキーで表示/非表示をトグル可能。本番環境では何もしない
 *
 * @returns インジケーターを破棄する関数
 */
export const startFingerTapIndicator = (): (() => void) => {
    if (!isDev) {
        return () => {};
    }

    let enabled = false;
    let isPressed = false;
    let hideTimeout: number | null = null;

    const element = document.createElement("div");
    element.id = "finger-tap-indicator";
    element.style.backgroundImage = `url(${fingerTap1})`;
    // 初期状態で非表示
    element.style.display = "none";
    document.body.appendChild(element);

    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.appendChild(style);

    const updatePosition = (x: number, y: number): void => {
        element.style.left = `${x}px`;
        element.style.top = `${y}px`;
    };

    const show = (): void => {
        if (hideTimeout) {
            clearTimeout(hideTimeout);
            hideTimeout = null;
        }
        element.classList.add("visible");
        // 少し遅延してからフェードイン
        requestAnimationFrame(() => element.classList.add("show"));
    };

    const hide = (): void => {
        element.classList.remove("show");
        // トランジション完了後に非表示
        setTimeout(() => element.classList.remove("visible"), 100);
    };

    const press = (x: number, y: number): void => {
        isPressed = true;
        element.style.backgroundImage = `url(${fingerTap2})`;
        element.classList.add("pressed");
        updatePosition(x, y);
        show();
    };

    const release = (): void => {
        isPressed = false;
        element.style.backgroundImage = `url(${fingerTap1})`;
        element.classList.remove("pressed");
    };

    const toggle = (): void => {
        enabled = !enabled;
        if (enabled) {
            element.style.display = "block";
            element.classList.add("visible", "show");
        } else {
            // 即座に非表示
            element.style.display = "none";
            element.classList.remove("visible", "show");
        }
        updateCursorVisibility(enabled);
        console.log(`FingerTapIndicator: ${enabled ? "enabled" : "disabled"}`);
    };

    const onMouseDown = (event: MouseEvent): void => {
        if (enabled) {
            press(event.clientX, event.clientY);
        }
    };
    // カーソル代替なので離しても非表示にしない
    const onMouseUp = (): void => {
        if (enabled) {
            release();
        }
    };
    // 常に位置を更新（押下状態に関係なく）
    const onMouseMove = (event: MouseEvent): void => {
        if (enabled) {
            updatePosition(event.clientX, event.clientY);
        }
    };
    const onTouchStart = (event: TouchEvent): void => {
        if (enabled && event.touches.length > 0) {
            press(event.touches[0].clientX, event.touches[0].clientY);
        }
    };
    // タッチデバイスでは非表示にする
    const onTouchEnd = (): void => {
        if (enabled) {
            release();
            hideTimeout = window.setTimeout(hide, 100);
        }
    };
    const onTouchMove = (event: TouchEvent): void => {
        if (enabled && isPressed && event.touches.length > 0) {
            updatePosition(event.touches[0].clientX, event.touches[0].clientY);
        }
    };
    // Hキーでトグル
    const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === "h" || event.key === "H") {
            toggle();
        }
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("touchstart", onTouchStart, {passive: false});
    document.addEventListener("touchend", onTouchEnd);
    document.addEventListener("touchmove", onTouchMove, {passive: false});
    document.addEventListener("keydown", onKeyDown);

    // 初期状態でカーソルを表示
    updateCursorVisibility(enabled);

    // ゲーム側が canvas の style を書き換えても、有効な間はカーソルを消したままにする
    const canvas = document.querySelector("canvas");
    const canvasObserver = canvas
        ? new MutationObserver((mutations) => {
              for (const mutation of mutations) {
                  if (mutation.attributeName === "style" && enabled && canvas.style.cursor !== "none") {
                      canvas.style.cursor = "none";
                  }
              }
          })
        : null;
    if (canvas && canvasObserver) {
        canvasObserver.observe(canvas, {attributes: true, attributeFilter: ["style"]});
    }

    return () => {
        if (hideTimeout) {
            clearTimeout(hideTimeout);
        }
        canvasObserver?.disconnect();
        document.removeEventListener("mousedown", onMouseDown);
        document.removeEventListener("mouseup", onMouseUp);
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("touchstart", onTouchStart);
        document.removeEventListener("touchend", onTouchEnd);
        document.removeEventListener("touchmove", onTouchMove);
        document.removeEventListener("keydown", onKeyDown);
        element.remove();
        style.remove();
    };
};
