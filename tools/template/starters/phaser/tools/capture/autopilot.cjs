/**
 * Game hooks for tools/capture/capture-video.cjs (GAME-OWNED; this is the
 * version for the template's sample MainScene -- rewrite it for your game).
 *
 * Both functions are serialised by Playwright and run IN THE BROWSER, so they
 * must be self-contained: no Node APIs, no references to anything outside
 * their own body. They talk to the game through the dev global set by
 * MainScene (window.__scene = {state, tap}; rebuilt on every scene restart).
 */
module.exports = {
    // True once the first scene is playable.
    isReady: () => {
        const m = window.__scene;
        return !!(m && m.state.scene.sys.isActive() && m.state.ball.body);
    },

    // Drive the sample: hop whenever the ball drops below a line while falling.
    // skill only changes how late it reacts (noob = falls more often).
    start: ({skill}) => {
        const SK = {
            pro: {line: 0.45, cd: 120},
            normal: {line: 0.6, cd: 180},
            noob: {line: 0.75, cd: 260},
        }[skill] || {line: 0.6, cd: 180};
        let lastTap = 0;
        window.__ap = setInterval(() => {
            const m = window.__scene;
            const s = m && m.state;
            if (!s || !s.ball.body) return;
            const now = performance.now();
            if (s.phase !== "playing") {
                // ready -> start, gameover -> retry (tap enforces its own retry lock).
                if (now - lastTap > 700) {
                    m.tap();
                    lastTap = now;
                }
                return;
            }
            const falling = s.ball.body.velocity.y > 0;
            if (falling && s.ball.y > s.scene.scale.height * SK.line && now - lastTap > SK.cd) {
                m.tap();
                lastTap = now;
            }
        }, 25);
    },
};
