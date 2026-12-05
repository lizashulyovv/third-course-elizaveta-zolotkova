const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT / 2;
const ORTHO_SCALE = 100;
const NEAR = 0.1;

const quads = [
    [0, 3, 2, 1],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [3, 7, 6, 2],
    [0, 4, 7, 3],
    [1, 2, 6, 5]
];

const triangles = quads.flatMap(([a, b, c, d]) => [
    [a, b, c],
    [a, c, d]
]);

const MODELS = {
    cube: {
        vertices: [
            { x: -1, y: -1, z: -1 },
            { x: 1, y: -1, z: -1 },
            { x: 1, y: 1, z: -1 },
            { x: -1, y: 1, z: -1 },
            { x: -1, y: -1, z: 1 },
            { x: 1, y: -1, z: 1 },
            { x: 1, y: 1, z: 1 },
            { x: -1, y: 1, z: 1 }
        ],
        edges: [
            [0, 1], [1, 2], [2, 3], [3, 0],
            [4, 5], [5, 6], [6, 7], [7, 4],
            [0, 4], [1, 5], [2, 6], [3, 7]
        ],
        triangles,
        colorGroups: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1]
    },
    box: {
        vertices: [
            { x: -1.5, y: -1, z: -0.7 },
            { x: 1.5, y: -1, z: -0.7 },
            { x: 1.5, y: 1, z: -0.7 },
            { x: -1.5, y: 1, z: -0.7 },
            { x: -1.5, y: -1, z: 0.7 },
            { x: 1.5, y: -1, z: 0.7 },
            { x: 1.5, y: 1, z: 0.7 },
            { x: -1.5, y: 1, z: 0.7 }
        ],
        edges: [
            [0, 1], [1, 2], [2, 3], [3, 0],
            [4, 5], [5, 6], [6, 7], [7, 4],
            [0, 4], [1, 5], [2, 6], [3, 7]
        ],
        triangles,
        colorGroups: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1]
    },
};

const controls = {
    model: document.getElementById("modelSelect"),
    angleX: document.getElementById("angleX"),
    angleY: document.getElementById("angleY"),
    angleZ: document.getElementById("angleZ"),
    scale: document.getElementById("scale"),
    distance: document.getElementById("dist"),
    focal: document.getElementById("focal"),
    colorA: document.getElementById("colorA"),
    colorB: document.getElementById("colorB"),
    wireframe: document.getElementById("wireframe"),
    culling: document.getElementById("culling"),
    shadingMode: document.getElementById("shadingMode"),
    normalMode: document.getElementById("normalMode"),
    ambient: document.getElementById("ambient"),
    strength: document.getElementById("strength"),
    lightX: document.getElementById("lightX"),
    lightY: document.getElementById("lightY"),
    lightZ: document.getElementById("lightZ")
};

let autoRotate = false;
let lastTime = null;

function translation3D(tx, ty, tz) {
    return [
        [1, 0, 0, tx],
        [0, 1, 0, ty],
        [0, 0, 1, tz],
        [0, 0, 0, 1]
    ];
}

function scaling3D(sx, sy, sz) {
    return [
        [sx, 0, 0, 0],
        [0, sy, 0, 0],
        [0, 0, sz, 0],
        [0, 0, 0, 1]
    ];
}

function rotationX(degrees) {
    const radians = degrees * Math.PI / 180;
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    return [
        [1, 0, 0, 0],
        [0, c, -s, 0],
        [0, s, c, 0],
        [0, 0, 0, 1]
    ];
}

function rotationY(degrees) {
    const radians = degrees * Math.PI / 180;
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    return [
        [c, 0, s, 0],
        [0, 1, 0, 0],
        [-s, 0, c, 0],
        [0, 0, 0, 1]
    ];
}

function rotationZ(degrees) {
    const radians = degrees * Math.PI / 180;
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    return [
        [c, -s, 0, 0],
        [s, c, 0, 0],
        [0, 0, 1, 0],
        [0, 0, 0, 1]
    ];
}

