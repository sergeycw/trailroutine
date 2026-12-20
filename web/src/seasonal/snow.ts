// New Year snow over the map (change new-year-snow). The whole feature is this folder and one line in App.tsx:
// to remove it, delete web/src/seasonal/ and that line.
//
// A 2D canvas inside the map container: above the map, under the map controls (their containers have z-index 2)
// and under all panels of the app. pointer-events: none, so the snow never takes a click, a drag or a touch.

export interface SnowOptions {
    // the number of flakes on a 1280×800 window; a smaller window gets fewer in proportion to its area
    flakes: number;
    // how long the snow falls, in ms; after it the flakes fade out in FADE_MS and the canvas goes away.
    // Without it the snow falls until stop()
    duration?: number;
}

interface Flake {
    x: number;
    y: number;
    radius: number;
    speed: number;
    phase: number;
}

const REFERENCE_AREA = 1280 * 800;
// 30 frames per second are enough for a slow flake and save the battery of a phone
const FRAME_MS = 1000 / 30;
// the end of the snow: a slow flake needs ~40 s to fall out of a window, so the flakes fade instead
const FADE_MS = 3000;

function newFlake(width: number, height: number, anywhere: boolean): Flake {
    const radius = 1.5 + Math.random() * 2;
    return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -radius * 2,
        radius,
        // a bigger flake is nearer and falls faster: 21 to 41 px per second
        speed: 6 + radius * 10,
        phase: Math.random() * Math.PI * 2,
    };
}

export function startSnow(host: HTMLElement, { flakes, duration }: SnowOptions): () => void {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.dataset.testid = 'snow';
    Object.assign(canvas.style, {
        position: 'absolute',
        inset: '0',
        width: '100%',
        height: '100%',
        zIndex: '1',
        pointerEvents: 'none',
    });
    host.append(canvas);
    const context = canvas.getContext('2d');
    if (!context) {
        canvas.remove();
        return () => {};
    }

    let width = 0;
    let height = 0;
    let target = 0;
    const resize = () => {
        width = host.clientWidth;
        height = host.clientHeight;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        target = Math.round((flakes * width * height) / REFERENCE_AREA);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const started = performance.now();
    const all: Flake[] = Array.from({ length: target }, () => newFlake(width, height, true));
    let last = started;
    let frame = 0;
    let stopped = false;

    const stop = () => {
        if (stopped) return;
        stopped = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        canvas.remove();
    };

    const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        const elapsed = now - last;
        if (elapsed < FRAME_MS) return;
        // a hidden tab pauses requestAnimationFrame: do not jump the flakes after it
        const seconds = Math.min(elapsed, 100) / 1000;
        last = now;
        const fading = duration === undefined ? 0 : (now - started - duration) / FADE_MS;
        if (fading >= 1) {
            stop();
            return;
        }
        context.clearRect(0, 0, width, height);
        context.globalAlpha = 1 - Math.max(fading, 0);
        // two paths for all flakes, not two fills for each: a full-window canvas is costly in WebKit without a GPU
        const rims = new Path2D();
        const flakesPath = new Path2D();
        for (let index = 0; index < all.length; index += 1) {
            const flake = all[index];
            flake.y += flake.speed * seconds;
            flake.phase += seconds;
            if (flake.y - flake.radius > height) {
                all[index] = newFlake(width, height, false);
                continue;
            }
            const x = flake.x + Math.sin(flake.phase) * flake.radius * 4;
            rims.moveTo(x + flake.radius + 0.8, flake.y);
            rims.arc(x, flake.y, flake.radius + 0.8, 0, Math.PI * 2);
            flakesPath.moveTo(x + flake.radius, flake.y);
            flakesPath.arc(x, flake.y, flake.radius, 0, Math.PI * 2);
        }
        // a faint dark rim keeps a white flake visible over the light basemap
        context.fillStyle = 'rgba(40, 60, 90, 0.3)';
        context.fill(rims);
        context.fillStyle = 'rgba(255, 255, 255, 0.9)';
        context.fill(flakesPath);
        // a bigger window gets more flakes; a smaller one keeps them until they fall out
        while (all.length < target) all.push(newFlake(width, height, false));
    };
    frame = requestAnimationFrame(tick);
    return stop;
}
