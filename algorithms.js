function processImage(source, width, height, settings, progress = () => {}) {
    const { method, size, shape, edge, offset, gamma } = settings;
    const output = new Uint8ClampedArray(source);
    const n = width * height;
    const pointMethods = ['contrast', 'brightness', 'invert', 'gamma'];

    if (pointMethods.includes(method)) {
        let min = 255, max = 0;
        if (method === 'contrast') {
            for (let i = 0; i < source.length; i += 4) {
                for (let c = 0; c < 3; c++) {
                    min = Math.min(min, source[i + c]);
                    max = Math.max(max, source[i + c]);
                }
            }
        }
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = 4 * (y * width + x);
                for (let c = 0; c < 3; c++) {
                    const v = source[i + c];
                    if (method === 'contrast' && max > min) output[i + c] = 255 * (v - min) / (max - min);
                    if (method === 'brightness') output[i + c] = v + offset;
                    if (method === 'invert') output[i + c] = 255 - v;
                    if (method === 'gamma') output[i + c] = 255 * Math.pow(v / 255, gamma);
                }
            }
            if (y % 20 === 0) progress(100 * (y + 1) / height);
        }
        progress(100);
        return output;
    }

    const gray = new Uint8ClampedArray(n);
    for (let p = 0; p < n; p++) {
        const i = 4 * p;
        gray[p] = Math.round(0.299 * source[i] + 0.587 * source[i + 1] + 0.114 * source[i + 2]);
    }

    function coord(v, length) {
        if (length === 1) return 0;
        if (edge === 'clamp') return Math.max(0, Math.min(length - 1, v));
        while (v < 0 || v >= length) {
            if (v < 0) v = -v;
            if (v >= length) v = 2 * length - 2 - v;
        }
        return v;
    }

    const r = (size - 1) / 2;
    const mask = [];
    for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
            if (shape === 'square' || (shape === 'cross' && (dx === 0 || dy === 0)) ||
                (shape === 'disk' && dx * dx + dy * dy <= r * r)) mask.push([dx, dy]);
        }
    }
    const horizontal = Array.from({ length: size }, (_, j) => [j - r, 0]);
    const vertical = Array.from({ length: size }, (_, j) => [0, j - r]);
    const stages = ['erode', 'dilate'].includes(method) ? 1 : 2;
    let completed = 0;

    function pass(input, useMax, offsets, from, span) {
        const result = new Uint8ClampedArray(n);
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let best = useMax ? 0 : 255;
                for (const [dx, dy] of offsets) {
                    const value = input[coord(y + dy, height) * width + coord(x + dx, width)];
                    best = useMax ? Math.max(best, value) : Math.min(best, value);
                }
                result[y * width + x] = best;
            }
            if (y % 20 === 0) progress(95 * (from + span * (y + 1) / height) / stages);
        }
        return result;
    }

    function extreme(input, useMax) {
        const start = completed++;
        if (shape === 'square') {
            const temp = pass(input, useMax, horizontal, start, 0.5);
            return pass(temp, useMax, vertical, start + 0.5, 0.5);
        }
        return pass(input, useMax, mask, start, 1);
    }

    function subtract(a, b) {
        const result = new Uint8ClampedArray(n);
        for (let i = 0; i < n; i++) result[i] = a[i] - b[i];
        return result;
    }

    let result;
    switch (method) {
        case 'erode': result = extreme(gray, false); break;
        case 'dilate': result = extreme(gray, true); break;
        case 'open': result = extreme(extreme(gray, false), true); break;
        case 'close': result = extreme(extreme(gray, true), false); break;
        case 'gradient': result = subtract(extreme(gray, true), extreme(gray, false)); break;
        case 'tophat': result = subtract(gray, extreme(extreme(gray, false), true)); break;
        case 'blackhat': result = subtract(extreme(extreme(gray, true), false), gray); break;
        default: throw new Error('Неизвестный алгоритм');
    }
    for (let p = 0; p < n; p++) {
        const i = 4 * p;
        output[i] = output[i + 1] = output[i + 2] = result[p];
    }
    progress(100);
    return output;
}
