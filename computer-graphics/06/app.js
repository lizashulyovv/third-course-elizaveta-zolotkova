const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const info = document.getElementById('info');
const status = document.getElementById('status');
const stageSelect = document.getElementById('stageSelect');
const verticesTable = document.getElementById('verticesTable');
const verticesCount = document.getElementById('verticesCount');

const xminInput = document.getElementById('xminInput');
const xmaxInput = document.getElementById('xmaxInput');
const yminInput = document.getElementById('yminInput');
const ymaxInput = document.getElementById('ymaxInput');
const applyRectButton = document.getElementById('applyRect');

const polygonInput = document.getElementById('polygonInput');
const applyPolygonButton = document.getElementById('applyPolygon');

const testSelect = document.getElementById('testSelect');
const applyTestButton = document.getElementById('applyTest');

let polygon = [
    { x: 100, y: 160 },
    { x: 390, y: 160 },
    { x: 390, y: 240 },
    { x: 300, y: 240 },
    { x: 300, y: 390 },
    { x: 100, y: 390 }
];

let rect = {
    xmin: 180,
    xmax: 620,
    ymin: 120,
    ymax: 430
};

let stages = [];

const stageNames = [
    'Исходный',
    'После LEFT',
    'После RIGHT',
    'После TOP',
    'После BOTTOM'
];

let selectedStage = 4;

const testCases = {
    inside: {
        polygon: [
            { x: 250, y: 180 },
            { x: 450, y: 180 },
            { x: 450, y: 350 },
            { x: 250, y: 350 }
        ]
    },

    outside: {
        polygon: [
            { x: 20, y: 180 },
            { x: 100, y: 180 },
            { x: 100, y: 300 },
            { x: 20, y: 300 }
        ]
    },

    one: {
        polygon: [
            { x: 100, y: 200 },
            { x: 300, y: 200 },
            { x: 300, y: 320 },
            { x: 100, y: 320 }
        ]
    },

    two: {
        polygon: [
            { x: 100, y: 50 },
            { x: 350, y: 50 },
            { x: 350, y: 250 },
            { x: 100, y: 250 }
        ]
    },

    four: {
        polygon: [
            { x: 400, y: 20 },
            { x: 750, y: 275 },
            { x: 400, y: 530 },
            { x: 50, y: 275 }
        ]
    },

    vertex: {
        polygon: [
            { x: 180, y: 250 },
            { x: 350, y: 180 },
            { x: 400, y: 350 }
        ]
    },

    edge: {
        polygon: [
            { x: 180, y: 180 },
            { x: 350, y: 180 },
            { x: 350, y: 300 },
            { x: 180, y: 300 }
        ]
    },

    concave: {
        polygon: [
            { x: 100, y: 180 },
            { x: 400, y: 180 },
            { x: 400, y: 250 },
            { x: 250, y: 250 },
            { x: 250, y: 350 },
            { x: 100, y: 350 }
        ]
    },

    empty: {
        polygon: [
            { x: 200, y: 480 },
            { x: 400, y: 480 },
            { x: 400, y: 520 },
            { x: 200, y: 520 }
        ]
    }
};


function intersectVertical(a, b, xBoundary) {
    const t =
        (xBoundary - a.x) /
        (b.x - a.x);

    return {
        x: xBoundary,
        y: a.y + t * (b.y - a.y)
    };
}


function intersectHorizontal(a, b, yBoundary) {
    const t =
        (yBoundary - a.y) /
        (b.y - a.y);

    return {
        x: a.x + t * (b.x - a.x),
        y: yBoundary
    };
}


function clipAgainstBoundary(
    polygon,
    isInside,
    getIntersection
) {
    const output = [];

    if (polygon.length === 0) {
        return output;
    }

    let s = polygon[polygon.length - 1];

    for (const p of polygon) {
        const sInside = isInside(s);
        const pInside = isInside(p);

        if (sInside && pInside) {
            output.push(p);
        } else if (sInside && !pInside) {
            output.push(getIntersection(s, p));
        } else if (!sInside && pInside) {
            output.push(getIntersection(s, p));
            output.push(p);
        }

        s = p;
    }

    return output;
}