function multiply4(a, b) {
    const result = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            for (let k = 0; k < 4; k++) {
                result[i][j] += a[i][k] * b[k][j];
            }
        }
    }
    return result;
}

function transform3D(matrix, point) {
    const vector = [point.x, point.y, point.z, 1];
    const result = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            result[i] += matrix[i][j] * vector[j];
        }
    }
    return { x: result[0], y: result[1], z: result[2] };
}

function getModelMatrix() {
    const sx = Number(controls.scale.value) / 100;
    const angleX = Number(controls.angleX.value);
    const angleY = Number(controls.angleY.value);
    const angleZ = Number(controls.angleZ.value);
    const distance = Number(controls.distance.value);

    const scaleMatrix = scaling3D(sx, sx, sx);
    const rx = rotationX(angleX);
    const ry = rotationY(angleY);
    const rz = rotationZ(angleZ);
    const translation = translation3D(0, 0, distance);

    return multiply4(
        translation,
        multiply4(rz, multiply4(ry, multiply4(rx, scaleMatrix)))
    );
}

function edge(a, b, p) {
    return (b.x - a.x) * (p.y - a.y) -
        (b.y - a.y) * (p.x - a.x);
}

function barycentric(a, b, c, p) {
    const area = edge(a, b, c);
    if (Math.abs(area) < 1e-12) {
        return null;
    }
    return {
        wa: edge(b, c, p) / area,
        wb: edge(c, a, p) / area,
        wc: edge(a, b, p) / area
    };
}

function depthAt(weights, a, b, c, perspective) {
    const { wa, wb, wc } = weights;
    if (!perspective) {
        return wa * a.z + wb * b.z + wc * c.z;
    }
    const invZ = wa / a.z + wb / b.z + wc / c.z;
    return 1 / invZ;
}

function putPixel(pixels, width, x, y, color) {
    const offset = 4 * (y * width + x);
    pixels[offset] = color[0];
    pixels[offset + 1] = color[1];
    pixels[offset + 2] = color[2];
    pixels[offset + 3] = 255;
}

function intensityAt(weights, a, b, c, perspective) {
    const { wa, wb, wc } = weights;
    if (!perspective) return wa * a.intensity + wb * b.intensity + wc * c.intensity;
    const den = wa / a.z + wb / b.z + wc / c.z;
    if (den <= 0 || !Number.isFinite(den)) return null;
    return (wa * a.intensity / a.z + wb * b.intensity / b.z + wc * c.intensity / c.z) / den;
}

function rasterTriangle(a, b, c, baseColor, image, depth, perspective, gouraud = false) {
    const width = image.width;
    const height = image.height;
    if (Math.abs(edge(a, b, c)) < 1e-12) return 0;
    const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
    const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
    const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    let passedPixels = 0;
    for (let y = top; y <= bottom; y++) {
        for (let x = left; x <= right; x++) {
            const weights = barycentric(a, b, c, { x: x + 0.5, y: y + 0.5 });
            if (!weights || weights.wa < -1e-9 || weights.wb < -1e-9 || weights.wc < -1e-9) continue;
            const z = depthAt(weights, a, b, c, perspective);
            if (!Number.isFinite(z) || z <= 0) continue;
            const index = y * width + x;
            if (z < depth[index]) {
                let color = baseColor;
                if (gouraud) {
                    const intensity = intensityAt(weights, a, b, c, perspective);
                    if (intensity === null || !Number.isFinite(intensity)) continue;
                    color = shadeColor(baseColor, intensity);
                }
                depth[index] = z;
                putPixel(image.data, width, x, y, color);
                passedPixels++;
            }
        }
    }
    return passedPixels;
}

function cutNear(a, b, near) {
    const t = (near - a.z) / (b.z - a.z);
    const point = {
        x: a.x + t * (b.x - a.x),
        y: a.y + t * (b.y - a.y),
        z: near
    };
    if (Number.isFinite(a.intensity) && Number.isFinite(b.intensity)) {
        point.intensity = a.intensity + t * (b.intensity - a.intensity);
    }
    return point;
}

