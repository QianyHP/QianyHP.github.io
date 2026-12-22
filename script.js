(function () {
    const root = document.documentElement;
    const systemTheme = matchMedia('(prefers-color-scheme: dark)');
    const themeButton = document.getElementById('theme-toggle');

    function setTheme(theme) {
        const dark = theme === 'dark';
        root.dataset.theme = theme;
        themeButton.querySelector('i').className = dark ? 'fas fa-sun' : 'fas fa-moon';
        themeButton.title = dark ? 'Light mode' : 'Dark mode';
        themeButton.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    }

    // Keep following the OS until the visitor makes an explicit choice.
    let preference;
    try { preference = localStorage.getItem('theme'); } catch {}
    function syncTheme() {
        const mode = preference === 'dark' || preference === 'light'
            ? preference : systemTheme.matches ? 'dark' : 'light';
        setTheme(mode);
    }

    syncTheme();
    themeButton.hidden = false;
    themeButton.addEventListener('click', () => {
        preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
        setTheme(preference);
        try { localStorage.setItem('theme', preference); } catch {}
    });
    systemTheme.addEventListener('change', syncTheme);
    window.addEventListener('storage', event => {
        if (event.key !== 'theme' && event.key !== null) return;
        preference = event.newValue;
        syncTheme();
    });

    function initSections(nav) {
        const handle = nav.querySelector('.section-jumper__handle');
        const toggle = nav.querySelector('.section-jumper__toggle');
        const menu = nav.querySelector('.section-jumper__dropdown');
        const links = [...menu.querySelectorAll('a')];
        const sections = links.map(link => document.getElementById(link.hash.slice(1)));
        const prev = nav.querySelector('[data-dir="prev"]');
        const next = nav.querySelector('[data-dir="next"]');
        const top = nav.querySelector('[data-action="top"]');
        const bottom = nav.querySelector('[data-action="bottom"]');
        let current = -1;
        let pending = false;

        function showMenu(open) {
            nav.classList.toggle('is-open', open);
            menu.hidden = !open;
            handle.setAttribute('aria-expanded', open);
            toggle.setAttribute('aria-expanded', open);
            handle.setAttribute('aria-label', open ? 'Close page navigation' : 'Open page navigation');
        }

        function updatePosition() {
            pending = false;
            const atEnd = window.scrollY + innerHeight >= root.scrollHeight - 2;
            const marker = Math.max(88, innerHeight * 0.2);
            let index = 0;
            while (index + 1 < sections.length && sections[index + 1].getBoundingClientRect().top <= marker) {
                index++;
            }
            if (atEnd) index = sections.length - 1;
            const atStart = window.scrollY <= 2;
            if (top.disabled !== atStart) top.disabled = atStart;
            if (bottom.disabled !== atEnd) bottom.disabled = atEnd;
            if (current === index) return;
            links[current]?.removeAttribute('aria-current');
            current = index;
            links[current].setAttribute('aria-current', 'location');
            prev.disabled = current === 0;
            next.disabled = current === sections.length - 1;
        }

        function scheduleUpdate() {
            if (pending) return;
            pending = true;
            requestAnimationFrame(updatePosition);
        }

        nav.addEventListener('click', event => {
            const control = event.target.closest('button, a');
            if (!control) return;
            if (control === handle || control === toggle) {
                showMenu(menu.hidden);
                return;
            }
            updatePosition();
            if (control === top) window.scrollTo(0, 0);
            if (control === bottom) window.scrollTo(0, root.scrollHeight);
            if (control === prev) {
                // At the end of a tall screen, several entire sections can already be visible.
                let target = current - 1;
                const offset = parseFloat(getComputedStyle(root).scrollPaddingTop);
                while (target > 0 && sections[target].getBoundingClientRect().top >= offset - 1) {
                    target--;
                }
                sections[target]?.scrollIntoView();
            }
            if (control === next) sections[current + 1]?.scrollIntoView();
            showMenu(false);
        });

        function closeOutside(event) {
            if (!menu.hidden && !nav.contains(event.target)) showMenu(false);
        }

        document.addEventListener('click', closeOutside);
        document.addEventListener('focusin', closeOutside);
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || menu.hidden) return;
            showMenu(false);
            (handle.offsetWidth ? handle : toggle).focus();
        });
        window.addEventListener('scroll', scheduleUpdate, { passive: true });
        window.addEventListener('resize', scheduleUpdate);
        window.addEventListener('pageshow', scheduleUpdate);
        new ResizeObserver(scheduleUpdate).observe(document.body);
        nav.hidden = false;
        updatePosition();
    }

    // Touch and keyboard scrolling stay native. A mouse drag should not open a figure.
    function initGallery(strip) {
        let start;
        let dragged = false;
        strip.addEventListener('pointerdown', event => {
            dragged = false;
            if (event.pointerType !== 'mouse' || event.button !== 0) return;
            start = { x: event.clientX, left: strip.scrollLeft };
        });
        strip.addEventListener('pointermove', event => {
            if (!start || event.buttons !== 1) return;
            const dx = event.clientX - start.x;
            if (!dragged && Math.abs(dx) < 5) return;
            dragged = true;
            strip.setPointerCapture(event.pointerId);
            strip.classList.add('is-dragging');
            strip.scrollLeft = start.left - dx;
        });
        function endDrag() {
            start = null;
            strip.classList.remove('is-dragging');
        }
        strip.addEventListener('pointerup', endDrag);
        strip.addEventListener('pointercancel', endDrag);
        strip.addEventListener('lostpointercapture', endDrag);
        strip.addEventListener('click', event => {
            if (dragged && event.detail) event.preventDefault();
        });
    }

    const nav = document.querySelector('.section-jumper');
    if (nav) initSections(nav);
    document.querySelectorAll('.project-images-scroll-container').forEach(initGallery);
})();