function clipPolygon(polygon, rect) {
    stages = [];

    let result = polygon;

    stages.push(result);

    result = clipAgainstBoundary(
        result,
        p => p.x >= rect.xmin,
        (a, b) =>
            intersectVertical(a, b, rect.xmin)
    );

    stages.push(result);

    if (result.length === 0) {
        stages.push([]);
        stages.push([]);
        stages.push([]);
        return result;
    }

    result = clipAgainstBoundary(
        result,
        p => p.x <= rect.xmax,
        (a, b) =>
            intersectVertical(a, b, rect.xmax)
    );

    stages.push(result);

    if (result.length === 0) {
        stages.push([]);
        stages.push([]);
        return result;
    }

    result = clipAgainstBoundary(
        result,
        p => p.y >= rect.ymin,
        (a, b) =>
            intersectHorizontal(a, b, rect.ymin)
    );

    stages.push(result);

    if (result.length === 0) {
        stages.push([]);
        return result;
    }

    result = clipAgainstBoundary(
        result,
        p => p.y <= rect.ymax,
        (a, b) =>
            intersectHorizontal(a, b, rect.ymax)
    );

    stages.push(result);

    return result;
}


function drawLineBresenham(
    x1,
    y1,
    x2,
    y2,
    color,
    dashed = false
) {
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    x2 = Math.round(x2);
    y2 = Math.round(y2);

    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);

    const sx = x1 < x2 ? 1 : -1;
    const sy = y1 < y2 ? 1 : -1;

    let err = dx - dy;
    let step = 0;

    while (true) {
        const insideCanvas =
            x1 >= 0 &&
            x1 < canvas.width &&
            y1 >= 0 &&
            y1 < canvas.height;

        if (insideCanvas && (!dashed || Math.floor(step / 8) % 2 === 0)) {
            ctx.fillStyle = color;
            ctx.fillRect(x1, y1, 1, 1);
        }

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

        step += 1;
    }
}


function drawPolygonBresenham(
    points,
    color,
    dashed = false
) {
    if (points.length < 2) {
        return;
    }

    for (let i = 0; i < points.length; i += 1) {
        const current = points[i];
        const next = points[(i + 1) % points.length];

        drawLineBresenham(
            current.x,
            current.y,
            next.x,
            next.y,
            color,
            dashed
        );
    }
}


function scanlineFill(points, color) {
    if (points.length < 3) {
        return;
    }

    const minY = Math.max(
        0,
        Math.ceil(Math.min(...points.map(p => p.y)))
    );

    const maxY = Math.min(
        canvas.height - 1,
        Math.floor(Math.max(...points.map(p => p.y)))
    );

    ctx.fillStyle = color;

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

        for (
            let i = 0;
            i + 1 < intersections.length;
            i += 2
        ) {
            const left = Math.max(
                0,
                Math.ceil(intersections[i])
            );

            const right = Math.min(
                canvas.width - 1,
                Math.floor(intersections[i + 1])
            );

            for (let x = left; x <= right; x += 1) {
                ctx.fillRect(x, y, 1, 1);
            }
        }
    }
}


function drawGrid() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#dddddd';
    ctx.lineWidth = 1;

    for (let x = 0; x <= canvas.width; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }

    for (let y = 0; y <= canvas.height; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    ctx.strokeStyle = 'blue';
    ctx.lineWidth = 2;

    ctx.strokeRect(
        rect.xmin,
        rect.ymin,
        rect.xmax - rect.xmin,
        rect.ymax - rect.ymin
    );
}


function draw() {
    clipPolygon(polygon, rect);

    const points = stages[selectedStage];
    const finalPoints = stages[4];

    drawGrid();

    drawPolygonBresenham(
        polygon,
        'orange',
        true
    );

    scanlineFill(
        finalPoints,
        'rgba(0, 160, 80, 0.20)'
    );

    drawPolygonBresenham(
        finalPoints,
        'green'
    );

    if (selectedStage > 0 && selectedStage < 4) {
        drawPolygonBresenham(
            points,
            'purple'
        );
    }

    const stageBadge = document.getElementById('stageBadge');

    if (stageBadge) {
        stageBadge.textContent = stageNames[selectedStage];
    }

    info.textContent =
        'Этап: ' + stageNames[selectedStage] +
        '\nКоличество вершин: ' + points.length;

    verticesCount.textContent =
        'Количество вершин на выбранном этапе: ' + points.length;

    updateVerticesTable();
}


