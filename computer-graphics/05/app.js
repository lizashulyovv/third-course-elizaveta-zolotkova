const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const COLS = 40;
const ROWS = 30;
const CELL_SIZE = 20;

const EMPTY = 0;
const BORDER = 1;
const FILLED = 2;

const grid = [];

const polygon = [
    { x: 5, y: 5 },
    { x: 15, y: 5 },
    { x: 15, y: 15 },
    { x: 10, y: 10 },
    { x: 5, y: 15 }
];

let fillOrder = [];
let scanlineResult = [];
let currentMethod = "flood";
let currentStep = 0;
let currentPolygon = polygon;
let currentRow = 10;
let currentOpenContour = false;

for (let y = 0; y < ROWS; y += 1) {
    const row = [];

    for (let x = 0; x < COLS; x += 1) {
        row.push(EMPTY);
    }

    grid.push(row);
}

const controls = document.createElement("div");
canvas.after(controls);

const methodSelect = document.createElement("select");
methodSelect.innerHTML = `
    <option value="flood">Flood Fill</option>
    <option value="scanline">Scanline Fill</option>
`;

const startButton = document.createElement("button");
startButton.textContent = "Выполнить заливку";

const resetButton = document.createElement("button");
resetButton.textContent = "Сбросить";

const stepSlider = document.createElement("input");
stepSlider.type = "range";
stepSlider.min = "0";
stepSlider.max = "0";
stepSlider.value = "0";

const stepValue = document.createElement("span");
stepValue.textContent = "0";

const rowInput = document.createElement("input");
rowInput.type = "number";
rowInput.min = "0";
rowInput.max = String(ROWS - 1);
rowInput.value = String(currentRow);

const rowButton = document.createElement("button");
rowButton.textContent = "Показать строку";

const testSelect = document.createElement("select");
testSelect.innerHTML = `
    <option value="rectangle">1. Прямоугольник</option>
    <option value="triangle">2. Треугольник</option>
    <option value="convex">3. Выпуклый многоугольник</option>
    <option value="concave">4. Невыпуклый многоугольник</option>
    <option value="horizontal">5. Горизонтальное ребро</option>
    <option value="vertex">6. Строка через вершину</option>
    <option value="inside">7. Flood Fill изнутри</option>
    <option value="outside">8. Flood Fill снаружи</option>
    <option value="open">9. Незамкнутый контур</option>
`;

const testButton = document.createElement("button");
testButton.textContent = "Запустить тест";

const compareButton = document.createElement("button");
compareButton.textContent = "Сравнить алгоритмы";

const info = document.createElement("p");
const table = document.createElement("pre");
const results = document.createElement("pre");

controls.style.marginTop = "15px";

function addControl(label, element) {
    const wrapper = document.createElement("p");
    const text = document.createElement("label");

    text.textContent = label + " ";
    text.appendChild(element);

    wrapper.appendChild(text);
    controls.appendChild(wrapper);
}

addControl("Метод:", methodSelect);
addControl("Шаг заливки:", stepSlider);
addControl("Количество шагов:", stepValue);

controls.appendChild(startButton);
controls.appendChild(resetButton);

addControl("Строка Y:", rowInput);
controls.appendChild(rowButton);

addControl("Тест:", testSelect);
controls.appendChild(testButton);
controls.appendChild(compareButton);

controls.appendChild(info);
controls.appendChild(table);
controls.appendChild(results);

function createGrid() {
    const newGrid = [];

    for (let y = 0; y < ROWS; y += 1) {
        const row = [];

        for (let x = 0; x < COLS; x += 1) {
            row.push(EMPTY);
        }

        newGrid.push(row);
    }

    return newGrid;
}

function clearGrid() {
    for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < COLS; x += 1) {
            grid[y][x] = EMPTY;
        }
    }

    fillOrder = [];
    scanlineResult = [];
    currentStep = 0;
}

function drawGrid() {
    ctx.beginPath();

    for (let x = 0; x <= COLS; x += 1) {
        ctx.moveTo(x * CELL_SIZE, 0);
        ctx.lineTo(x * CELL_SIZE, canvas.height);
    }

    for (let y = 0; y <= ROWS; y += 1) {
        ctx.moveTo(0, y * CELL_SIZE);
        ctx.lineTo(canvas.width, y * CELL_SIZE);
    }

    ctx.stroke();
}

