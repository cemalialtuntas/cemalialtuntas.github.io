document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initSlider();
    initBackToTop();
    initPublications();
    document.getElementById('year').textContent = new Date().getFullYear();
});

/* ---------- Navigation ---------- */
function initNavigation() {
    const navbar = document.querySelector('.navbar');
    const toggle = document.querySelector('.nav-toggle');
    const menu = document.getElementById('nav-menu');
    const links = Array.from(menu.querySelectorAll('a'));

    const setOpen = (open) => {
        menu.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        toggle.querySelector('i').className = open ? 'fas fa-times' : 'fas fa-bars';
    };

    toggle.addEventListener('click', () => setOpen(!menu.classList.contains('open')));
    links.forEach(link => link.addEventListener('click', () => setOpen(false)));
    document.addEventListener('click', (e) => {
        if (!navbar.contains(e.target)) setOpen(false);
    });

    const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Highlight the section in view
    const sections = links
        .map(link => document.querySelector(link.getAttribute('href')))
        .filter(Boolean);
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            links.forEach(link => {
                link.classList.toggle('active', link.getAttribute('href') === '#' + entry.target.id);
            });
        });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(section => observer.observe(section));
}

/* ---------- Hero slider ---------- */
function initSlider() {
    const slides = document.querySelectorAll('.hero-slider .slide');
    const dots = document.querySelectorAll('.slider-dots .dot');
    if (!slides.length) return;

    let current = 0;
    let timer = null;

    const show = (index) => {
        current = (index + slides.length) % slides.length;
        slides.forEach((slide, i) => slide.classList.toggle('active', i === current));
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === current);
            dot.setAttribute('aria-pressed', String(i === current));
        });
    };

    const restart = () => {
        clearInterval(timer);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            timer = setInterval(() => show(current + 1), 6000);
        }
    };

    document.querySelector('.slider-arrow.prev').addEventListener('click', () => { show(current - 1); restart(); });
    document.querySelector('.slider-arrow.next').addEventListener('click', () => { show(current + 1); restart(); });
    dots.forEach((dot, i) => dot.addEventListener('click', () => { show(i); restart(); }));

    show(0);
    restart();
}

/* ---------- Back to top ---------- */
function initBackToTop() {
    const button = document.getElementById('back-to-top');
    window.addEventListener('scroll', () => {
        button.classList.toggle('visible', window.scrollY > 500);
    }, { passive: true });
    button.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

/* ---------- Publications ---------- */
const OWN_NAME = /^alt[uü]nta[sş]\s+c\.?$/i;

const pubState = {
    data: null,
    type: 'journal_articles',
    query: '',
    sciOnly: false
};

async function initPublications() {
    const list = document.getElementById('publication-list');
    try {
        const response = await fetch('data/publications.json');
        if (!response.ok) throw new Error('HTTP ' + response.status);
        pubState.data = await response.json();
    } catch (error) {
        console.error('Could not load publications:', error);
        list.innerHTML = '<p class="empty">Publications could not be loaded. Please see the ' +
            '<a href="https://avesis.yildiz.edu.tr/cemali/yayinlar" target="_blank" rel="noopener">Avesis profile</a>.</p>';
        return;
    }

    // Tab counts and headline stats
    document.querySelectorAll('.pub-tab').forEach(tab => {
        const items = pubState.data[tab.dataset.type] || [];
        tab.querySelector('.count').textContent = '(' + items.length + ')';
    });
    setText('stat-journal', (pubState.data.journal_articles || []).length);
    setText('stat-conference', (pubState.data.conference_papers || []).length);

    document.querySelectorAll('.pub-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            pubState.type = tab.dataset.type;
            document.querySelectorAll('.pub-tab').forEach(t => {
                const active = t === tab;
                t.classList.toggle('active', active);
                t.setAttribute('aria-selected', String(active));
            });
            renderPublications();
        });
    });

    let debounce;
    document.getElementById('pub-search').addEventListener('input', (e) => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
            pubState.query = e.target.value.trim().toLocaleLowerCase('tr');
            renderPublications();
        }, 150);
    });

    document.getElementById('sci-filter').addEventListener('change', (e) => {
        pubState.sciOnly = e.target.checked;
        renderPublications();
    });

    renderPublications();
}

