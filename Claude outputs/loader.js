/* =========================================================
   LOADER — load right AFTER gsap.min.js and BEFORE hero-heading.js
   Sets window.__loaderActive so the hero waits, then fires
   'loader:done' as the panel lifts so the hero plays into view.
   ========================================================= */
(function () {
    var loader = document.getElementById('loader');
    if (!loader) return;

    var root = document.documentElement;
    var finished = false;
    function done() {
        if (finished) return;
        finished = true;
        window.__loaderActive = false;
        window.dispatchEvent(new CustomEvent('loader:done'));
    }
    function cleanup() {
        loader.remove();
        root.classList.remove('is-loading');
        done();
    }

    // Once per browser session — clicking between pages stays fast
    var seen = false;
    try { seen = sessionStorage.getItem('ld-seen') === '1'; } catch (e) {}
    if (seen || typeof gsap === 'undefined') { cleanup(); return; }
    try { sessionStorage.setItem('ld-seen', '1'); } catch (e) {}

    window.__loaderActive = true;
    root.classList.add('is-loading');

    function onLoad(fn) {
        if (document.readyState === 'complete') fn();
        else window.addEventListener('load', fn, { once: true });
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        onLoad(function () {
            gsap.to(loader, { autoAlpha: 0, duration: 0.4, onStart: done, onComplete: cleanup });
        });
        return;
    }

    // Lines — same x positions as assets/home/hero/grid-lines.svg (viewBox 1300)
    var linesEl = loader.querySelector('.loader__lines');
    [155, 193.5, 481, 519, 808, 846, 1135, 1173.5].forEach(function (x) {
        var i = document.createElement('i');
        i.style.left = (x / 1300 * 100) + '%';
        linesEl.appendChild(i);
    });

    var lines   = linesEl.querySelectorAll('i');
    var badge   = loader.querySelector('.loader__badge');
    var tChar   = loader.querySelector('.loader__t');
    var dot     = loader.querySelector('.loader__dot');
    var chip    = loader.querySelector('.loader__chip');
    var word    = loader.querySelector('.loader__word');
    var countEl = loader.querySelector('.loader__count');
    var bar     = loader.querySelector('.loader__track span');
    var track   = loader.querySelector('.loader__track');
    var meta    = loader.querySelectorAll('.loader__meta span');
    var panel   = loader.querySelector('.loader__panel');
    var curtain = loader.querySelector('.loader__curtain');

    var progress = { v: 0 };
    function render() {
        countEl.textContent = String(Math.round(progress.v)).padStart(3, '0');
        bar.style.transform = 'scaleX(' + (progress.v / 100) + ')';
    }

    // ── Intro (same blur-rise language as the hero) ──
    gsap.set(lines, { scaleY: 0 });
    gsap.set(badge, { opacity: 0, y: 40, scale: 0.85, filter: 'blur(14px)' });
    gsap.set(tChar, { opacity: 0, y: 20 });
    gsap.set(dot,   { opacity: 0, y: -90 });
    gsap.set([chip, track], { opacity: 0, y: 20, filter: 'blur(8px)' });
    gsap.set(meta,  { opacity: 0, y: 10 });

    gsap.timeline({ defaults: { ease: 'power3.out' } })
        .to(lines, { scaleY: 1, duration: 1.2, stagger: 0.05, ease: 'expo.out' })
        .to(badge, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.8 }, 0.1)
        .to(tChar, { opacity: 1, y: 0, duration: 0.6 }, 0.35)
        // the period drops in and lands with a little bounce
        .to(dot,   { opacity: 1, y: 0, duration: 0.9, ease: 'bounce.out' }, 0.5)
        .to(badge, { scale: 0.97, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 0.92)
        .to([chip, track], { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.6, stagger: 0.08 }, 0.6)
        .to(meta,  { opacity: 1, y: 0, duration: 0.6, stagger: 0.06 }, 0.8);

    // ── Rotating status word (blur swap, like the contact word rotator) ──
    var words = ['Designing', 'Prototyping', 'Building', 'Polishing'];
    var wi = 0;
    function swapWord(next, cb) {
        gsap.timeline({ onComplete: cb })
            .to(word, { y: -8, opacity: 0, filter: 'blur(6px)', duration: 0.22, ease: 'power2.in' })
            .add(function () { word.textContent = next; })
            .fromTo(word, { y: 8, opacity: 0, filter: 'blur(6px)' },
                          { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.3, ease: 'power3.out' });
    }
    var rotator = setInterval(function () {
        wi = (wi + 1) % words.length;
        swapWord(words[wi]);
    }, 650);

    // ── Progress: crawl toward 90 while the page loads ──
    var crawl = gsap.to(progress, { v: 90, duration: 2, ease: 'power2.out', onUpdate: render, delay: 0.4 });

    var minTime = new Promise(function (r) { setTimeout(r, 1900); });
    var loaded  = new Promise(function (r) { onLoad(r); });

    Promise.all([minTime, loaded]).then(function () {
        clearInterval(rotator);
        crawl.kill();

        gsap.timeline()
            .to(progress, { v: 100, duration: 0.45, ease: 'power3.inOut', onUpdate: render })
            .add(function () { swapWord('Ready'); }, '<0.2')
            // dot gives a final pulse
            .to(dot, { scale: 1.5, duration: 0.18, ease: 'power2.out', transformOrigin: '50% 80%' }, '+=0.25')
            .to(dot, { scale: 1, duration: 0.4, ease: 'back.out(3)' })
            // content blurs up and away
            .to([badge, chip, track], { y: -30, opacity: 0, filter: 'blur(12px)', duration: 0.55, stagger: 0.05, ease: 'power3.in' }, '+=0.05')
            .to(meta, { opacity: 0, y: -10, duration: 0.35, ease: 'power2.in' }, '<')
            .to(lines, { scaleY: 0, transformOrigin: 'bottom', duration: 0.6, stagger: 0.03, ease: 'expo.in' }, '<')
            // panel lifts; dark sliver trails it
            .to(panel,   { yPercent: -100, duration: 1, ease: 'expo.inOut' }, '-=0.2')
            .to(curtain, { yPercent: -100, duration: 1, ease: 'expo.inOut' }, '<0.1')
            .add(done, '-=0.55')   // hero starts while the reveal is still moving
            .add(cleanup);
    });
})();
/* ======================= /LOADER ======================= */
