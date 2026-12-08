// ── Project pages — "Next project" card, previous link and "View all projects" button ──
// The order below is the single source of truth for Mourya's projects.
(function () {
    const PROJECTS = [
        {
            slug: 'self-healing-rag',
            title: 'Self-Healing RAG System',
            desc: 'Enterprise RAG pipeline with automated hallucination checks, dynamic query reformulation, and hybrid vector retrieval.',
            img: 'cards/self-healing-rag.svg',
            bg: 'blood-pressure-app.webp'
        },
        {
            slug: 'brohud-customer-support',
            title: 'Brohud AI Support Platform',
            desc: 'Autonomous multi-agent customer support architecture powered by Lemma SDK, intent routing, and vector retrieval.',
            img: 'cards/brohud-ai-support.svg',
            bg: 'influencer-malawi-app.webp'
        },
        {
            slug: 'plant-disease-classifier',
            title: 'Plant Disease Classifier',
            desc: 'Deep Learning Computer Vision model using CNNs for crop pathology diagnosis with 98%+ validation accuracy.',
            img: 'cards/plant-disease-classifier.svg',
            bg: 'movie-app.webp'
        },
        {
            slug: 'ai-news-automation',
            title: 'AI News Automation',
            desc: 'Autonomous daily news digest pipeline orchestrated with n8n, Google News RSS, Groq LLaMA 3, and Gmail API.',
            img: 'cards/ai-news-automation.png',
            bg: 'courier-app.webp'
        },
        {
            slug: 'votera',
            title: 'Votera — AI Election Guide',
            desc: 'Civic education platform featuring Gemini-grounded election Q&A, live constituency results, and JWT-authenticated voter portals.',
            img: 'cards/votera.jpg',
            bg: 'blood-pressure-app.webp'
        }
    ];

    const mount = document.getElementById('project-nav');
    if (!mount) return;

    // data-slug lets a page (e.g. a preview copy) say which project it is; otherwise use the file name
    const file = mount.dataset.slug || (window.location.pathname.split('/').pop() || '').replace(/\.html$/, '');
    const i = PROJECTS.findIndex(p => p.slug === file);
    if (i === -1) return;

    // Wrap around: the last project leads back to the first
    const next = PROJECTS[(i + 1) % PROJECTS.length];
    const prev = PROJECTS[(i - 1 + PROJECTS.length) % PROJECTS.length];

    mount.className = 'proj-nav';
    mount.setAttribute('aria-label', 'More projects');
    mount.innerHTML = `
        <div class="proj-nav-label">Next project</div>
        <a class="proj-nav-next" href="${next.slug}.html">
            <div class="proj-nav-media" style="background-image: url('../assets/home/project-cards/backgrounds/${next.bg}');">
                <img src="../assets/projects/${next.img}" alt="${next.title}" loading="lazy">
            </div>
            <div class="proj-nav-body">
                <div class="proj-nav-title">${next.title}</div>
                <div class="proj-nav-desc">${next.desc}</div>
                <span class="proj-nav-go">View project <i class="ri-arrow-right-up-line" aria-hidden="true"></i></span>
            </div>
        </a>
        <div class="proj-nav-row">
            <a class="proj-nav-prev" href="${prev.slug}.html">
                <i class="ri-arrow-left-line" aria-hidden="true"></i>
                <span>Previous: <strong>${prev.title}</strong></span>
            </a>
            <a class="proj-nav-all" href="../projects.html">
                <i class="ri-grid-fill" aria-hidden="true"></i>
                <span>All projects</span>
            </a>
        </div>
    `;
})();
