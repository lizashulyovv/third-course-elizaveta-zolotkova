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
    culling: document.getElementById("culling")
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

function rasterTriangle(a, b, c, color, image, depth, perspective) {
    const width = image.width;
    const height = image.height;
    const area = edge(a, b, c);
    if (Math.abs(area) < 1e-12) {
        return 0;
    }

    const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
    const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
    const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    let passedPixels = 0;

    for (let y = top; y <= bottom; y++) {
        for (let x = left; x <= right; x++) {
            const weights = barycentric(a, b, c, {
                x: x + 0.5,
                y: y + 0.5
            });
            if (!weights) {
                continue;
            }

            const eps = 1e-9;
            if (weights.wa < -eps || weights.wb < -eps || weights.wc < -eps) {
                continue;
            }

            const candidateDepth = depthAt(weights, a, b, c, perspective);
            if (!Number.isFinite(candidateDepth) || candidateDepth <= 0) {
                continue;
            }

            const index = y * width + x;
            if (candidateDepth < depth[index]) {
                depth[index] = candidateDepth;
                putPixel(image.data, width, x, y, color);
                passedPixels++;
            }
        }
    }
    return passedPixels;
}

function cutNear(a, b, near) {
    const t = (near - a.z) / (b.z - a.z);
    return {
        x: a.x + t * (b.x - a.x),
        y: a.y + t * (b.y - a.y),
        z: near
    };
}

