// Page loader — a little Figma scene for the home page. On the site's own light
// background the name is typed into a text box, a cursor grabs the frame (blue
// selection outline + handles), drags it to the centre — two red lines measure
// the gap to the left and top canvas edges on the way; once it is centred the
// numbers go and two more lines complete the cross to the right and bottom —
// then resizes it from the corner while the badge under it counts
// 0% → 100%. Then the selection grows out to the edges of the screen — as if the
// whole page were the selected frame — and the loader fades into the page.
//
// Everything lives in this one file (markup + styles + logic).
// TO REMOVE: delete the <script src="js/home/loader.js"> line at the top of <body>
// in index.html, then delete this file. Nothing else depends on it.
(function () {
    // ── Extras ──────────────────────────────────────────────────────────
    // Four add-ons, each with its own switch. Set one to false to turn just that
    // one off; set ALL FOUR to false to get the earlier loader back exactly
    // (frame appears, drag, snap, resize, plain fade).
    var TYPE_IN        = true;  // the name is typed into the frame before it is dragged
    var PROGRESS_BADGE = true;  // the blue badge shows 0% → 100% instead of the frame size
    var EXPAND_EXIT    = true;  // the selection grows to the screen edges before the fade
    var DISTANCES      = true;  // red measuring lines (with px numbers) while dragging, full cross once centred

    // ── Settings ────────────────────────────────────────────────────────
    var TEXT        = "Hi, I'm Mourya.";  // the text inside the dragged frame
    var FRAME_NAME  = 'Hello';            // small label above the selection
    var PAGE_NAME   = 'Home';             // label once the selection has grown to the page (EXPAND_EXIT)
    var CURSOR_NAME = 'Mourya';           // name tag on the cursor doing the dragging
    var GUEST_NAME  = 'You';              // name tag on the second, idle cursor
    var HOLD_MS     = 450;    // pause on the finished scene before it leaves
    var QUICK_MS    = 900;    // how long the quick version stays up
    var MAX_WAIT_MS = 9000;   // safety net: never keep the visitor longer than this
    // The full intro plays on the first visit and on every refresh. Coming back to the
    // home page later in the same visit (e.g. from a project page, or with Back):
    //   'skip'  — no loader at all, the page just opens
    //   'quick' — a ~1s version showing the finished scene
    //   'full'  — the full intro every time
    var ON_RETURN = 'skip';

    // Scene timeline (ms from the moment the loader appears)
    var T_TYPE0  = 150;   // typing starts            (TYPE_IN only)
    var T_TYPE1  = 1000;  // typing ends              (TYPE_IN only)
    var T_MOVE   = 300;   // cursor starts moving toward the frame
    var T_GRAB   = 900;   // cursor clicks the frame — drag starts
    var T_DROP   = 2050;  // frame reaches the centre and is released
    var T_CORNER = 2350;  // cursor has moved to the bottom-right handle — resize starts
    var T_RESIZE = 2950;  // resize ends
    var T_END    = 3300;  // cursor has let go — scene is finished
    if (TYPE_IN) {        // make room for the typing, tighten the rest a little
        T_MOVE = 650; T_GRAB = 1250; T_DROP = 2300; T_CORNER = 2550; T_RESIZE = 3100; T_END = 3400;
    }
    var T_SELECT = TYPE_IN ? T_TYPE1 + 180 : T_GRAB; // selection handles appear
    var GROW     = 0.18;  // how much the frame grows while resizing (0.18 = 18%)

    var root = document.documentElement;
    var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    // First visit / refresh, or coming back?
    var returning = false;
    try {
        var nav = performance.getEntriesByType('navigation')[0];
        var isReload = nav && nav.type === 'reload';
        returning = !!sessionStorage.getItem('pl-seen') && !isReload;
        sessionStorage.setItem('pl-seen', '1');
    } catch (e) { /* storage blocked — just play the full intro */ }
    if (returning && ON_RETURN === 'skip') return; // no loader: nothing is added to the page
    var quick = returning && ON_RETURN === 'quick';
    var staticScene = quick || reduceMotion; // skip the typing + drag — show the finished scene
    var sceneMs = staticScene ? QUICK_MS : T_END;
    if (staticScene) HOLD_MS = 150;
    var expandExit = EXPAND_EXIT && !reduceMotion;

    // ── Styles ──────────────────────────────────────────────────────────
    var EASE = 'cubic-bezier(.76, 0, .24, 1)';
    var BLUE = '#0D99FF';   // Figma selection blue
    var RED  = '#F24822';   // Figma smart-guide red
    var style = document.createElement('style');
    style.textContent = [
        'html.is-loading { overflow: hidden; }',
        '#page-loader {',
        '  position: fixed; inset: 0; z-index: 100000; overflow: hidden;',
        '  box-sizing: border-box; color: var(--text, #2f2f2f);',
        '  font-family: "Inter", system-ui, -apple-system, sans-serif;',
        '  -webkit-user-select: none; user-select: none;',
        '}',
        '#page-loader * { box-sizing: border-box; }',
        // the background (site white + faint dot grid) is its own layer, so it can
        // fade away while the selection outline stays on screen
        '#page-loader::before {',
        '  content: ""; position: absolute; inset: 0;',
        '  background-color: var(--bg, #fff);',
        '  background-image: radial-gradient(rgba(0, 0, 0, .1) 1px, transparent 1.5px);',
        '  background-size: 28px 28px; background-position: center;',
        '  transition: opacity .55s ease;',
        '}',
        '#page-loader .pl-stage {',
        '  position: absolute; inset: 0; pointer-events: none;',
        '  transition: opacity .45s ease, transform .6s ' + EASE + ';',
        '}',

        // plain exit (EXPAND_EXIT off): the scene drifts up, everything fades
        '#page-loader.is-leaving { opacity: 0; pointer-events: none; transition: opacity .5s ease .25s; }',
        '#page-loader.is-leaving .pl-stage { opacity: 0; transform: translateY(-40px); }',

        // expanding exit: selection grows to the screen edges → background fades
        // (page shows inside the frame) → the outline fades
        '#page-loader.is-expanding { pointer-events: none; }',
        '#page-loader.is-expanding .pl-frame { background: transparent; }',
        '#page-loader.is-expanding .pl-text, #page-loader.is-expanding .pl-cursor,',
        '#page-loader.is-expanding .pl-dist {',
        '  opacity: 0; transition: opacity .3s ease;',
        '}',
        '#page-loader.is-expanding .pl-sel {',
        '  transition: left .8s ' + EASE + ', top .8s ' + EASE + ', right .8s ' + EASE + ', bottom .8s ' + EASE + ';',
        '}',
        // the label and badge slide from outside the frame to just inside it, so the
        // frame can sit close to the screen edges
        '#page-loader.is-expanding .pl-name {',
        '  transform: translate(9px, calc(100% + 15px)); transition: transform .8s ' + EASE + ';',
        '}',
        '#page-loader.is-expanding .pl-size {',
        '  transform: translate(-50%, calc(-100% - 18px)); transition: transform .8s ' + EASE + ';',
        '}',
        '#page-loader.is-reveal::before { opacity: 0; }',
        '#page-loader.is-fading { opacity: 0; transition: opacity .4s ease; }',

        // the frame: centred, then offset with --dx / --dy while it is dragged
        '#page-loader .pl-frame {',
        '  position: absolute; left: 50%; top: 50%; z-index: 1;',
        '  background: var(--bg, #fff);', // so the guides pass behind the text
        '  transform: translate(calc(-50% + var(--dx, 0px)), calc(-50% + var(--dy, 0px)));',
        '  padding: .12em .22em; white-space: pre;',
        '  font-size: calc(clamp(30px, 6.2vw, 88px) * var(--s, 1)); font-weight: 700;',
        '  line-height: 1.1; letter-spacing: -.035em;',
        '}',
        '#page-loader .pl-rest { visibility: hidden; }', // not typed yet — only keeps the frame's size
        // selection: blue outline, four corner handles, name label, badge
        '#page-loader .pl-sel {',
        '  position: absolute; inset: 0; width: var(--sel-w, auto);',
        '  border: 1.5px solid ' + BLUE + '; opacity: 0;',
        '}',
        '#page-loader .is-selected .pl-sel, #page-loader .is-editing .pl-sel { opacity: 1; }',
        '#page-loader .pl-sel i {',
        '  position: absolute; width: 9px; height: 9px;',
        '  background: #fff; border: 1.5px solid ' + BLUE + ';',
        '}',
        '#page-loader .pl-sel i:nth-child(1) { left: -5px;  top: -5px; }',
        '#page-loader .pl-sel i:nth-child(2) { right: -5px; top: -5px; }',
        '#page-loader .pl-sel i:nth-child(3) { left: -5px;  bottom: -5px; }',
        '#page-loader .pl-sel i:nth-child(4) { right: -5px; bottom: -5px; }',
        '#page-loader .pl-name, #page-loader .pl-size {',
        '  position: absolute; font-size: 11px; font-weight: 500; line-height: 1;',
        '  letter-spacing: 0; white-space: nowrap;',
        '}',
        '#page-loader .pl-name { left: -1px; bottom: calc(100% + 7px); color: ' + BLUE + '; }',
        '#page-loader .pl-size {',
        '  left: 50%; top: calc(100% + 9px); transform: translateX(-50%);',
        '  padding: 4px 7px; border-radius: 3px; background: ' + BLUE + '; color: #fff;',
        '  font-variant-numeric: tabular-nums;',
        '}',
        // text-edit mode (while typing): outline + blinking caret, no handles
        '#page-loader .pl-caret {',
        '  position: absolute; right: calc(.22em - 3px); top: 15%; bottom: 15%; width: 2px;',
        '  background: var(--text, #2f2f2f); display: none;',
        '  animation: pl-blink .9s steps(1) infinite;',
        '}',
        '#page-loader .is-editing .pl-caret { display: block; }',
        '#page-loader .is-editing .pl-sel i, #page-loader .is-editing .pl-name { display: none; }',
        '#page-loader .is-editing.no-badge .pl-size { display: none; }',
        // smart guides: flash when the frame snaps to the centre of the canvas
        '#page-loader .pl-guide {',
        '  position: absolute; background: ' + RED + '; opacity: 0;',
        '  transition: opacity .35s ease;',
        '}',
        '#page-loader .pl-guide--v { left: 50%; top: 0; bottom: 0; width: 1px; }',
        '#page-loader .pl-guide--h { top: 50%; left: 0; right: 0; height: 1px; }',
        '#page-loader .is-snap .pl-guide { opacity: 1; transition-duration: 0s; }',
        // measuring lines. While the frame is dragged: two red lines from the left
        // and top canvas edges to the frame, each with the gap in px. Once the frame
        // is centred: the numbers fade, and two more lines grow out to the right and
        // bottom edges, completing the cross. (Each line runs to the frame's centre;
        // the frame itself covers the part underneath it.)
        '#page-loader .pl-dist {',
        '  position: absolute; background: ' + RED + '; opacity: 0;',
        '  transition: opacity .4s ease, transform .45s cubic-bezier(.22, 1, .36, 1);',
        '}',
        '#page-loader .pl-dist--l { left: 0; height: 1px; }',
        '#page-loader .pl-dist--t { top: 0; width: 1px; }',
        '#page-loader .pl-dist--r { right: 0; height: 1px; transform: scaleX(0); transform-origin: left center; }',
        '#page-loader .pl-dist--b { bottom: 0; width: 1px; transform: scaleY(0); transform-origin: center top; }',
        '#page-loader .is-measuring .pl-dist--l, #page-loader .is-measuring .pl-dist--t {',
        '  opacity: 1; transition-duration: .2s;',
        '}',
        // (once centred the two new lines stay grown and the numbers stay hidden,
        // so at the end all four lines simply fade out together)
        '#page-loader .is-centred .pl-dist--r, #page-loader .is-centred .pl-dist--b { transform: none; }',
        '#page-loader .is-measuring.is-centred .pl-dist--r, #page-loader .is-measuring.is-centred .pl-dist--b {',
        '  opacity: 1;',
        '}',
        '#page-loader .pl-dist b {',
        '  position: absolute; transform: translate(-50%, -50%);',
        '  padding: 3px 5px; border-radius: 3px; background: ' + RED + '; color: #fff;',
        '  font-size: 11px; font-weight: 500; line-height: 1; letter-spacing: 0;',
        '  font-variant-numeric: tabular-nums; white-space: nowrap;',
        '  transition: opacity .3s ease;',
        '}',
        '#page-loader .pl-dist--l b { top: 50%; left: var(--mid, 50%); }',
        '#page-loader .pl-dist--t b { left: 50%; top: var(--mid, 50%); }',
        '#page-loader .is-centred .pl-dist b { opacity: 0; }',
        // cursors with a name tag (same idea as the pills in the hero)
        '#page-loader .pl-cursor {',
        '  position: absolute; left: 0; top: 0; z-index: 2;',
        '  transform: translate(var(--x, -100px), var(--y, -100px));',
        '  color: var(--dot, #FF8833);',
        '}',
        '#page-loader .pl-cursor svg {',
        '  display: block; margin: -2.5px 0 0 -2.5px;',
        '  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, .25));',
        '  transition: transform .12s ease; transform-origin: 2.5px 2.5px;',
        '}',
        '#page-loader .pl-cursor.is-down svg { transform: scale(.82); }',
        '#page-loader .pl-cursor span {',
        '  position: absolute; left: 16px; top: 19px;',
        '  padding: 4px 9px; border-radius: 999px; background: currentColor;',
        '  font-size: 11px; font-weight: 500; line-height: 1.2; white-space: nowrap;',
        '}',
        '#page-loader .pl-cursor span b { font-weight: inherit; color: #fff; }',
        '#page-loader .pl-cursor--guest {',
        '  left: auto; right: 16%; top: 24%; z-index: 1; transform: none; color: #9747FF;',
        '  animation: pl-wander 5s ease-in-out infinite alternate;',
        '}',
        '@keyframes pl-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }',
        '@keyframes pl-wander {',
        '  0%   { transform: translate(0, 0); }',
        '  35%  { transform: translate(-46px, 22px); }',
        '  70%  { transform: translate(-18px, 58px); }',
        '  100% { transform: translate(-70px, 40px); }',
        '}',
        '@media (prefers-reduced-motion: reduce) {',
        '  #page-loader.is-leaving { transition-delay: 0s; }',
        '  #page-loader.is-leaving .pl-stage { transform: none; }',
        '  #page-loader .pl-cursor--guest, #page-loader .pl-caret { animation: none; }',
        '}'
    ].join('\n');
    document.head.appendChild(style);

    // ── Markup ──────────────────────────────────────────────────────────
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    var ARROW =
        '<svg width="22" height="22" viewBox="0 0 18 18" aria-hidden="true">' +
            '<path d="M2 2l5.2 13 1.9-5.6 5.7-2z" fill="currentColor" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>' +
        '</svg>';

    var loader = document.createElement('div');
    loader.id = 'page-loader';
    loader.setAttribute('role', 'status');
    loader.setAttribute('aria-label', 'Loading');
    loader.innerHTML =
        '<div class="pl-stage' + (PROGRESS_BADGE ? '' : ' no-badge') + '" aria-hidden="true">' +
            '<span class="pl-guide pl-guide--v"></span>' +
            '<span class="pl-guide pl-guide--h"></span>' +
            '<span class="pl-dist pl-dist--l"><b></b></span>' +
            '<span class="pl-dist pl-dist--t"><b></b></span>' +
            '<span class="pl-dist pl-dist--r"></span>' +
            '<span class="pl-dist pl-dist--b"></span>' +
            '<div class="pl-frame">' +
                '<span class="pl-text pl-typed"></span><span class="pl-text pl-rest"></span>' +
                '<div class="pl-sel"><i></i><i></i><i></i><i></i>' +
                    '<span class="pl-name">' + esc(FRAME_NAME) + '</span>' +
                    '<span class="pl-size"></span>' +
                    '<span class="pl-caret"></span>' +
                '</div>' +
            '</div>' +
            '<div class="pl-cursor pl-cursor--guest">' + ARROW + '<span><b>' + esc(GUEST_NAME) + '</b></span></div>' +
            '<div class="pl-cursor pl-cursor--me">' + ARROW + '<span><b>' + esc(CURSOR_NAME) + '</b></span></div>' +
        '</div>';
    document.body.insertBefore(loader, document.body.firstChild);
    root.classList.add('is-loading');

    var stageEl  = loader.querySelector('.pl-stage');
    var frameEl  = loader.querySelector('.pl-frame');
    var typedEl  = loader.querySelector('.pl-typed');
    var restEl   = loader.querySelector('.pl-rest');
    var selEl    = loader.querySelector('.pl-sel');
    var nameEl   = loader.querySelector('.pl-name');
    var sizeEl   = loader.querySelector('.pl-size');
    var cursorEl = loader.querySelector('.pl-cursor--me');
    var distL    = loader.querySelector('.pl-dist--l');
    var distT    = loader.querySelector('.pl-dist--t');
    var distR    = loader.querySelector('.pl-dist--r');
    var distB    = loader.querySelector('.pl-dist--b');

    // ── The scene ───────────────────────────────────────────────────────
    function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function easeInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
    function span(t, a, b) { return clamp01((t - a) / (b - a)); } // 0→1 as t goes a→b
    function mix(a, b, p) { return a + (b - a) * p; }

    var shown = 0;        // progress 0–100 (see the clock below)
    var typedCount = -1;
    var badgeText = '';
    function renderScene(t) {
        if (staticScene) t = Infinity;
        var W = loader.clientWidth, H = loader.clientHeight;
        var cx = W / 2, cy = H / 2;

        // text: typed in letter by letter (the untyped rest stays invisible but
        // keeps the frame's full size, so the box grows from the left like in Figma)
        var n = TYPE_IN ? Math.floor(span(t, T_TYPE0, T_TYPE1) * TEXT.length) : TEXT.length;
        if (n !== typedCount) {
            typedCount = n;
            typedEl.textContent = TEXT.slice(0, n);
            restEl.textContent = TEXT.slice(n);
        }
        var editing = TYPE_IN && t < T_SELECT;

        // frame: starts off-centre, dragged to the centre, then resized
        var drag = easeInOut(span(t, T_GRAB, T_DROP));
        var dx0 = -W * (W < 600 ? 0.1 : 0.17), dy0 = H * 0.17;
        var dx = dx0 * (1 - drag), dy = dy0 * (1 - drag);
        var grow = 1 + GROW * easeInOut(span(t, T_CORNER, T_RESIZE));
        frameEl.style.setProperty('--dx', dx.toFixed(1) + 'px');
        frameEl.style.setProperty('--dy', dy.toFixed(1) + 'px');
        frameEl.style.setProperty('--s', grow.toFixed(4));

        var fw = frameEl.offsetWidth, fh = frameEl.offsetHeight;
        // while typing, the outline only wraps what has been typed so far
        if (editing) selEl.style.setProperty('--sel-w', (fw - restEl.offsetWidth) + 'px');
        else selEl.style.removeProperty('--sel-w');

        var label = PROGRESS_BADGE ? Math.floor(shown) + '%' : Math.round(fw) + ' × ' + Math.round(fh);
        if (label !== badgeText) sizeEl.textContent = badgeText = label;

        stageEl.classList.toggle('is-editing', editing);
        stageEl.classList.toggle('is-selected', t >= T_SELECT);
        // snap guides flash only when the measuring lines are off — otherwise the
        // measuring lines themselves become the centre cross (no hand-over, no jump)
        stageEl.classList.toggle('is-snap', !DISTANCES && drag > 0.94 && t < T_CORNER + 150);

        var fx = cx + dx, fy = cy + dy;                         // frame centre

        // measuring lines: left + top follow the frame during the drag; when it
        // reaches the middle the numbers go and right + bottom join in
        if (DISTANCES) {
            var lineOn = t >= T_GRAB + 60 && t < T_CORNER + 250;
            stageEl.classList.toggle('is-measuring', lineOn);
            stageEl.classList.toggle('is-centred', t >= T_DROP - 40);
            var px = Math.round(fx), py = Math.round(fy);    // whole pixels keep the 1px lines crisp
            var gapL = Math.max(0, fx - fw / 2), gapT = Math.max(0, fy - fh / 2);
            distL.style.top = py + 'px';  distL.style.width = px + 'px';
            distT.style.left = px + 'px'; distT.style.height = py + 'px';
            distR.style.top = py + 'px';  distR.style.left = px + 'px';
            distB.style.left = px + 'px'; distB.style.top = py + 'px';
            // numbers sit in the middle of the visible gap, and stop changing once centred
            if (t < T_DROP - 40) {
                distL.style.setProperty('--mid', (gapL / 2).toFixed(1) + 'px');
                distT.style.setProperty('--mid', (gapT / 2).toFixed(1) + 'px');
                distL.firstChild.textContent = Math.round(gapL);
                distT.firstChild.textContent = Math.round(gapT);
            }
        }

        // cursor: fly in → grab → drag → move to the corner handle → resize → let go
        var gx = fx + fw * 0.2, gy = fy + fh * 0.12;            // where it holds the frame
        var hx = fx + fw / 2, hy = fy + fh / 2;                 // bottom-right handle
        var x, y;
        if (t < T_GRAB) {
            var p = easeOut(span(t, T_MOVE, T_GRAB));
            x = mix(W * 0.82, gx, p); y = mix(H * 0.86, gy, p);
        } else if (t < T_DROP) {
            x = gx; y = gy;
        } else if (t < T_CORNER) {
            var q = easeInOut(span(t, T_DROP, T_CORNER));
            x = mix(gx, hx, q); y = mix(gy, hy, q);
        } else {
            var away = easeOut(span(t, T_RESIZE + 80, T_END));
            x = hx + 34 * away; y = hy + 26 * away;
        }
        cursorEl.style.setProperty('--x', x.toFixed(1) + 'px');
        cursorEl.style.setProperty('--y', y.toFixed(1) + 'px');
        cursorEl.classList.toggle('is-down',
            (t >= T_GRAB - 60 && t < T_DROP) || (t >= T_CORNER && t < T_RESIZE));
    }

    // ── Hold the GSAP animations (hero intro) until the loader leaves ───
    // Listening on window means this runs after every document-level
    // DOMContentLoaded handler, i.e. after the hero timeline has been created.
    var held = false;
    var done = false;
    window.addEventListener('DOMContentLoaded', function () {
        if (!done && window.gsap) {
            window.gsap.globalTimeline.pause();
            held = true;
        }
    });
    function startHero() {
        if (held && window.gsap) window.gsap.globalTimeline.resume();
    }

    // ── Clock ───────────────────────────────────────────────────────────
    // Plays the scene and runs the progress up to 100. Progress waits at 90 —
    // and the loader stays — until the page has really loaded.
    var start = performance.now();
    var pageLoaded = document.readyState === 'complete';
    if (!pageLoaded) window.addEventListener('load', function () { pageLoaded = true; });

    renderScene(0);
    function onResize() { if (!done) renderScene(performance.now() - start); }
    window.addEventListener('resize', onResize);

    var last = start;
    function tick(now) {
        if (done) return;
        var elapsed = now - start;
        var target = Math.min(1, elapsed / sceneMs) * 100;
        if (!pageLoaded) target = Math.min(target, 90);
        // glide toward the target, so it never jumps (frame-rate independent)
        shown += (target - shown) * (1 - Math.exp(-(now - last) / 80));
        last = now;
        var finished = elapsed >= sceneMs && pageLoaded && (!PROGRESS_BADGE || shown > 99.4);
        if (finished) shown = 100;
        renderScene(elapsed);
        if (finished) {
            setTimeout(leave, HOLD_MS);
            return;
        }
        requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    // ── Leave ───────────────────────────────────────────────────────────
    function leave() {
        if (done) return;
        shown = 100;
        renderScene(Infinity);
        done = true;
        window.removeEventListener('resize', onResize);
        if (expandExit) leaveExpanding(); else leaveFading();
    }

    // plain exit: scene drifts up and everything fades
    function leaveFading() {
        root.classList.remove('is-loading');
        loader.classList.add('is-leaving');
        setTimeout(startHero, reduceMotion ? 0 : 400); // hero starts as the loader fades
        setTimeout(remove, 900);
    }

    // expanding exit: the selection grows out to the edges of the screen, the
    // background fades so the page shows inside the frame, then the outline fades
    function leaveExpanding() {
        var r = frameEl.getBoundingClientRect();
        var W = loader.clientWidth, H = loader.clientHeight;
        // gap left between the expanded frame and the screen edges, in px
        // (the top line sits above the nav bar; the label and badge slide inside the frame)
        var side = W < 600 ? 10 : 16, top = 10, bottom = 12;
        loader.classList.add('is-expanding');
        selEl.style.left   = (side - r.left) + 'px';
        selEl.style.top    = (top - r.top) + 'px';
        selEl.style.right  = (r.right - (W - side)) + 'px';
        selEl.style.bottom = (r.bottom - (H - bottom)) + 'px';
        nameEl.textContent = PAGE_NAME;
        sizeEl.textContent = W + ' × ' + H;

        setTimeout(function () {
            root.classList.remove('is-loading');
            loader.classList.add('is-reveal');
        }, 550);
        setTimeout(startHero, 700);
        setTimeout(function () { loader.classList.add('is-fading'); }, 1300);
        setTimeout(remove, 1750);
    }

    function remove() {
        loader.remove();
        style.remove();
    }

    setTimeout(leave, MAX_WAIT_MS); // safety net (slow connection, background tab)
})();
