const $ = id => document.getElementById(id);
const before = $('before'), after = $('after');
const beforeCtx = before.getContext('2d', { willReadFrequently: true });
const afterCtx = after.getContext('2d');
let original = null, busy = false, loadId = 0;
const pointMethods = ['contrast', 'brightness', 'invert', 'gamma'];
const descriptions = {
    contrast: 'Растягивает диапазон интенсивностей до 0–255.',
    brightness: 'Прибавляет заданное число к каждому цветовому каналу.',
    invert: 'Заменяет значение канала C на 255 − C.',
    gamma: 'При γ < 1 изображение светлеет, при γ > 1 темнеет.',
    erode: 'Выбирает минимум яркости в окрестности; уменьшает светлые области.',
    dilate: 'Выбирает максимум яркости в окрестности; расширяет светлые области.',
    open: 'Эрозия, затем дилатация. Удаляет мелкие светлые детали.',
    close: 'Дилатация, затем эрозия. Заполняет мелкие тёмные промежутки.',
    gradient: 'Разность дилатации и эрозии. Выделяет границы объектов.',
    tophat: 'Исходное изображение минус открытие. Выделяет мелкие светлые детали.',
    blackhat: 'Закрытие минус исходное изображение. Выделяет мелкие тёмные детали.'
};

const workerCode = `const processImage = ${processImage.toString()};
self.onmessage = e => {
    try {
        const { data, width, height, settings } = e.data;
        const result = processImage(data, width, height, settings, value => self.postMessage({ progress: value }));
        self.postMessage({ data: result, width, height }, [result.buffer]);
    } catch (error) { self.postMessage({ error: error.message }); }
};`;
const workerUrl = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }));
const worker = new Worker(workerUrl);
window.addEventListener('beforeunload', () => { worker.terminate(); URL.revokeObjectURL(workerUrl); });

function setProgress(value, text) {
    $('progress').value = value;
    $('percent').textContent = Math.round(value) + '%';
    if (text) $('status').textContent = text;
}
function setBusy(value) {
    busy = value;
    for (const id of ['sample', 'file', 'method', 'offset', 'gamma', 'shape', 'size', 'edge']) $(id).disabled = value;
    $('apply').disabled = value || !original;
    $('save').disabled = true;
}
function drawHistogram(data, canvas, statsId) {
    const bins = new Uint32Array(256);
    let min = 255, max = 0, sum = 0;
    for (let i = 0; i < data.length; i += 4) {
        const v = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        bins[v]++; min = Math.min(min, v); max = Math.max(max, v); sum += v;
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#31748a';
    const peak = Math.max(...bins), step = canvas.width / 256;
    for (let i = 0; i < 256; i++) {
        const h = bins[i] / peak * (canvas.height - 4);
        ctx.fillRect(i * step, canvas.height - h, step, h);
    }
    $(statsId).textContent = `Яркость: ${min}–${max} · Средняя: ${(sum / (data.length / 4)).toFixed(1)}`;
}
function clearResult() {
    after.width = before.width; after.height = before.height;
    afterCtx.clearRect(0, 0, after.width, after.height);
    const h = $('afterHist'); h.getContext('2d').clearRect(0, 0, h.width, h.height);
    $('afterStats').textContent = 'Ожидание обработки'; $('save').disabled = true;
}
function loadImage(url, name) {
    const id = ++loadId;
    original = null; setBusy(true); setProgress(0, 'Загрузка изображения...');
    const img = new Image();
    img.onload = () => {
        if (id !== loadId) return;
        before.width = img.naturalWidth; before.height = img.naturalHeight;
        beforeCtx.drawImage(img, 0, 0);
        original = beforeCtx.getImageData(0, 0, before.width, before.height);
        drawHistogram(original.data, $('beforeHist'), 'beforeStats');
        clearResult(); setBusy(false);
        setProgress(0, `${name} · ${before.width} × ${before.height} пикс.`);
    };
    img.onerror = () => { if (id === loadId) { setBusy(false); setProgress(0, 'Не удалось открыть изображение'); } };
    img.src = url;
}
function loadSample() {
    const id = $('sample').value;
    if (sampleImages[id]) loadImage(sampleImages[id], $('sample').selectedOptions[0].textContent);
}
function updateControls() {
    const method = $('method').value;
    $('brightnessParams').hidden = method !== 'brightness';
    $('gammaParams').hidden = method !== 'gamma';
    $('morphParams').hidden = pointMethods.includes(method);
    $('hint').textContent = descriptions[method];
    const size = Number($('size').value), r = (size - 1) / 2, shape = $('shape').value;
    const mask = $('mask'); mask.replaceChildren();
    mask.style.gridTemplateColumns = `repeat(${size}, 8px)`;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const cell = document.createElement('i');
        if (shape === 'square' || (shape === 'cross' && (x === 0 || y === 0)) || (shape === 'disk' && x*x + y*y <= r*r)) cell.className = 'on';
        mask.append(cell);
    }
}
$('sample').addEventListener('change', loadSample);
$('file').addEventListener('change', e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { $('sample').selectedIndex = -1; loadImage(reader.result, file.name); };
    reader.onerror = () => setProgress(0, 'Ошибка чтения файла');
    reader.readAsDataURL(file); e.target.value = '';
});
for (const id of ['method', 'shape', 'size']) $(id).addEventListener('change', updateControls);
for (const id of ['offset', 'gamma']) $(id).addEventListener('input', () => $(id + 'Value').textContent = $(id).value);
$('apply').addEventListener('click', () => {
    if (!original || busy) return;
    setBusy(true); setProgress(0, 'Обработка...');
    const settings = { method: $('method').value, size: Number($('size').value), shape: $('shape').value, edge: $('edge').value, offset: Number($('offset').value), gamma: Number($('gamma').value) };
    const data = new Uint8ClampedArray(original.data);
    worker.postMessage({ data, width: original.width, height: original.height, settings }, [data.buffer]);
});
worker.onmessage = e => {
    const msg = e.data;
    if ('progress' in msg) { setProgress(msg.progress); return; }
    if (msg.error) { setBusy(false); setProgress(0, 'Ошибка: ' + msg.error); return; }
    after.width = msg.width; after.height = msg.height;
    afterCtx.putImageData(new ImageData(msg.data, msg.width, msg.height), 0, 0);
    drawHistogram(msg.data, $('afterHist'), 'afterStats');
    setBusy(false); $('save').disabled = false;
    setProgress(100, 'Готово: ' + $('method').selectedOptions[0].textContent);
};
worker.onerror = e => { setBusy(false); setProgress(0, 'Ошибка фонового потока: ' + e.message); };
$('save').addEventListener('click', () => {
    const a = document.createElement('a'); a.href = after.toDataURL('image/png'); a.download = 'result.png'; a.click();
});
updateControls(); loadSample();
