// Cargo run: a one-thumb jungle drive. The tile is a still; opened, the game
// (built from scenes/cargo-run/) loads into the pop-up and tidies up after itself.
const MARKUP = `
<canvas tabindex="-1" role="img" aria-label="A jeep on a jungle track. Drive with your thumb or the arrow keys."></canvas>
<img class="cg__poster" src="/assets/playground/cargo-run-still-sm.webp" alt="">
<p class="cg__wait" role="status">Loading…</p>
<div class="cg__hud">
  <div class="cg__route" data-cg="route" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><i data-cg="dot"></i></div>
  <div class="cg__top">
    <div class="cg__load">
      <div class="cg__crates" data-cg="crates" role="img"></div>
      <div class="cg__meter" data-cg="meter"><span data-cg="meterName">6 crates aboard</span><span class="cg__bar"><b data-cg="meterFill"></b></span></div>
    </div>
    <div class="cg__tools">
      <button type="button" class="cg__ic" data-cg="horn" aria-label="Horn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 5v12c-3-3.5-6-4-10-4H9v-4h2c4 0 7-.5 10-4z"/><circle cx="5.5" cy="11" r="3.5"/><path d="M11 13l1 6"/></svg></button>
      <button type="button" class="cg__ic" data-cg="mute" aria-label="Mute sound" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h3.5L13 19V5L7.5 9z"/><path class="cg__on" d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="cg__off" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg></button>
    </div>
  </div>
  <div class="cg__banner" data-cg="banner" role="status"></div>
  <div class="cg__toast" data-cg="toast" role="status"></div>
  <p class="cg__hint" data-cg="hint"><span class="t-touch">Put your thumb here and push up</span><span class="t-mouse">Arrow keys to drive. Shift to floor it, H for the horn.</span></p>
  <button type="button" class="cg__btn cg__winch" data-cg="winch" hidden>Winch me out</button>
  <div class="cg__pad" data-cg="pad" aria-hidden="true"><b></b><i data-cg="knob"></i></div>
  <div class="cg__finish" data-cg="finish" role="dialog" aria-label="Run complete" hidden>
    <img data-cg="photo" alt="Your jeep at the waterfall" width="960" height="720">
    <div class="cg__result">
      <h2 data-cg="title">Delivered</h2>
      <div class="cg__crates" data-cg="load" role="img"></div>
      <dl class="cg__stats">
        <div><dt>Crates</dt><dd data-cg="score"></dd></div>
        <div><dt>Time</dt><dd data-cg="time"></dd></div>
        <div><dt data-cg="bestName">Your best</dt><dd data-cg="best"></dd></div>
      </dl>
      <div class="cg__row">
        <button type="button" class="cg__btn" data-cg="again">Drive again</button>
        <a class="cg__ic" data-cg="save" download="cargo-run.jpg" aria-label="Save the photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg></a>
        <button type="button" class="cg__ic" data-cg="done" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
    </div>
  </div>
</div>
`;
let styled = null;
const styles = () => styled || (styled = new Promise((ok, no) => {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/assets/playground/toys/cargo-run.css', onload: ok, onerror: no });
  document.head.appendChild(link);
}));

export default function mount(root, api) {
  if (api.mode !== 'play') {
    const img = Object.assign(document.createElement('img'), { src: '/assets/playground/cargo-run-still-sm.webp', alt: '', loading: 'lazy' });
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
    root.appendChild(img);
    return { destroy() { img.remove(); } };
  }
  const stage = document.createElement('div');
  stage.className = 'cg';
  let game = null, gone = false;
  const failed = (text) => { const p = stage.querySelector('.cg__wait'); if (p) p.textContent = text; };
  styles().then(() => {
    if (gone) return;
    stage.innerHTML = MARKUP;
    root.appendChild(stage);
    if (!document.createElement('canvas').getContext('webgl2')) { failed("This browser can't run it"); return; }
    return import('/assets/playground/cargo-run.js')
      .then((m) => (gone ? null : m.mount(stage, { close: () => document.querySelector('.pg-modal__x').click() })))
      .then((g) => { if (gone) { if (g) g.destroy(); } else game = g; });
  }).catch((e) => { console.error(e); failed("Couldn't load. Close and try again"); });
  return { destroy() { gone = true; if (game) game.destroy(); stage.remove(); } };
}
