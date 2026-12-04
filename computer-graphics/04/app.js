const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const INSIDE = 0;
const LEFT = 1;
const RIGHT = 2;
const BOTTOM = 4;
const TOP = 8;

function getRect() {
    return {
        xmin: Number(document.getElementById('xmin').value),
        ymin: Number(document.getElementById('ymin').value),
        xmax: Number(document.getElementById('xmax').value),
        ymax: Number(document.getElementById('ymax').value)
    };
}

function checkRect(rect) {
    if (rect.xmin >= rect.xmax || rect.ymin >= rect.ymax) {
        alert('Неверные границы окна отсечения');
        return false;
    }

    return true;
}

function drawRect(rect) {
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 2;
    ctx.strokeRect(
        rect.xmin,
        rect.ymin,
        rect.xmax - rect.xmin,
        rect.ymax - rect.ymin
    );
}

function drawLine(x1, y1, x2, y2, color, width) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
}

function getLine() {
    return {
        x1: Number(document.getElementById('x1').value),
        y1: Number(document.getElementById('y1').value),
        x2: Number(document.getElementById('x2').value),
        y2: Number(document.getElementById('y2').value)
    };
}

function getCode(x, y, rect) {
    let code = INSIDE;

    if (x < rect.xmin) {
        code |= LEFT;
    } else if (x > rect.xmax) {
        code |= RIGHT;
    }

    if (y < rect.ymin) {
        code |= TOP;
    } else if (y > rect.ymax) {
        code |= BOTTOM;
    }

    return code;
}

function codeToString(code) {
    return code.toString(2).padStart(4, '0');
}

function showCodes(x1, y1, x2, y2, rect) {
    const code1 = getCode(x1, y1, rect);
    const code2 = getCode(x2, y2, rect);

    document.getElementById('codes').textContent =
        `A: ${codeToString(code1)}    B: ${codeToString(code2)}`;
}

let lastIterations = [];

function clipLine(x1, y1, x2, y2, rect) {
    let code1 = getCode(x1, y1, rect);
    let code2 = getCode(x2, y2, rect);

    lastIterations = [];

    let accepted = false;

    while (true) {
        const step = {
            x1, y1, code1,
            x2, y2, code2,
            action: ''
        };

        if ((code1 | code2) === 0) {
            accepted = true;
            step.action = 'ACCEPT';
            lastIterations.push(step);
            break;
        }

        if ((code1 & code2) !== 0) {
            step.action = 'REJECT';
            lastIterations.push(step);
            break;
        }

        const codeOut = code1 !== 0 ? code1 : code2;

        let x;
        let y;

        if (codeOut & TOP) {
            const t = (rect.ymin - y1) / (y2 - y1);
            x = x1 + t * (x2 - x1);
            y = rect.ymin;
            step.action = 'Пересечение TOP';
        } else if (codeOut & BOTTOM) {
            const t = (rect.ymax - y1) / (y2 - y1);
            x = x1 + t * (x2 - x1);
            y = rect.ymax;
            step.action = 'Пересечение BOTTOM';
        } else if (codeOut & RIGHT) {
            const t = (rect.xmax - x1) / (x2 - x1);
            x = rect.xmax;
            y = y1 + t * (y2 - y1);
            step.action = 'Пересечение RIGHT';
        } else {
            const t = (rect.xmin - x1) / (x2 - x1);
            x = rect.xmin;
            y = y1 + t * (y2 - y1);
            step.action = 'Пересечение LEFT';
        }

        lastIterations.push(step);

        if (codeOut === code1) {
            x1 = x;
            y1 = y;
            code1 = getCode(x1, y1, rect);
        } else {
            x2 = x;
            y2 = y;
            code2 = getCode(x2, y2, rect);
        }
    }

    if (!accepted) {
        return null;
    }

    return { x1, y1, x2, y2 };
}

