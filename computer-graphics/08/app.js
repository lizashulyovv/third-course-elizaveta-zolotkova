const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const vertices = {
  cube: [
    { x: -1, y: -1, z: -1 },
    { x: 1, y: -1, z: -1 },
    { x: 1, y: 1, z: -1 },
    { x: -1, y: 1, z: -1 },
    { x: -1, y: -1, z: 1 },
    { x: 1, y: -1, z: 1 },
    { x: 1, y: 1, z: 1 },
    { x: -1, y: 1, z: 1 }
  ],
  box: [
    { x: -1.5, y: -1, z: -0.6 },
    { x: 1.5, y: -1, z: -0.6 },
    { x: 1.5, y: 1, z: -0.6 },
    { x: -1.5, y: 1, z: -0.6 },
    { x: -1.5, y: -1, z: 0.6 },
    { x: 1.5, y: -1, z: 0.6 },
    { x: 1.5, y: 1, z: 0.6 },
    { x: -1.5, y: 1, z: 0.6 }
  ]
};

const edges = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7]
];

const near = 0.1;

function identity4() {
  return [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1]
  ];
}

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
  const angle = degrees * Math.PI / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [
    [1, 0, 0, 0],
    [0, c, -s, 0],
    [0, s, c, 0],
    [0, 0, 0, 1]
  ];
}

function rotationY(degrees) {
  const angle = degrees * Math.PI / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [
    [c, 0, s, 0],
    [0, 1, 0, 0],
    [-s, 0, c, 0],
    [0, 0, 0, 1]
  ];
}

function rotationZ(degrees) {
  const angle = degrees * Math.PI / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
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
  const v = [point.x, point.y, point.z, 1];
  const r = [0, 0, 0, 0];

  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      r[i] += matrix[i][j] * v[j];
    }
  }

  return {
    x: r[0],
    y: r[1],
    z: r[2],
    w: r[3]
  };
}

function projectOrtho(p, width, height, scale) {
  return {
    x: width / 2 + p.x * scale,
    y: height / 2 - p.y * scale
  };
}

function projectPerspective(point, width, height, focal) {
  if (point.z <= 0) return null;

  return {
    x: width / 2 + focal * point.x / point.z,
    y: height / 2 - focal * point.y / point.z
  };
}

function clipEdgeNear(a, b, nearValue = near) {
  const inA = a.z >= nearValue;
  const inB = b.z >= nearValue;

  if (!inA && !inB) return null;
  if (inA && inB) return [a, b];

  const t = (nearValue - a.z) / (b.z - a.z);
  const cut = {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
    z: nearValue
  };

  return inA ? [a, cut] : [cut, b];
}

const controls = {
  model: document.getElementById("model"),
  projection: document.getElementById("projection"),
  angleX: document.getElementById("angleX"),
  angleY: document.getElementById("angleY"),
  angleZ: document.getElementById("angleZ"),
  scale: document.getElementById("scale"),
  distance: document.getElementById("distance"),
  focal: document.getElementById("focal")
};

let playing = false;
let lastTime = null;

function getModelMatrix() {
  const sx = Number(controls.scale.value);
  const sy = sx;
  const sz = sx;
  const tx = 0;
  const ty = 0;
  const tz = Number(controls.distance.value);

  const scaleMatrix = scaling3D(sx, sy, sz);
  const rx = rotationX(Number(controls.angleX.value));
  const ry = rotationY(Number(controls.angleY.value));
  const rz = rotationZ(Number(controls.angleZ.value));
  const translation = translation3D(tx, ty, tz);

  return multiply4(
    translation,
    multiply4(
      rz,
      multiply4(ry, multiply4(rx, scaleMatrix))
    )
  );
}

function formatPoint(point) {
  return `(${point.x.toFixed(3)}, ${point.y.toFixed(3)}, ${point.z.toFixed(3)})`;
}