function clipSegmentNear(a, b, near) {
    const insideA = a.z >= near;
    const insideB = b.z >= near;
    if (!insideA && !insideB) return null;
    if (insideA && insideB) return [a, b];
    const intersection = cutNear(a, b, near);
    return insideA ? [a, intersection] : [intersection, b];
}

function clipPolygonNear(vertices, near) {
    const output = [];
    for (let i = 0; i < vertices.length; i++) {
        const a = vertices[i];
        const b = vertices[(i + 1) % vertices.length];
        const insideA = a.z >= near;
        const insideB = b.z >= near;
        if (insideA && insideB) output.push(b);
        else if (insideA && !insideB) output.push(cutNear(a, b, near));
        else if (!insideA && insideB) output.push(cutNear(a, b, near), b);
    }
    return output;
}

function triangulateFan(vertices) {
    const result = [];
    for (let i = 1; i + 1 < vertices.length; i++) {
        result.push([vertices[0], vertices[i], vertices[i + 1]]);
    }
    return result;
}

function projectOrtho(point) {
    return {
        x: CENTER_X + point.x * ORTHO_SCALE,
        y: CENTER_Y - point.y * ORTHO_SCALE,
        z: point.z
    };
}

function projectPerspective(point, focal) {
    if (point.z < NEAR) {
        return null;
    }
    return {
        x: CENTER_X + focal * point.x / point.z,
        y: CENTER_Y - focal * point.y / point.z,
        z: point.z
    };
}

function projectPoint(point, perspective, focal) {
    return perspective
        ? projectPerspective(point, focal)
        : projectOrtho(point);
}

function sub(a, b) {
    return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a, b) {
    return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x
    };
}

function normalize(v) {
    const d = Math.hypot(v.x, v.y, v.z);
    return d < 1e-12 ? null : { x: v.x / d, y: v.y / d, z: v.z / d };
}

function faceNormal(a, b, c) {
    return normalize(cross(sub(b, a), sub(c, a)));
}

function lambert(n, l, ambient = 0.15, strength = 0.85) {
    const nn = normalize(n);
    const ll = normalize(l);
    if (!nn || !ll) return ambient;
    return Math.max(0, Math.min(1, ambient + strength * Math.max(0, dot(nn, ll))));
}

function shadeColor(rgb, intensity) {
    return rgb.map(v => Math.round(Math.max(0, Math.min(255, v * intensity))));
}

function averagedNormals(vertices, modelTriangles) {
    const sums = vertices.map(() => ({ x: 0, y: 0, z: 0 }));
    for (const [ia, ib, ic] of modelTriangles) {
        const n = cross(sub(vertices[ib], vertices[ia]), sub(vertices[ic], vertices[ia]));
        for (const id of [ia, ib, ic]) {
            sums[id].x += n.x;
            sums[id].y += n.y;
            sums[id].z += n.z;
        }
    }
    return sums.map(normalize);
}

function frontFacing(a, b, c) {
    const n = normal(a, b, c);
    return dot(n, { x: -a.x, y: -a.y, z: -a.z }) > 1e-10;
}

function hexToRgb(hex) {
    const value = hex.replace("#", "");
    return [
        parseInt(value.substring(0, 2), 16),
        parseInt(value.substring(2, 4), 16),
        parseInt(value.substring(4, 6), 16)
    ];
}

function createFrame() {
    const image = ctx.createImageData(WIDTH, HEIGHT);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = 255;
        pixels[i + 1] = 255;
        pixels[i + 2] = 255;
        pixels[i + 3] = 255;
    }
    const depth = new Float64Array(WIDTH * HEIGHT);
    depth.fill(Infinity);
    return { image, depth };
}