function showIterations(iterations) {
    const tbody = document.getElementById('iterations');
    tbody.innerHTML = '';

    iterations.forEach((item, index) => {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${index + 1}</td>
            <td>(${item.x1.toFixed(1)}, ${item.y1.toFixed(1)})</td>
            <td>${codeToString(item.code1)}</td>
            <td>(${item.x2.toFixed(1)}, ${item.y2.toFixed(1)})</td>
            <td>${codeToString(item.code2)}</td>
            <td>${item.action}</td>
        `;

        tbody.appendChild(row);
    });
}

function drawScene(lines) {
    const rect = getRect();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawRect(rect);

    lines.forEach(line => {
        drawLine(
            line.x1,
            line.y1,
            line.x2,
            line.y2,
            'gray',
            1
        );

        const result = clipLine(
            line.x1,
            line.y1,
            line.x2,
            line.y2,
            rect
        );

        if (result !== null) {
            drawLine(
                result.x1,
                result.y1,
                result.x2,
                result.y2,
                'green',
                3
            );
        }
    });
}

function clipCurrentLine() {
    const rect = getRect();

    if (!checkRect(rect)) {
        return;
    }

    const line = getLine();

    showCodes(
        line.x1,
        line.y1,
        line.x2,
        line.y2,
        rect
    );

    const result = clipLine(
        line.x1,
        line.y1,
        line.x2,
        line.y2,
        rect
    );

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawRect(rect);

    drawLine(
        line.x1,
        line.y1,
        line.x2,
        line.y2,
        'gray',
        1
    );

    if (result !== null) {
        drawLine(
            result.x1,
            result.y1,
            result.x2,
            result.y2,
            'green',
            3
        );
    }

    showIterations(lastIterations);
}

document.getElementById('clipButton').addEventListener(
    'click',
    clipCurrentLine
);

document.getElementById('xmin').addEventListener('change', clipCurrentLine);
document.getElementById('ymin').addEventListener('change', clipCurrentLine);
document.getElementById('xmax').addEventListener('change', clipCurrentLine);
document.getElementById('ymax').addEventListener('change', clipCurrentLine);

document.getElementById('testsButton').addEventListener('click', function () {
    const rect = getRect();

    if (!checkRect(rect)) {
        return;
    }

    const tests = [
        {
            name: 'Полностью внутри окна',
            line: [200, 150, 400, 250],
            expected: 'ACCEPT'
        },
        {
            name: 'Полностью слева',
            line: [20, 140, 80, 260],
            expected: 'REJECT'
        },
        {
            name: 'Полностью сверху',
            line: [180, 20, 420, 70],
            expected: 'REJECT'
        },
        {
            name: 'Пересекает одну границу',
            line: [80, 180, 250, 180],
            expected: 'CLIPPED'
        },
        {
            name: 'Пересекает две противоположные границы',
            line: [80, 150, 520, 250],
            expected: 'CLIPPED'
        },
        {
            name: 'Проходит через угол',
            line: [50, 50, 250, 150],
            expected: 'CLIPPED'
        },
        {
            name: 'Вертикальный отрезок',
            line: [300, 30, 300, 360],
            expected: 'CLIPPED'
        },
        {
            name: 'Горизонтальный отрезок',
            line: [50, 200, 550, 200],
            expected: 'CLIPPED'
        },
        {
            name: 'Обе точки снаружи,но отрезок проходит через окно',
            line: [50, 350, 550, 50],
            expected: 'CLIPPED'
        }
    ];

    const tbody = document.getElementById('tests');
    tbody.innerHTML = '';

    tests.forEach(test => {
        const result = clipLine(...test.line, rect);

        let actual;

        if (result === null) {
            actual = 'REJECT';
        } else {
            const changed =
                result.x1 !== test.line[0] ||
                result.y1 !== test.line[1] ||
                result.x2 !== test.line[2] ||
                result.y2 !== test.line[3];

            actual = changed ? 'CLIPPED' : 'ACCEPT';
        }

        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${test.name}</td>
            <td>${actual} ${actual === test.expected ? '✓' : '✗'}</td>
        `;

        tbody.appendChild(row);
    });
});

document.getElementById('polylineButton').addEventListener('click', function () {
    const rect = getRect();

    if (!checkRect(rect)) {
        return;
    }

    const points = [
        { x: 70, y: 160 },
        { x: 220, y: 40 },
        { x: 330, y: 180 },
        { x: 500, y: 350 },
        { x: 380, y: 260 }
    ];

    const lines = [];

    for (let i = 0; i < points.length - 1; i++) {
        lines.push({
            x1: points[i].x,
            y1: points[i].y,
            x2: points[i + 1].x,
            y2: points[i + 1].y
        });
    }

    drawScene(lines);

    document.getElementById('polylineInfo').textContent =
        `Количество точек: ${points.length}. ` +
        `Количество отрезков: ${lines.length}.`;
});

document.getElementById('randomButton').addEventListener('click', function () {
    const rect = getRect();

    if (!checkRect(rect)) {
        return;
    }

    const count = Number(
        document.getElementById('randomCount').value
    );

    if (!Number.isInteger(count) || count < 1) {
        alert('Введите количество отрезков больше нуля');
        return;
    }

    let accepted = 0;
    let clipped = 0;
    let rejected = 0;

    const lines = [];

    for (let i = 0; i < count; i++) {
        const x1 = Math.random() * canvas.width;
        const y1 = Math.random() * canvas.height;
        const x2 = Math.random() * canvas.width;
        const y2 = Math.random() * canvas.height;

        const result = clipLine(x1, y1, x2, y2, rect);

        if (result === null) {
            rejected++;
        } else {
            const changed =
                result.x1 !== x1 ||
                result.y1 !== y1 ||
                result.x2 !== x2 ||
                result.y2 !== y2;

            if (changed) {
                clipped++;
            } else {
                accepted++;
            }
        }

        lines.push({ x1, y1, x2, y2 });
    }

    drawScene(lines);

    document.getElementById('randomResults').textContent =
        `Приняты: ${accepted}. ` +
        `Отсечены: ${clipped}. ` +
        `Отброшены: ${rejected}.`;
});

clipCurrentLine();

