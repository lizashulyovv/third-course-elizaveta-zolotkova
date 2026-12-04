const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const polygon = [
    { x: -120, y: -80 },
    { x: 80, y: -80 },
    { x: 130, y: 40 },
    { x: -40, y: 120 }
];

let transformedPolygon = polygon.map(p => ({ ...p }));

function translation(tx, ty) {
    return [
        [1, 0, tx],
        [0, 1, ty],
        [0, 0, 1]
    ];
}

function scaling(sx, sy) {
    return [
        [sx, 0, 0],
        [0, sy, 0],
        [0, 0, 1]
    ];
}

function rotation(degrees) {
    const angle = degrees * Math.PI / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);

    return [
        [c, -s, 0],
        [s, c, 0],
        [0, 0, 1]
    ];
}

function transformPoint(m, p) {
    return {
        x: m[0][0] * p.x + m[0][1] * p.y + m[0][2],
        y: m[1][0] * p.x + m[1][1] * p.y + m[1][2]
    };
}

function multiplyMatrices(a, b) {
    const result = Array.from(
        { length: 3 },
        () => [0, 0, 0]
    );

    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            for (let k = 0; k < 3; k++) {
                result[i][j] += a[i][k] * b[k][j];
            }
        }
    }

    return result;
}

function getTransformationMatrix() {
    const tx = Number(document.getElementById("tx").value);
    const ty = Number(document.getElementById("ty").value);

    const sx = Number(document.getElementById("sx").value);
    const sy = Number(document.getElementById("sy").value);

    const angle = Number(document.getElementById("angle").value);

    const cx = Number(document.getElementById("cx").value);
    const cy = Number(document.getElementById("cy").value);

    const mode = document.querySelector(
        'input[name="mode"]:checked'
    ).value;

    const move = translation(tx, ty);
    const scale = scaling(sx, sy);
    const rotate = rotation(angle);

    const moveToCenter = translation(cx, cy);
    const moveFromCenter = translation(-cx, -cy);

    const centeredTransformation = multiplyMatrices(
        moveToCenter,
        multiplyMatrices(
            rotate,
            multiplyMatrices(scale, moveFromCenter)
        )
    );

    if (mode === "A") {
        return multiplyMatrices(move, centeredTransformation);
    }

    return multiplyMatrices(centeredTransformation, move);
}

function transformPolygon(matrix) {
    const transformed = polygon.map(p => transformPoint(matrix, p));
    return transformed;
}

function toCanvasCoordinates(p) {
    return {
        x: canvas.width / 2 + p.x,
        y: canvas.height / 2 + p.y
    };
}

function drawPolygon(points, color) {
    if (points.length === 0) {
        return;
    }

    ctx.beginPath();

    const first = toCanvasCoordinates(points[0]);
    ctx.moveTo(first.x, first.y);

    for (let i = 1; i < points.length; i++) {
        const point = toCanvasCoordinates(points[i]);
        ctx.lineTo(point.x, point.y);
    }

    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
}

function drawCenter() {
    const cx = Number(document.getElementById("cx").value);
    const cy = Number(document.getElementById("cy").value);

    const center = toCanvasCoordinates({ x: cx, y: cy });

    ctx.beginPath();
    ctx.arc(center.x, center.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#16a34a";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(center.x - 12, center.y);
    ctx.lineTo(center.x + 12, center.y);
    ctx.moveTo(center.x, center.y - 12);
    ctx.lineTo(center.x, center.y + 12);

    ctx.strokeStyle = "#16a34a";
    ctx.lineWidth = 2;
    ctx.stroke();
}

function drawAxes() {
    ctx.beginPath();

    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);

    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);

    ctx.strokeStyle = "#ddd";
    ctx.lineWidth = 1;
    ctx.stroke();
}

function updateVerticesTable() {
    const table = document.getElementById("verticesTable");
    table.innerHTML = "";

    for (let i = 0; i < polygon.length; i++) {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>P${i}</td>
            <td>${polygon[i].x.toFixed(2)}</td>
            <td>${polygon[i].y.toFixed(2)}</td>
            <td>${transformedPolygon[i].x.toFixed(2)}</td>
            <td>${transformedPolygon[i].y.toFixed(2)}</td>
        `;

        table.appendChild(row);
    }
}

function updateMatrixOutput(matrix) {
    const output = document.getElementById("matrixOutput");
    output.innerHTML = "";

    const matrixElement = document.createElement("div");
    matrixElement.className = "matrix";

    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            const cell = document.createElement("span");
            cell.textContent = matrix[i][j].toFixed(3);
            matrixElement.appendChild(cell);
        }
    }

    output.appendChild(matrixElement);
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawAxes();
    drawPolygon(polygon, "#2563eb");
    drawPolygon(transformedPolygon, "#e87924");
    drawCenter();
}

function applyTransformation() {
    const matrix = getTransformationMatrix();

    transformedPolygon = transformPolygon(matrix);

    draw();
    updateVerticesTable();
    updateMatrixOutput(matrix);
}

function reset() {
    document.getElementById("tx").value = 0;
    document.getElementById("ty").value = 0;

    document.getElementById("sx").value = 1;
    document.getElementById("sy").value = 1;

    document.getElementById("angle").value = 0;

    document.getElementById("cx").value = 0;
    document.getElementById("cy").value = 0;

    document.querySelector(
        'input[name="mode"][value="A"]'
    ).checked = true;

    transformedPolygon = polygon.map(p => ({ ...p }));

    const matrix = getTransformationMatrix();

    draw();
    updateVerticesTable();
    updateMatrixOutput(matrix);
}

document.getElementById("applyButton").addEventListener(
    "click",
    applyTransformation
);

document.getElementById("resetButton").addEventListener(
    "click",
    reset
);

reset();