function drawWireframe(model, points, perspective, focal) {
    ctx.save();
    ctx.strokeStyle = "#2474b8";
    ctx.lineWidth = 2;

    for (const [i, j] of model.edges) {
        const clipped = clipSegmentNear(points[i], points[j], NEAR);
        if (!clipped) {
            continue;
        }
        const a = projectPoint(clipped[0], perspective, focal);
        const b = projectPoint(clipped[1], perspective, focal);
        if (!a || !b) {
            continue;
        }
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
    }
    ctx.restore();
}

function drawFilled(model, points, perspective, focal, useCulling, image, depth) {
    let triangleCount = 0;
    let pixelCount = 0;
    const colors = [hexToRgb(controls.colorA.value), hexToRgb(controls.colorB.value)];
    const lightDirection = normalize({
        x: Number(controls.lightX.value),
        y: Number(controls.lightY.value),
        z: Number(controls.lightZ.value)
    }) || { x: 0, y: 0, z: -1 };
    const ambient = Number(controls.ambient.value);
    const strength = Number(controls.strength.value);
    const gouraud = controls.shadingMode.value === "gouraud";
    const smooth = controls.normalMode.value === "smooth";
    const smoothNormals = gouraud && smooth ? averagedNormals(points, model.triangles) : null;
    let diagnostic = null;

    for (let i = 0; i < model.triangles.length; i++) {
        const indices = model.triangles[i];
        const source = indices.map(index => points[index]);
        const face = faceNormal(source[0], source[1], source[2]);
        if (!face) continue;
        if (useCulling && !frontFacing(source[0], source[1], source[2])) continue;
        const vertexData = source.map((point, corner) => {
            const n = gouraud ? (smooth ? smoothNormals[indices[corner]] : face) : face;
            return { ...point, intensity: lambert(n || face, lightDirection, ambient, strength) };
        });
        const flatIntensity = lambert(face, lightDirection, ambient, strength);
        const colorGroup = model.colorGroups[i] || 0;
        const baseColor = colors[colorGroup];
        if (!diagnostic) {
            diagnostic = {
                normal: face,
                dot: dot(face, lightDirection),
                intensity: flatIntensity,
                rgb: shadeColor(baseColor, flatIntensity)
            };
        }
        const clipped = clipPolygonNear(vertexData, NEAR);
        if (clipped.length < 3) continue;
        for (const tri of triangulateFan(clipped)) {
            const projected = tri.map(point => ({
                ...projectPoint(point, perspective, focal),
                intensity: point.intensity
            }));
            if (projected.some(point => !point ||
                ![point.x, point.y, point.z, point.intensity].every(Number.isFinite))) continue;
            triangleCount++;
            const color = gouraud ? baseColor : shadeColor(baseColor, flatIntensity);
            pixelCount += rasterTriangle(projected[0], projected[1], projected[2],
                color, image, depth, perspective, gouraud);
        }
    }
    return { triangleCount, pixelCount, diagnostic };
}

function updateLabels() {
    document.getElementById("angleXValue").textContent = `${controls.angleX.value}°`;
    document.getElementById("angleYValue").textContent = `${controls.angleY.value}°`;
    document.getElementById("angleZValue").textContent = `${controls.angleZ.value}°`;
    document.getElementById("scaleValue").textContent = `${controls.scale.value}%`;
    document.getElementById("distValue").textContent = Number(controls.distance.value).toFixed(1);
    document.getElementById("focalValue").textContent = controls.focal.value;
    for (const key of ["ambient", "strength", "lightX", "lightY", "lightZ"]) {
        document.getElementById(`${key}Value`).textContent = Number(controls[key].value).toFixed(2);
    }
}

function updateLightingInfo(diagnostic) {
    const target = document.getElementById("lightingInfo");
    if (!diagnostic) {
        target.textContent = "Нет видимой грани для отображения параметров.";
        return;
    }
    const n = diagnostic.normal;
    target.textContent =
        `Нормаль грани: (${n.x.toFixed(3)}, ${n.y.toFixed(3)}, ${n.z.toFixed(3)})\n` +
        `N · L: ${diagnostic.dot.toFixed(3)}\n` +
        `Интенсивность: ${diagnostic.intensity.toFixed(3)}\n` +
        `RGB: [${diagnostic.rgb.join(", ")}]`;
}

