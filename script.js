const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.getElementById('year').textContent = new Date().getFullYear();

// Navbar gets a background once the page scrolls
const navbar = document.getElementById('navbar');
const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 30);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Sections fade in as they come into view; the stats count up the first time
function countUp(el) {
    const target = Number(el.dataset.count);
    if (reduceMotion || target < 3) {
        el.textContent = target;
        return;
    }
    const start = performance.now();
    const duration = 1400;
    const step = (now) => {
        const t = Math.min((now - start) / duration, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(step);
    };
    el.textContent = 0;
    requestAnimationFrame(step);
}

const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('visible');
        entry.target.querySelectorAll('[data-count]').forEach(countUp);
        revealObserver.unobserve(entry.target);
    });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

// Hero chat: a short bot conversation that plays, pauses and starts again
const chatBody = document.getElementById('chat-body');
const chatStatus = document.getElementById('chat-status');

const conversation = [
    { from: 'me', text: '/start' },
    { from: 'bot', text: 'Hi, I\'m the BuurtKode bot 👋 What should we build?' },
    { buttons: ['Telegram bot', 'Dashboard', 'API', 'Server'], pick: 0 },
    { from: 'me', text: 'A bot where people report things with a 📍 location' },
    { from: 'bot', text: 'With photos, a map for the team, and alerts when something new comes in?' },
    { from: 'me', text: 'Yes! In Afrikaans and English' },
    { from: 'bot', html: 'Can do ✅<br><span class="mono">FastAPI · PostGIS · React Mini App · Docker</span>' },
    { from: 'bot', text: 'Send Jacobus a message and he\'ll get back to you.' },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function addMessage(item) {
    let el;
    if (item.buttons) {
        el = document.createElement('div');
        el.className = 'msg-buttons';
        item.buttons.forEach((label) => {
            const b = document.createElement('span');
            b.textContent = label;
            el.appendChild(b);
        });
    } else {
        el = document.createElement('div');
        el.className = `msg ${item.from}`;
        if (item.html) el.innerHTML = item.html;
        else el.textContent = item.text;
    }
    chatBody.appendChild(el);
    // Keep only what fits; the oldest messages scroll away
    while (chatBody.scrollHeight > chatBody.clientHeight + 2 && chatBody.children.length > 1) {
        chatBody.removeChild(chatBody.firstElementChild);
    }
    return el;
}

async function playChat() {
    if (reduceMotion) {
        conversation.forEach(addMessage);
        return;
    }
    for (;;) {
        chatBody.innerHTML = '';
        await sleep(700);
        for (const item of conversation) {
            if (item.from === 'bot') {
                chatStatus.textContent = 'typing…';
                const typing = document.createElement('div');
                typing.className = 'typing';
                typing.innerHTML = '<i></i><i></i><i></i>';
                chatBody.appendChild(typing);
                await sleep(900 + Math.min(item.text ? item.text.length : 40, 70) * 12);
                typing.remove();
                chatStatus.textContent = 'online';
                addMessage(item);
                await sleep(900);
            } else if (item.buttons) {
                const el = addMessage(item);
                await sleep(1100);
                el.children[item.pick].classList.add('picked');
                await sleep(700);
            } else {
                await sleep(500);
                addMessage(item);
                await sleep(800);
            }
        }
        await sleep(5000);
    }
}

playChat();

// Background: a faint street map of a made-up neighbourhood, with a few patrols moving along the streets
const canvas = document.getElementById('street-map');
const ctx = canvas.getContext('2d');
let streets = [];
let pins = [];
let patrols = [];
let mapImage = null;

function random(min, max) {
    return min + Math.random() * (max - min);
}

function buildMap() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    streets = [];
    const spacing = w < 700 ? 120 : 150;
    const tilt = -0.12;
    // Streets one way
    for (let x = -h * 0.3; x < w + h * 0.3; x += spacing * random(0.8, 1.25)) {
        streets.push([[x, -20], [x + h * tilt + random(-30, 30), h + 20]]);
    }
    // Streets the other way
    for (let y = random(20, 80); y < h; y += spacing * random(0.7, 1.15)) {
        streets.push([[-20, y], [w + 20, y + w * 0.06 + random(-25, 25)]]);
    }

    pins = [];
    const pinCount = w < 700 ? 3 : 6;
    for (let i = 0; i < pinCount; i++) {
        const s = streets[Math.floor(Math.random() * streets.length)];
        const t = random(0.15, 0.85);
        pins.push({ x: s[0][0] + (s[1][0] - s[0][0]) * t, y: s[0][1] + (s[1][1] - s[0][1]) * t, phase: Math.random() * Math.PI * 2 });
    }

    patrols = [];
    const patrolCount = w < 700 ? 3 : 5;
    for (let i = 0; i < patrolCount; i++) newPatrol(patrols, true);

    // Draw the static map once and reuse it every frame
    const off = document.createElement('canvas');
    off.width = canvas.width;
    off.height = canvas.height;
    const o = off.getContext('2d');
    o.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.lineCap = 'round';
    streets.forEach((s, i) => {
        o.strokeStyle = i % 4 === 0 ? 'rgba(164, 168, 174, 0.075)' : 'rgba(164, 168, 174, 0.04)';
        o.lineWidth = i % 4 === 0 ? 3 : 1.2;
        o.beginPath();
        o.moveTo(s[0][0], s[0][1]);
        o.lineTo(s[1][0], s[1][1]);
        o.stroke();
    });
    mapImage = off;
}

function newPatrol(list, anywhere) {
    const s = streets[Math.floor(Math.random() * streets.length)];
    list.push({ street: s, t: anywhere ? Math.random() : 0, speed: random(0.0006, 0.0014) });
}

let lastFrame = 0;
function drawMap(now) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    if (mapImage) ctx.drawImage(mapImage, 0, 0, w, h);

    const dt = lastFrame ? Math.min(now - lastFrame, 50) : 16;
    lastFrame = now;

    pins.forEach((p) => {
        const pulse = reduceMotion ? 0.5 : (Math.sin(now / 900 + p.phase) + 1) / 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 + pulse * 10, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(209, 31, 42, ${0.3 - pulse * 0.22})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(209, 31, 42, 0.5)';
        ctx.fill();
    });

    patrols.forEach((p, i) => {
        if (!reduceMotion) p.t += p.speed * dt * 0.06;
        if (p.t > 1) {
            patrols.splice(i, 1);
            newPatrol(patrols, false);
            return;
        }
        const [[x1, y1], [x2, y2]] = p.street;
        const x = x1 + (x2 - x1) * p.t;
        const y = y1 + (y2 - y1) * p.t;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, 14);
        grad.addColorStop(0, 'rgba(237, 237, 238, 0.22)');
        grad.addColorStop(1, 'rgba(237, 237, 238, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(237, 237, 238, 0.6)';
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
    });

    if (!reduceMotion && !document.hidden) requestAnimationFrame(drawMap);
}

let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        buildMap();
        if (reduceMotion) drawMap(performance.now());
    }, 150);
});

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !reduceMotion) {
        lastFrame = 0;
        requestAnimationFrame(drawMap);
    }
});

buildMap();
requestAnimationFrame(drawMap);