function renderPublications() {
    const list = document.getElementById('publication-list');
    const filterWrap = document.getElementById('sci-filter-wrap');
    filterWrap.hidden = pubState.type !== 'journal_articles';

    let items = (pubState.data[pubState.type] || []).slice();

    if (pubState.type === 'journal_articles' && pubState.sciOnly) {
        items = items.filter(p => (p.indexes || []).includes('SCI-Expanded'));
    }
    if (pubState.query) {
        items = items.filter(p => searchText(p).includes(pubState.query));
    }

    items.sort((a, b) => b.year - a.year);

    if (!items.length) {
        list.innerHTML = '<p class="empty">No publications match your search.</p>';
        return;
    }

    const fragment = document.createDocumentFragment();
    let lastYear = null;
    items.forEach(pub => {
        if (pub.year !== lastYear) {
            const heading = document.createElement('h3');
            heading.className = 'pub-year';
            heading.textContent = pub.year;
            fragment.appendChild(heading);
            lastYear = pub.year;
        }
        fragment.appendChild(createPublicationElement(pub));
    });

    list.innerHTML = '';
    list.appendChild(fragment);
}

function searchText(pub) {
    return [pub.title, (pub.authors || []).join(' '), pub.journal, pub.event, pub.publisher, pub.year]
        .filter(Boolean).join(' ').toLocaleLowerCase('tr');
}

function createPublicationElement(pub) {
    const item = document.createElement('article');
    item.className = 'publication-item';

    const title = el('h4', 'pub-title');
    if (pub.url) {
        const link = el('a');
        link.href = pub.url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = pub.title;
        title.appendChild(link);
    } else {
        title.textContent = pub.title;
    }
    item.appendChild(title);

    const authors = el('p', 'pub-authors');
    (pub.authors || []).forEach((name, i) => {
        if (i > 0) authors.appendChild(document.createTextNode(', '));
        if (OWN_NAME.test(name.trim())) {
            const me = el('span', 'me');
            me.textContent = name;
            authors.appendChild(me);
        } else {
            authors.appendChild(document.createTextNode(name));
        }
    });
    item.appendChild(authors);

    const venue = el('p', 'pub-venue');
    venue.textContent = venueText(pub);
    item.appendChild(venue);

    const badges = el('div', 'pub-badges');
    (pub.indexes || []).forEach(index => {
        const badge = el('span', 'badge' + (index === 'SCI-Expanded' ? ' sci' : ''));
        badge.textContent = index;
        badges.appendChild(badge);
    });
    if (pub.type) {
        const badge = el('span', 'badge');
        badge.textContent = pub.type;
        badges.appendChild(badge);
    }
    if (pub.url) {
        const link = el('a', 'badge link');
        link.href = pub.url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = pub.url.includes('doi.org/') ? 'DOI' : 'Link';
        badges.appendChild(link);
    }
    if (badges.children.length) item.appendChild(badges);

    return item;
}

function venueText(pub) {
    if (pub.journal) {
        const parts = [toTitleCase(pub.journal)];
        let volume = '';
        if (pub.volume) volume += 'vol. ' + pub.volume;
        if (pub.issue) volume += (volume ? ', ' : '') + 'no. ' + pub.issue;
        if (volume) parts.push(volume);
        if (pub.pages) parts.push('pp. ' + pub.pages);
        return parts.join(', ');
    }
    if (pub.event) {
        return pub.event + (pub.pages ? ', pp. ' + pub.pages : '');
    }
    if (pub.publisher) {
        return [pub.publisher, pub.city].filter(Boolean).join(', ');
    }
    return '';
}

// Journal names on Avesis are sometimes in all caps; show them in title case.
function toTitleCase(text) {
    if (text !== text.toUpperCase()) return text;
    const small = new Set(['and', 'of', 'on', 'in', 'the', 'for', 'an', 'a', 'with', 'to']);
    const keep = new Set(['GPS', 'GNSS', 'IEEE', 'II', 'III']);
    return text.toLocaleLowerCase('en').split(' ').map((word, i) => {
        const upper = word.toUpperCase();
        if (keep.has(upper.replace(/[^A-Z]/g, ''))) return upper;
        if (i > 0 && small.has(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1);
    }).join(' ');
}

function el(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
}

function setText(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
}