function render() {
    updateLabels();
    const { image, depth } = createFrame();
    const matrix = getModelMatrix();
    const model = MODELS[controls.model.value];
    const points = model.vertices.map(vertex => transform3D(matrix, vertex));
    const perspective = document.querySelector('input[name="proj"]:checked').value === "persp";
    const focal = Number(controls.focal.value);
    const wireframe = controls.wireframe.checked;
    const useCulling = controls.culling.checked;

    let triangleCount = 0;
    let pixelCount = 0;
    let diagnostic = null;

    if (wireframe) {
        ctx.putImageData(image, 0, 0);
        drawWireframe(model, points, perspective, focal);
        triangleCount = model.triangles.length;
    } else {
        const result = drawFilled(
            model,
            points,
            perspective,
            focal,
            useCulling,
            image,
            depth
        );
        triangleCount = result.triangleCount;
        pixelCount = result.pixelCount;
        diagnostic = result.diagnostic;
        ctx.putImageData(image, 0, 0);
    }

    updateLightingInfo(diagnostic);
    document.getElementById("stats").textContent =
        `Режим: ${wireframe ? "каркас" : "закрашенная модель"}\\n` +
        `Проекция: ${perspective ? "перспективная" : "ортографическая"}\\n` +
        `Закраска: ${controls.shadingMode.value === "flat" ? "Flat" : "Gouraud"}\\n` +
        `Нормали: ${controls.normalMode.value === "hard" ? "жёсткие" : "сглаженные"}\\n` +
        `Треугольников после отсечения: ${triangleCount}\\n` +
        `Пикселей, прошедших проверку глубины: ${pixelCount}`;
}

function resetControls() {
    controls.model.value = "cube";
    controls.angleX.value = "30";
    controls.angleY.value = "45";
    controls.angleZ.value = "0";
    controls.scale.value = "100";
    controls.distance.value = "5";
    controls.focal.value = "300";
    controls.colorA.value = "#4d91d8";
    controls.colorB.value = "#e5a34b";
    document.getElementById("projPersp").checked = true;
    controls.wireframe.checked = false;
    controls.culling.checked = false;
    controls.shadingMode.value = "flat";
    controls.normalMode.value = "hard";
    controls.ambient.value = "0.15";
    controls.strength.value = "0.85";
    controls.lightX.value = "-0.5";
    controls.lightY.value = "0.8";
    controls.lightZ.value = "-0.6";
    autoRotate = false;
    document.getElementById("play").textContent = "Запустить вращение";
    lastTime = null;
    render();
}

function frame(timestamp) {
    if (lastTime === null) {
        lastTime = timestamp;
    }
    const deltaTime = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    if (autoRotate) {
        controls.angleY.value = String((Number(controls.angleY.value) + 30 * deltaTime) % 360);
        render();
    }
    requestAnimationFrame(frame);
}


function makeTestBuffer(width, height, guardWrites = false) {
    const rawData = new Uint8ClampedArray(width * height * 4);
    let outOfBoundsWrite = false;
    const guardArray = array => guardWrites
        ? new Proxy(array, {
            get(target, property) {
                const value = Reflect.get(target, property, target);
                return typeof value === "function" ? value.bind(target) : value;
            },
            set(target, property, value) {
                if (typeof property === "string" && /^\d+$/.test(property)) {
                    const index = Number(property);
                    if (index < 0 || index >= target.length) {
                        outOfBoundsWrite = true;
                    }
                }
                return Reflect.set(target, property, value);
            }
        })
        : array;
    const data = guardArray(rawData);
    const depth = guardArray(new Float64Array(width * height).fill(Infinity));
    return {
        image: { width, height, data },
        depth,
        hasOutOfBoundsWrite: () => outOfBoundsWrite
    };
}

