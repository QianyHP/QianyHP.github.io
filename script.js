(function () {
    const root = document.documentElement;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const systemTheme = matchMedia('(prefers-color-scheme: dark)');
    const themeButton = document.getElementById('theme-toggle');

    function setTheme(theme) {
        const dark = theme === 'dark';
        root.dataset.theme = theme;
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
        let destination = null;
        let frame;

        function stopScroll() {
            if (!destination) return;
            cancelAnimationFrame(frame);
            destination = null;
            scheduleUpdate();
        }

        // Sidebar arrows and section links share the same interruptible motion.
        function glideTo(index, y) {
            stopScroll();
            const start = window.scrollY;
            const distance = y - start;
            if (Math.abs(distance) < 1) return;

            const duration = Math.min(reducedMotion.matches ? 360 : 490, 230 + Math.abs(distance) * .12);
            let startTime;
            destination = { index, y };
            scheduleUpdate();

            function step(now) {
                startTime ??= now;
                const t = Math.min(1, (now - startTime) / duration);
                const progress = t * t * (3 - 2 * t);
                window.scrollTo({ top: start + distance * progress, behavior: 'instant' });
                if (t < 1) frame = requestAnimationFrame(step);
                else stopScroll();
            }
            frame = requestAnimationFrame(step);
        }

        function move(control, index) {
            const last = sections.length - 1;
            const end = root.scrollHeight - innerHeight;
            if (control === top) return glideTo(0, 0);
            if (control === bottom) return glideTo(last, end);

            // Count rapid clicks from the last requested section, not an
            // intermediate heading that happens to cross the viewport.
            const from = destination?.index ?? current;
            const offset = parseFloat(getComputedStyle(root).scrollPaddingTop);
            const sectionY = i => Math.max(0,
                window.scrollY + sections[i].getBoundingClientRect().top - offset
            );
            if (index < 0) index = from + (control === prev ? -1 : 1);
            if (index < 0 || index > last) return;
            if (control === prev) {
                // At the bottom, several headings may already fit on screen.
                const origin = destination?.y ?? window.scrollY;
                while (index > 0 && sectionY(index) >= origin - 1) index--;
            }
            const y = Math.min(end, sectionY(index));
            glideTo(y >= end - 1 ? last : index, y);
        }

        function showMenu(open) {
            nav.classList.toggle('is-open', open);
            menu.hidden = !open;
            handle.setAttribute('aria-expanded', open);
            toggle.setAttribute('aria-expanded', open);
            handle.setAttribute('aria-label', open ? 'Close page navigation' : 'Open page navigation');
        }

        function updatePosition() {
            pending = false;
            const end = root.scrollHeight - innerHeight;
            const atEnd = window.scrollY >= end - 2;
            const marker = Math.max(88, innerHeight * 0.2);
            let index = 0;
            while (index + 1 < sections.length && sections[index + 1].getBoundingClientRect().top <= marker) {
                index++;
            }
            if (atEnd) index = sections.length - 1;
            const target = destination?.index ?? index;
            const y = destination?.y ?? window.scrollY;
            top.toggleAttribute('disabled', y <= 2);
            bottom.toggleAttribute('disabled', y >= end - 2);
            prev.toggleAttribute('disabled', target === 0);
            next.toggleAttribute('disabled', target === sections.length - 1);

            if (current === index) return;
            links[current]?.removeAttribute('aria-current');
            current = index;
            links[current].setAttribute('aria-current', 'location');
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
            const index = links.indexOf(control);
            if (index >= 0) {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
                // Keep the URL and Back button without triggering a second, native jump.
                if (location.hash !== control.hash) history.pushState(null, '', control.hash);
                event.preventDefault();
                const section = sections[index];
                section.tabIndex = -1;
                section.focus({ preventScroll: true });
            }
            move(control, index);
            showMenu(false);
        });

        function closeOutside(event) {
            if (!menu.hidden && !nav.contains(event.target)) showMenu(false);
        }

        window.addEventListener('popstate', stopScroll);
        window.addEventListener('wheel', stopScroll, { passive: true });
        window.addEventListener('touchmove', stopScroll, { passive: true });
        document.addEventListener('pointerdown', event => {
            if (!nav.contains(event.target)) stopScroll();
        });
        document.addEventListener('click', closeOutside);
        document.addEventListener('focusin', closeOutside);
        document.addEventListener('keydown', event => {
            if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Escape', ' '].includes(event.key)) {
                stopScroll();
            }
            if (event.key !== 'Escape' || menu.hidden) return;
            showMenu(false);
            (handle.offsetWidth ? handle : toggle).focus();
        });
        window.addEventListener('scroll', scheduleUpdate, { passive: true });
        window.addEventListener('resize', () => {
            stopScroll();
            scheduleUpdate();
        });
        window.addEventListener('pageshow', scheduleUpdate);
        new ResizeObserver(scheduleUpdate).observe(document.body);
        nav.hidden = false;
        updatePosition();
    }

    // Touch and keyboard scrolling stay native. A mouse drag should not open a figure.
    function initGallery(strip) {
        // Only fade the edge that still has figures beyond it.
        function syncEdges() {
            const remaining = strip.scrollWidth - strip.clientWidth - strip.scrollLeft;
            strip.classList.toggle('has-left', strip.scrollLeft > 1);
            strip.classList.toggle('has-right', remaining > 1);
        }
        strip.addEventListener('scroll', syncEdges, { passive: true });
        strip.addEventListener('load', syncEdges, true);
        new ResizeObserver(syncEdges).observe(strip);
        syncEdges();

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
            if (!dragged) {
                dragged = true;
                strip.setPointerCapture(event.pointerId);
                strip.classList.add('is-dragging');
            }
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

    function initDisclosure(p, i) {
        const copy = document.createElement('span');
        copy.id = 'experience-copy-' + i;
        copy.append(...p.childNodes);
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'experience-toggle';
        toggle.setAttribute('aria-controls', copy.id);

        function show(open) {
            p.classList.toggle('experience-collapsed', !open);
            toggle.setAttribute('aria-expanded', String(open));
            toggle.textContent = open ? 'Show less' : 'Read more';
        }

        // Read the current frame before reversing a disclosure in progress.
        let motion;
        toggle.addEventListener('click', () => {
            const opening = toggle.getAttribute('aria-expanded') !== 'true';
            const { height, top } = p.getBoundingClientRect();
            const offscreen = top < parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
            motion?.cancel();
            motion = null;
            show(opening);
            if (!opening && offscreen) {
                p.scrollIntoView({ block: 'start', behavior: 'instant' });
                return;
            }
            if (!p.animate) return;

            const destination = p.getBoundingClientRect().height;
            // Keep the full text under the moving edge until the two-line clamp takes over.
            if (!opening) p.classList.remove('experience-collapsed');
            const effect = p.animate([
                { height: height + 'px', overflow: 'clip' },
                { height: destination + 'px', overflow: 'clip' }
            ], {
                duration: reducedMotion.matches ? 170 : (opening ? 260 : 200),
                easing: 'cubic-bezier(.25,.45,.25,1)'
            });
            motion = effect;
            effect.onfinish = effect.oncancel = () => {
                if (motion !== effect) return;
                motion = null;
                p.classList.toggle('experience-collapsed', !opening);
            };
        });

        p.append(copy, toggle);
        new ResizeObserver(() => {
            if (!p.classList.contains('experience-collapsed')) return;
            const gap = parseFloat(getComputedStyle(toggle).marginLeft);
            p.style.setProperty('--read-width', (toggle.offsetWidth + gap) + 'px');
        }).observe(toggle);
        show(false);
    }

    const nav = document.querySelector('.section-jumper');
    if (nav) initSections(nav);
    document.querySelectorAll('.project-images-scroll-container').forEach(initGallery);
    document.querySelectorAll('#research-experiences .experience > p.text-justify').forEach(initDisclosure);
})();