function drawCells() {
    for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < COLS; x += 1) {
            if (grid[y][x] === BORDER) {
                ctx.fillStyle = "black";
                ctx.fillRect(
                    x * CELL_SIZE,
                    y * CELL_SIZE,
                    CELL_SIZE,
                    CELL_SIZE
                );
            }

            if (grid[y][x] === FILLED) {
                ctx.fillStyle = "blue";
                ctx.fillRect(
                    x * CELL_SIZE,
                    y * CELL_SIZE,
                    CELL_SIZE,
                    CELL_SIZE
                );
            }
        }
    }
}

function drawPolygon(points, close = true, targetGrid = grid) {
    const count = close ? points.length : points.length - 1;

    for (let i = 0; i < count; i += 1) {
        const current = points[i];
        const next = points[(i + 1) % points.length];

        drawLine(
            current.x,
            current.y,
            next.x,
            next.y,
            targetGrid
        );
    }
}

function drawLine(x1, y1, x2, y2, targetGrid = grid) {
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);

    const sx = x1 < x2 ? 1 : -1;
    const sy = y1 < y2 ? 1 : -1;

    let err = dx - dy;

    while (true) {
        if (
            x1 < 0 || x1 >= COLS ||
            y1 < 0 || y1 >= ROWS
        ) {
            break;
        }

        targetGrid[y1][x1] = BORDER;

        if (x1 === x2 && y1 === y2) {
            break;
        }

        const e2 = 2 * err;

        if (e2 > -dy) {
            err -= dy;
            x1 += sx;
        }

        if (e2 < dx) {
            err += dx;
            y1 += sy;
        }
    }
}

function floodFill(startX, startY, targetGrid = grid) {
    const order = [];

    if (
        startX < 0 || startX >= COLS ||
        startY < 0 || startY >= ROWS
    ) {
        return order;
    }

    if (targetGrid[startY][startX] !== EMPTY) {
        return order;
    }

    const queue = [[startX, startY]];

    targetGrid[startY][startX] = FILLED;
    order.push([startX, startY]);

    let head = 0;

    while (head < queue.length) {
        const current = queue[head];

        head += 1;

        const x = current[0];
        const y = current[1];

        const neighbors = [
            [x + 1, y],
            [x - 1, y],
            [x, y + 1],
            [x, y - 1]
        ];

        for (let i = 0; i < neighbors.length; i += 1) {
            const neighborX = neighbors[i][0];
            const neighborY = neighbors[i][1];

            if (
                neighborX < 0 || neighborX >= COLS ||
                neighborY < 0 || neighborY >= ROWS
            ) {
                continue;
            }

            if (targetGrid[neighborY][neighborX] !== EMPTY) {
                continue;
            }

            queue.push([neighborX, neighborY]);

            targetGrid[neighborY][neighborX] = FILLED;

            order.push([neighborX, neighborY]);
        }
    }

    return order;
}

function scanlineFill(points, targetGrid = grid) {
    const result = [];
    const minY = Math.max(0, Math.min(...points.map(p => p.y)));
    const maxY = Math.min(ROWS - 1, Math.max(...points.map(p => p.y)));

    for (let y = minY; y <= maxY; y += 1) {
        const intersections = [];

        for (let i = 0; i < points.length; i += 1) {
            const current = points[i];
            const next = points[(i + 1) % points.length];

            if (current.y === next.y) {
                continue;
            }

            const lowerY = Math.min(current.y, next.y);
            const upperY = Math.max(current.y, next.y);

            if (y >= lowerY && y < upperY) {
                const x = current.x +
                    (y - current.y) *
                    (next.x - current.x) /
                    (next.y - current.y);

                intersections.push(x);
            }
        }

        intersections.sort((a, b) => a - b);

        const intervals = [];

        for (let i = 0; i + 1 < intersections.length; i += 2) {
            const left = Math.ceil(intersections[i]);
            const right = Math.floor(intersections[i + 1]);

            intervals.push([left, right]);

            for (let x = left; x <= right; x += 1) {
                if (
                    x >= 0 && x < COLS &&
                    targetGrid[y][x] === EMPTY
                ) {
                    targetGrid[y][x] = FILLED;
                    result.push([x, y]);
                }
            }
        }

        scanlineResult.push({
            y: y,
            intersections: intersections,
            intervals: intervals
        });
    }

    return result;
}

