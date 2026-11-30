// src/viewport.js

// iPhone ではキーボードを出しても画面の高さが変わらないため、
// 実際に見えている範囲（visualViewport）に合わせて画面の高さと位置を設定する。
export function fitToVisualViewport() {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const update = () => {
    // ピンチ操作で拡大している間は追従しない。
    if (viewport.scale > 1.01) return;
    const style = document.documentElement.style;
    style.setProperty("--app-height", `${viewport.height}px`);
    style.setProperty("--app-top", `${viewport.offsetTop}px`);
  };

  viewport.addEventListener("resize", update);
  viewport.addEventListener("scroll", update);
  update();
}