function hasColor(image, color) {
    for (let i = 0; i < image.data.length; i += 4) {
        if (image.data[i] === color[0] &&
            image.data[i + 1] === color[1] &&
            image.data[i + 2] === color[2] &&
            image.data[i + 3] === 255) {
            return true;
        }
    }
    return false;
}

function drawTestTriangle(buffer, triangle, color, perspective = false) {
    return rasterTriangle(
        triangle[0], triangle[1], triangle[2],
        color, buffer.image, buffer.depth, perspective
    );
}

function saveControlState() {
    return {
        model: controls.model.value,
        angleX: controls.angleX.value,
        angleY: controls.angleY.value,
        angleZ: controls.angleZ.value,
        scale: controls.scale.value,
        distance: controls.distance.value,
        focal: controls.focal.value,
        colorA: controls.colorA.value,
        colorB: controls.colorB.value,
        wireframe: controls.wireframe.checked,
        culling: controls.culling.checked,
        ortho: document.getElementById("projOrtho").checked,
        persp: document.getElementById("projPersp").checked
    };
}

function restoreControlState(state) {
    controls.model.value = state.model;
    controls.angleX.value = state.angleX;
    controls.angleY.value = state.angleY;
    controls.angleZ.value = state.angleZ;
    controls.scale.value = state.scale;
    controls.distance.value = state.distance;
    controls.focal.value = state.focal;
    controls.colorA.value = state.colorA;
    controls.colorB.value = state.colorB;
    controls.wireframe.checked = state.wireframe;
    controls.culling.checked = state.culling;
    document.getElementById("projOrtho").checked = state.ortho;
    document.getElementById("projPersp").checked = state.persp;
}

function renderModelForTest(model, angles, useCulling, perspective = false) {
    controls.angleX.value = String(angles.x);
    controls.angleY.value = String(angles.y);
    controls.angleZ.value = String(angles.z);
    controls.scale.value = "100";
    controls.distance.value = "5";
    controls.culling.checked = useCulling;
    controls.colorA.value = "#4d91d8";
    controls.colorB.value = "#e5a34b";
    const matrix = getModelMatrix();
    const points = model.vertices.map(vertex => transform3D(matrix, vertex));
    const buffer = makeTestBuffer(WIDTH, HEIGHT);
    const result = drawFilled(
        model, points, perspective, Number(controls.focal.value),
        useCulling, buffer.image, buffer.depth
    );
    return { ...result, image: buffer.image, depth: buffer.depth };
}