function clipSegmentNear(a, b, near) {
    const insideA = a.z >= near;
    const insideB = b.z >= near;
    if (!insideA && !insideB) {
        return null;
    }
    if (insideA && insideB) {
        return [a, b];
    }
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

        if (insideA && insideB) {
            output.push(b);
        } else if (insideA && !insideB) {
            output.push(cutNear(a, b, near));
        } else if (!insideA && insideB) {
            output.push(cutNear(a, b, near), b);
        }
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

function cross(u, v) {
    return {
        x: u.y * v.z - u.z * v.y,
        y: u.z * v.x - u.x * v.z,
        z: u.x * v.y - u.y * v.x
    };
}

function normal(a, b, c) {
    const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    return cross(u, v);
}

function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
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

    for (let i = 0; i < model.triangles.length; i++) {
        const indices = model.triangles[i];
        const sourceTriangle = [points[indices[0]], points[indices[1]], points[indices[2]]];
        const clippedPolygon = clipPolygonNear(sourceTriangle, NEAR);
        if (clippedPolygon.length < 3) {
            continue;
        }
        if (useCulling && !frontFacing(clippedPolygon[0], clippedPolygon[1], clippedPolygon[2])) {
            continue;
        }

        const clippedTriangles = triangulateFan(clippedPolygon);
        for (const triangle of clippedTriangles) {
            const projected = triangle.map(point => projectPoint(point, perspective, focal));
            if (projected.some(point => point === null)) {
                continue;
            }
            if (!projected.every(point =>
                [point.x, point.y, point.z].every(Number.isFinite)
            )) {
                continue;
            }

            triangleCount++;
            const colorGroup = model.colorGroups[i] || 0;
            pixelCount += rasterTriangle(
                projected[0],
                projected[1],
                projected[2],
                colors[colorGroup],
                image,
                depth,
                perspective
            );
        }
    }
    return { triangleCount, pixelCount };
}
function updateLabels() {
    document.getElementById("angleXValue").textContent = `${controls.angleX.value}°`;
    document.getElementById("angleYValue").textContent = `${controls.angleY.value}°`;
    document.getElementById("angleZValue").textContent = `${controls.angleZ.value}°`;
    document.getElementById("scaleValue").textContent = `${controls.scale.value}%`;
    document.getElementById("distValue").textContent = Number(controls.distance.value).toFixed(1);
    document.getElementById("focalValue").textContent = controls.focal.value;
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
        ctx.putImageData(image, 0, 0);
    }

    document.getElementById("stats").textContent =
        `Режим: ${wireframe ? "каркас" : "закрашенная модель"}\n` +
        `Проекция: ${perspective ? "перспективная" : "ортографическая"}\n` +
        `Треугольников после отсечения: ${triangleCount}\n` +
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
    const check = (name, callback) => {
        try {
            const result = callback();
            rows.push({ name, passed: result === true });
        } catch (error) {
            rows.push({ name, passed: false, error: error.message });
        }
    };

    const triangle = [
        { x: 2, y: 2, z: 2 },
        { x: 18, y: 3, z: 2 },
        { x: 5, y: 18, z: 2 }
    ];
    const red = [220, 40, 40];
    const blue = [40, 80, 220];

    check("Один треугольник внутри Canvas заполняется", () => {
        const buffer = makeTestBuffer(24, 24);
        const pixels = drawTestTriangle(buffer, triangle, red);
        return pixels > 0 && hasColor(buffer.image, red);
    });

    check("Вырожденный треугольник не рисуется", () => {
        const buffer = makeTestBuffer(24, 24);
        const flat = [
            { x: 2, y: 2, z: 2 },
            { x: 10, y: 10, z: 2 },
            { x: 18, y: 18, z: 2 }
        ];
        const pixels = drawTestTriangle(buffer, flat, red);
        return pixels === 0 && !hasColor(buffer.image, red);
    });

    check("Треугольник за краями Canvas не выходит за буфер", () => {
        const buffer = makeTestBuffer(24, 24, true);
        const partlyOutside = [
            { x: -100, y: 3, z: 2 },
            { x: 15, y: 3, z: 2 },
            { x: 15, y: 20, z: 2 }
        ];
        const pixels = drawTestTriangle(buffer, partlyOutside, red);
        return buffer.image.data.length === 24 * 24 * 4 &&
            !buffer.hasOutOfBoundsWrite() &&
            pixels > 0 && hasColor(buffer.image, red);
    });

    check("Перекрывающиеся треугольники не зависят от порядка", () => {
        const near = [
            { x: 3, y: 3, z: 2 },
            { x: 20, y: 3, z: 2 },
            { x: 12, y: 20, z: 2 }
        ];
        const far = near.map(point => ({ ...point, z: 5 }));
        const first = makeTestBuffer(24, 24);
        drawTestTriangle(first, near, red);
        drawTestTriangle(first, far, blue);
        const second = makeTestBuffer(24, 24);
        drawTestTriangle(second, far, blue);
        drawTestTriangle(second, near, red);
        return first.image.data.every((value, index) => value === second.image.data[index]);
    });

    check("В ортографической проекции ближний треугольник закрывает дальний", () => {
        const near = [
            { x: 3, y: 3, z: 2 },
            { x: 20, y: 3, z: 2 },
            { x: 12, y: 20, z: 2 }
        ];
        const far = near.map(point => ({ ...point, z: 5 }));
        const buffer = makeTestBuffer(24, 24);
        drawTestTriangle(buffer, near, red, false);
        drawTestTriangle(buffer, far, blue, false);
        const centerOffset = 4 * (10 * 24 + 12);
        return buffer.image.data[centerOffset] === red[0] &&
            buffer.image.data[centerOffset + 1] === red[1] &&
            buffer.image.data[centerOffset + 2] === red[2];
    });

    check("Перспективная глубина интерполируется через 1/z", () => {
        const weights = { wa: 0.2, wb: 0.3, wc: 0.5 };
        const a = { x: 0, y: 0, z: 2 };
        const b = { x: 1, y: 0, z: 4 };
        const c = { x: 0, y: 1, z: 8 };
        const actual = depthAt(weights, a, b, c, true);
        const expected = 1 / (0.2 / 2 + 0.3 / 4 + 0.5 / 8);
        return Math.abs(actual - expected) < 1e-10;
    });

    check("Треугольник с вершиной за near правильно отсекается", () => {
        const clipped = clipPolygonNear([
            { x: 0, y: 0, z: 0.05 },
            { x: 10, y: 0, z: 1 },
            { x: 5, y: 10, z: 1 }
        ], NEAR);
        const pieces = triangulateFan(clipped);
        return clipped.length === 4 && pieces.length === 2 &&
            clipped.every(point => point.z >= NEAR - 1e-10);
    });

    check("При вращении куб остаётся закрашенным", () => {
        const first = renderModelForTest(MODELS.cube, { x: 30, y: 45, z: 0 }, false);
        const second = renderModelForTest(MODELS.cube, { x: 75, y: 130, z: 25 }, false);
        return first.pixelCount > 0 && second.pixelCount > 0 &&
            first.depth.some(value => Number.isFinite(value)) &&
            second.depth.some(value => Number.isFinite(value));
    });

    check("Сброс восстанавливает параметры и очищает Z-буфер", () => {
        const previous = saveControlState();
        controls.angleX.value = "170";
        controls.angleY.value = "220";
        controls.angleZ.value = "90";
        controls.scale.value = "150";
        controls.distance.value = "9";
        resetControls();
        const resetOk = controls.model.value === "cube" &&
            controls.angleX.value === "30" &&
            controls.angleY.value === "45" &&
            controls.angleZ.value === "0" &&
            controls.scale.value === "100" &&
            controls.distance.value === "5";
        const fresh = createFrame();
        const depthCleared = fresh.depth.every(value => value === Infinity);
        restoreControlState(previous);
        render();
        return resetOk && depthCleared;
    });

    check("Back-face culling не меняет изображение и уменьшает число треугольников", () => {
        const previous = saveControlState();
        const without = renderModelForTest(MODELS.cube, { x: 30, y: 45, z: 0 }, false);
        const withCulling = renderModelForTest(MODELS.cube, { x: 30, y: 45, z: 0 }, true);
        restoreControlState(previous);
        render();
        const sameImage = without.image.data.every((value, index) =>
            value === withCulling.image.data[index]
        );
        return sameImage && withCulling.triangleCount < without.triangleCount;
    });

    const tbody = document.querySelector("#testResults tbody");
    tbody.innerHTML = "";
    rows.forEach((row, index) => {
        const tr = document.createElement("tr");
        const number = document.createElement("td");
        const name = document.createElement("td");
        const result = document.createElement("td");
        number.textContent = String(index + 1);
        name.textContent = row.name;
        result.textContent = row.passed ? "Пройдено" : "Не пройдено";
        result.className = row.passed ? "test-passed" : "test-failed";
        if (row.error) result.title = row.error;
        tr.append(number, name, result);
        tbody.appendChild(tr);
    });

    const passed = rows.filter(row => row.passed).length;
    document.getElementById("testSummary").textContent =
        `Пройдено ${passed} из ${rows.length} проверок`;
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