# knowledge — ゲームに依存しない知見

テンプレートから作るどのゲームでも効く、技術的な知見と落とし穴。ゲーム固有の名前・値・素材は書かない（ゲーム固有のことは各ゲームの docs に書く）。

Web Audio の音切れ（Android Chrome のぶつぶつなど）と、three.js の描画を低スペック端末向けに軽くする設定は、skill `mobile-audio-render`（[agent-skills](https://github.com/takumifukasawa/agent-skills) の `gamedev/`）にある。調べる手順、知見（`references/`）、記録の道具とテストページ（`scripts/`）が入っている。

| 文書 | 内容 |
|---|---|
| [three-bloom-flicker.md](three-bloom-flicker.md) | three.js の UnrealBloomPass が細い光の周りでチカチカする原因と対策、効いたかの測り方。対策のコードは `src/scripts/core/three/stableBloom.ts` |
| [three-shader-pitfalls.md](three-shader-pitfalls.md) | シェーダーと描画の落とし穴: uniform 名の衝突、折り返しの継ぎ目、`pow` の負の引数、細すぎる点や線のちらつき |