function createStageOptions() {
    stageSelect.innerHTML = '';

    stageNames.forEach((name, index) => {
        const option = document.createElement('option');

        option.value = index;
        option.textContent = name;

        stageSelect.appendChild(option);
    });

    stageSelect.value = selectedStage;
}


function updateVerticesTable() {
    verticesTable.innerHTML = '';

    stageNames.forEach((name, index) => {
        const points = stages[index] || [];

        const row = document.createElement('tr');

        const stageCell = document.createElement('td');
        const countCell = document.createElement('td');
        const coordinatesCell = document.createElement('td');

        stageCell.textContent = name;
        countCell.textContent = points.length;

        if (points.length === 0) {
            coordinatesCell.textContent = '—';
        } else {
            coordinatesCell.textContent = points.map((point, pointIndex) => {
                return (pointIndex + 1) + ': (' +
                    point.x.toFixed(2) + ', ' +
                    point.y.toFixed(2) + ')';
            }).join('; ');
        }

        row.appendChild(stageCell);
        row.appendChild(countCell);
        row.appendChild(coordinatesCell);

        verticesTable.appendChild(row);
    });
}


function applyPolygon() {
    const lines = polygonInput.value.trim().split('\n');

    const newPolygon = [];

    for (const line of lines) {
        const coordinates = line.split(',');

        if (coordinates.length !== 2) {
            status.textContent =
                'Ошибка: введите две координаты для каждой вершины.';
            return;
        }

        const x = Number(coordinates[0].trim());
        const y = Number(coordinates[1].trim());

        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            status.textContent =
                'Ошибка: координаты должны быть числами.';
            return;
        }

        newPolygon.push({
            x: x,
            y: y
        });
    }

    if (newPolygon.length < 3) {
        status.textContent =
            'Для многоугольника необходимо минимум три вершины.';
        return;
    }

    polygon = newPolygon;
    selectedStage = 4;
    stageSelect.value = selectedStage;

    draw();

    status.textContent =
        'Многоугольник успешно построен. Вершин: ' + polygon.length;
}


function applyRectangle() {
    const xmin = Number(xminInput.value);
    const xmax = Number(xmaxInput.value);
    const ymin = Number(yminInput.value);
    const ymax = Number(ymaxInput.value);

    if (
        xminInput.value === '' ||
        xmaxInput.value === '' ||
        yminInput.value === '' ||
        ymaxInput.value === ''
    ) {
        status.textContent = 'Заполните все поля координат.';
        return;
    }

    if (
        !Number.isFinite(xmin) ||
        !Number.isFinite(xmax) ||
        !Number.isFinite(ymin) ||
        !Number.isFinite(ymax)
    ) {
        status.textContent = 'Введите корректные числа.';
        return;
    }

    if (xmin >= xmax || ymin >= ymax) {
        status.textContent =
            'Ошибка: xmin должен быть меньше xmax, а ymin меньше ymax.';
        return;
    }

    rect = {
        xmin: xmin,
        xmax: xmax,
        ymin: ymin,
        ymax: ymax
    };

    draw();

    status.textContent = 'Окно отсечения обновлено.';
}


function runTest() {
    const testName = testSelect.value;

    if (testName === '') {
        status.textContent = 'Сначала выберите тест.';
        return;
    }

    polygon = testCases[testName].polygon.map(point => ({
        x: point.x,
        y: point.y
    }));

    rect = {
        xmin: 180,
        xmax: 620,
        ymin: 120,
        ymax: 430
    };

    xminInput.value = rect.xmin;
    xmaxInput.value = rect.xmax;
    yminInput.value = rect.ymin;
    ymaxInput.value = rect.ymax;

    polygonInput.value = polygon
        .map(point => point.x + ', ' + point.y)
        .join('\n');

    selectedStage = 4;
    stageSelect.value = selectedStage;
    draw();
    status.textContent =
        'Тест выполнен. Количество вершин: ' + stages[4].length;
}


stageSelect.addEventListener('change', function() {
    selectedStage = Number(stageSelect.value);

    draw();
});

applyRectButton.addEventListener('click', applyRectangle);
applyPolygonButton.addEventListener('click', applyPolygon);
applyTestButton.addEventListener('click', runTest);

createStageOptions();
draw();