function render(step = fillOrder.length) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < COLS; x += 1) {
            grid[y][x] = EMPTY;
        }
    }

    drawPolygon(currentPolygon, !currentOpenContour);

    const order = fillOrder;

    for (let i = 0; i < Math.min(step, order.length); i += 1) {
        const x = order[i][0];
        const y = order[i][1];

        if (grid[y][x] === EMPTY) {
            grid[y][x] = FILLED;
        }
    }

    drawGrid();
    drawCells();

    stepValue.textContent = String(step);
}

function showScanlineTable(y) {
    const row = scanlineResult.find(item => item.y === y);

    if (!row) {
        table.textContent = "Для этой строки пересечений нет.";
        return;
    }

    const intersections = row.intersections
        .map(x => Number(x.toFixed(2)))
        .join(", ");

    const intervals = row.intervals
        .map(interval => interval[0] + ".." + interval[1])
        .join(", ");

    table.textContent =
        "y = " + y + "\n" +
        "Пересечения X: " + intersections + "\n" +
        "Интервалы заполнения: " + intervals;
}

function prepareFill() {
    clearGrid();

    drawPolygon(currentPolygon, !currentOpenContour);

    if (currentMethod === "flood") {
        fillOrder = floodFill(7, 7);
    } else {
        scanlineResult = [];
        fillOrder = scanlineFill(currentPolygon);
    }

    stepSlider.min = "0";
    stepSlider.max = String(fillOrder.length);
    stepSlider.value = String(fillOrder.length);

    currentStep = fillOrder.length;

    render(currentStep);

    info.textContent =
        "Закрашено ячеек: " + fillOrder.length;

    if (currentMethod === "scanline") {
        showScanlineTable(Number(rowInput.value));
    } else {
        table.textContent = "";
    }
}

function reset() {
    clearGrid();

    stepSlider.max = "0";
    stepSlider.value = "0";

    stepValue.textContent = "0";

    drawPolygon(currentPolygon, !currentOpenContour);
    drawGrid();
    drawCells();

    info.textContent = "Заливка сброшена.";
    table.textContent = "";
    results.textContent = "";
}

function getTestPolygon(name) {
    currentOpenContour = false;

    if (name === "rectangle") {
        return [
            { x: 5, y: 5 },
            { x: 15, y: 5 },
            { x: 15, y: 12 },
            { x: 5, y: 12 }
        ];
    }

    if (name === "triangle") {
        return [
            { x: 5, y: 5 },
            { x: 15, y: 5 },
            { x: 10, y: 15 }
        ];
    }

    if (name === "convex") {
        return [
            { x: 10, y: 3 },
            { x: 17, y: 8 },
            { x: 14, y: 16 },
            { x: 6, y: 16 },
            { x: 3, y: 8 }
        ];
    }

    if (name === "concave") {
        return polygon;
    }

    if (name === "horizontal") {
        return [
            { x: 5, y: 5 },
            { x: 15, y: 5 },
            { x: 15, y: 15 },
            { x: 5, y: 15 }
        ];
    }

    if (name === "vertex") {
        return [
            { x: 5, y: 5 },
            { x: 15, y: 5 },
            { x: 15, y: 15 },
            { x: 10, y: 10 },
            { x: 5, y: 15 }
        ];
    }

    if (name === "inside") {
        return polygon;
    }

    if (name === "outside") {
        return polygon;
    }

    if (name === "open") {
        currentOpenContour = true;

        return [
            { x: 5, y: 5 },
            { x: 15, y: 5 },
            { x: 15, y: 15 },
            { x: 5, y: 15 }
        ];
    }

    return polygon;
}