function updateValues(matrix, modelPoints) {
  const local = vertices[controls.model.value][0];
  const transformed = modelPoints[0];
  let screen = null;

  if (transformed.z >= near) {
    if (controls.projection.value === "ortho") {
      screen = projectOrtho(transformed, canvas.width, canvas.height, 80);
    } else {
      screen = projectPerspective(
        transformed,
        canvas.width,
        canvas.height,
        Number(controls.focal.value)
      );
    }
  }

  document.getElementById("localPoint").textContent = formatPoint(local);
  document.getElementById("worldPoint").textContent = formatPoint(transformed);
  document.getElementById("screenPoint").textContent = screen
    ? `(${screen.x.toFixed(2)}, ${screen.y.toFixed(2)})`
    : "невидима";

  document.getElementById("matrix").textContent = matrix
    .map(row => `[ ${row.map(value => value.toFixed(3).padStart(8)).join("  ")} ]`)
    .join("\n");
}

function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const matrix = getModelMatrix();
  const modelPoints = vertices[controls.model.value].map(point =>
    transform3D(matrix, point)
  );

  ctx.strokeStyle = "#222";
  ctx.lineWidth = 2;

  for (const [i, j] of edges) {
    const clipped = clipEdgeNear(modelPoints[i], modelPoints[j], near);
    if (!clipped) continue;

    const [a, b] = clipped;
    let pointA;
    let pointB;

    if (controls.projection.value === "ortho") {
      pointA = projectOrtho(a, canvas.width, canvas.height, 80);
      pointB = projectOrtho(b, canvas.width, canvas.height, 80);
    } else {
      pointA = projectPerspective(
        a, canvas.width, canvas.height, Number(controls.focal.value)
      );
      pointB = projectPerspective(
        b, canvas.width, canvas.height, Number(controls.focal.value)
      );
    }

    if (!pointA || !pointB) continue;

    ctx.beginPath();
    ctx.moveTo(pointA.x, pointA.y);
    ctx.lineTo(pointB.x, pointB.y);
    ctx.stroke();
  }

  updateValues(matrix, modelPoints);
}

function updateLabels() {
  document.getElementById("angleXValue").textContent = `${controls.angleX.value}°`;
  document.getElementById("angleYValue").textContent = `${controls.angleY.value}°`;
  document.getElementById("angleZValue").textContent = `${controls.angleZ.value}°`;
  document.getElementById("scaleValue").textContent = Number(controls.scale.value).toFixed(1);
  document.getElementById("distanceValue").textContent = Number(controls.distance.value).toFixed(1);
  document.getElementById("focalValue").textContent = controls.focal.value;
}

function reset() {
  controls.model.value = "cube";
  controls.projection.value = "perspective";
  controls.angleX.value = 0;
  controls.angleY.value = 0;
  controls.angleZ.value = 0;
  controls.scale.value = 1;
  controls.distance.value = 5;
  controls.focal.value = 200;
  playing = false;
  document.getElementById("play").textContent = "Запуск";
  updateLabels();
  drawScene();
}

for (const control of Object.values(controls)) {
  control.addEventListener("input", () => {
    updateLabels();
    drawScene();
  });
  control.addEventListener("change", drawScene);
}

document.getElementById("reset").addEventListener("click", reset);

document.getElementById("play").addEventListener("click", () => {
  playing = !playing;
  document.getElementById("play").textContent = playing ? "Пауза" : "Запуск";
});

function frame(timestamp) {
  if (lastTime !== null && playing) {
    const dt = (timestamp - lastTime) / 1000;
    controls.angleY.value = Number(controls.angleY.value) + 30 * dt;

    if (Number(controls.angleY.value) > 180) {
      controls.angleY.value = -180;
    }

    updateLabels();
    drawScene();
  }

  lastTime = timestamp;
  requestAnimationFrame(frame);
}

updateLabels();
drawScene();
requestAnimationFrame(frame);