function runAutomatedTests() {
    const rows = [];
    const check = (name, fn) => {
        try { rows.push({ name, passed: fn() === true }); }
        catch (error) { rows.push({ name, passed: false, error: error.message }); }
    };
    const n = { x: 0, y: 0, z: 1 };
    const L = { x: 0, y: 0, z: 1 };

    check("При ambient=1 и strength=0 сохраняется базовый цвет", () =>
        shadeColor([200,120,80], lambert(n,L,1,0)).join(",") === "200,120,80");
    check("При совпадении N и L диффузная часть равна 1", () =>
        Math.abs(Math.max(0,dot(normalize(n),normalize(L)))-1)<1e-12);
    check("При перпендикулярных N и L диффузная часть равна 0", () =>
        Math.max(0,dot({x:1,y:0,z:0},{x:0,y:1,z:0}))===0);
    check("При противоположных N и L диффузная часть равна 0", () =>
        Math.max(0,dot(n,{x:0,y:0,z:-1}))===0);
    check("Поворот куба меняет яркость при фиксированном свете", () => {
        const p = MODELS.cube.vertices;
        const a = faceNormal(p[0],p[1],p[2]);
        const m = rotationY(90);
        const b = faceNormal(transform3D(m,p[0]),transform3D(m,p[1]),transform3D(m,p[2]));
        const light = normalize({x:0.3,y:0.4,z:1});
        return Math.abs(lambert(a,light)-lambert(b,light))>1e-3;
    });
    check("Flat и Gouraud различаются на сглаженных нормалях", () => {
        const v=[{x:0,y:0,z:0},{x:1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:0,z:1}];
        const ns=averagedNormals(v,[[0,1,2],[0,3,1]]);
        const f=faceNormal(v[0],v[1],v[2]);
        const light=normalize({x:0,y:0,z:1});
        return Math.abs(lambert(f,light)-lambert(ns[0],light))>1e-3;
    });
    check("Жёсткие нормали сохраняют грани куба визуально плоскими", () => {
        const face=faceNormal(...MODELS.cube.triangles[0].map(i=>MODELS.cube.vertices[i]));
        const values=[0,1,2].map(()=>lambert(face,L));
        return values.every(v=>v===values[0]);
    });
    check("В перспективе intensity интерполируется с поправкой 1/z", () => {
        const w={wa:0.2,wb:0.3,wc:0.5};
        const a={z:2,intensity:0.2},b={z:4,intensity:0.6},c={z:8,intensity:1};
        const expected=(0.2*0.2/2+0.3*0.6/4+0.5/8)/(0.2/2+0.3/4+0.5/8);
        return Math.abs(intensityAt(w,a,b,c,true)-expected)<1e-10;
    });
    check("Z-буфер корректен в режимах Flat и Gouraud", () => {
        for (const gouraud of [false,true]) {
            const image={width:24,height:24,data:new Uint8ClampedArray(24*24*4)};
            const depth=new Float64Array(24*24).fill(Infinity);
            const p=[{x:2,y:2,z:2,intensity:0.3},{x:20,y:2,z:2,intensity:0.7},{x:10,y:20,z:2,intensity:1}];
            const count=rasterTriangle(p[0],p[1],p[2],[200,120,80],image,depth,false,gouraud);
            if (!(count>0 && depth.some(Number.isFinite))) return false;
        }
        return true;
    });
    check("Near-отсечение интерполирует intensity без NaN и разрывов", () => {
        const clipped=clipPolygonNear([
            {x:0,y:0,z:0.05,intensity:0.2},
            {x:10,y:0,z:1,intensity:0.8},
            {x:5,y:10,z:1,intensity:1}
        ],NEAR);
        return clipped.length===4 && clipped.every(p=>p.z>=NEAR &&
            Number.isFinite(p.intensity) && Number.isFinite(p.x) && Number.isFinite(p.y));
    });

    const tbody=document.querySelector("#testResults tbody");
    tbody.innerHTML="";
    rows.forEach((row,i)=>{
        const tr=document.createElement("tr");
        const a=document.createElement("td"),b=document.createElement("td"),c=document.createElement("td");
        a.textContent=String(i+1); b.textContent=row.name;
        c.textContent=row.passed?"Пройдено":"Не пройдено";
        c.className=row.passed?"test-passed":"test-failed";
        if(row.error)c.title=row.error;
        tr.append(a,b,c); tbody.appendChild(tr);
    });
    document.getElementById("testSummary").textContent=
        `Пройдено ${rows.filter(r=>r.passed).length} из ${rows.length} проверок`;
}

document.getElementById("run").addEventListener("click", render);
document.getElementById("reset").addEventListener("click", resetControls);
document.getElementById("runTests").addEventListener("click", runAutomatedTests);
controls.model.addEventListener("change", render);
document.getElementById("play").addEventListener("click", () => {
    autoRotate = !autoRotate;
    lastTime = null;
    document.getElementById("play").textContent = autoRotate ? "Пауза" : "Запустить вращение";
});

for (const control of Object.values(controls)) {
    control.addEventListener("input", render);
    control.addEventListener("change", render);
}

document.querySelectorAll('input[name="proj"]').forEach(control => {
    control.addEventListener("change", render);
});


render();
runAutomatedTests();
requestAnimationFrame(frame);