function runTest(name) {
    currentPolygon = getTestPolygon(name);

    clearGrid();

    drawPolygon(currentPolygon, !currentOpenContour);

    if (name === "inside") {
        currentMethod = "flood";
        methodSelect.value = "flood";
        fillOrder = floodFill(7, 7);
    } else if (name === "outside") {
        currentMethod = "flood";
        methodSelect.value = "flood";
        fillOrder = floodFill(25, 20);
    } else if (name === "open") {
        currentMethod = "flood";
        methodSelect.value = "flood";
        fillOrder = floodFill(7, 7);
    } else {
        currentMethod = "scanline";
        methodSelect.value = "scanline";
        fillOrder = scanlineFill(currentPolygon);
    }

    stepSlider.max = String(fillOrder.length);
    stepSlider.value = String(fillOrder.length);

    currentStep = fillOrder.length;

    render(currentStep);

    info.textContent =
        "Тест: " + testSelect.options[testSelect.selectedIndex].text +
        "\nЗакрашено ячеек: " + fillOrder.length;

    if (currentMethod === "scanline") {
        const testRow = name === "vertex" ? 10 : 8;

        rowInput.value = String(testRow);
        showScanlineTable(testRow);
    } else {
        table.textContent = "";
    }

    if (name === "outside") {
        info.textContent +=
            "\nСтарт снаружи: алгоритм заполнил внешнюю область, " +
            "поскольку замкнутый контур её не отделяет от сетки.";
    }

    if (name === "open") {
        info.textContent +=
            "\nКонтур разомкнут: заливка может выйти наружу " +
            "через разрыв.";
    }
}

function countCells(targetGrid, value) {
    let count = 0;

    for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < COLS; x += 1) {
            if (targetGrid[y][x] === value) {
                count += 1;
            }
        }
    }

    return count;
}

function compareAlgorithms() {
    const repetitions = 100;

    const floodGrid = createGrid();
    drawPolygon(currentPolygon, true, floodGrid);

    const scanGrid = createGrid();
    drawPolygon(currentPolygon, true, scanGrid);

    let floodSteps = 0;
    let scanSteps = 0;

    const floodStart = performance.now();

    for (let i = 0; i < repetitions; i += 1) {
        const testGrid = createGrid();
        drawPolygon(currentPolygon, true, testGrid);

        const order = floodFill(7, 7, testGrid);
        floodSteps = order.length;
    }

    const floodTime = (performance.now() - floodStart) / repetitions;

    const scanStart = performance.now();

    for (let i = 0; i < repetitions; i += 1) {
        const testGrid = createGrid();
        drawPolygon(currentPolygon, true, testGrid);

        scanlineResult = [];

        const order = scanlineFill(currentPolygon, testGrid);
        scanSteps = order.length;
    }

    const scanTime = (performance.now() - scanStart) / repetitions;

    floodFill(7, 7, floodGrid);
    scanlineResult = [];
    scanlineFill(currentPolygon, scanGrid);

    const floodCount = countCells(floodGrid, FILLED);
    const scanCount = countCells(scanGrid, FILLED);

    results.textContent =
        "Сравнение алгоритмов (" + repetitions + " запусков)\n\n" +
        "Метод          | Flood Fill | Scanline Fill\n" +
        "Закрашено      | " + floodCount + "          | " + scanCount + "\n" +
        "Обработано     | " + floodSteps + "          | " + scanSteps + "\n" +
        "Среднее время  | " + floodTime.toFixed(4) + " мс | " +
        scanTime.toFixed(4) + " мс\n\n";
}

stepSlider.addEventListener("input", () => {
    currentStep = Number(stepSlider.value);
    render(currentStep);
});

startButton.addEventListener("click", () => {
    currentMethod = methodSelect.value;
    currentOpenContour = false;
    prepareFill();
});

resetButton.addEventListener("click", reset);

methodSelect.addEventListener("change", () => {
    currentMethod = methodSelect.value;
    reset();
});

rowButton.addEventListener("click", () => {
    currentRow = Number(rowInput.value);
    showScanlineTable(currentRow);
});

testButton.addEventListener("click", () => {
    runTest(testSelect.value);
});

compareButton.addEventListener("click", compareAlgorithms);

drawPolygon(currentPolygon);
drawGrid();
drawCells();

info.textContent = "Выбери метод заливки и нажми «Запустить заливку».";
