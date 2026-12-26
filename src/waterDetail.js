import { fractalLine, riverBranches } from "./fractal.js";
import { waterBand, waterColor } from "./water.js";

function clamp(value) {
  return Math.max(0, Math.min(100, value));
}

function hex(color) {
  return `#${color.toString(16).padStart(6, "0")}`;
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function pathLengthKm(path) {
  let total = 0;
  for (let i = 1; i < path.length; i += 1) total += haversineKm(path[i - 1], path[i]);
  return total;
}

export function pollutionCauses(body) {
  const causes = [];
  if (body.do != null) {
    const part = clamp((8 - body.do) * 16);
    causes.push({
      name: "Low dissolved oxygen",
      reading: `${body.do.toFixed(2)} mg/L`,
      part,
      why: body.do < 5
        ? "Oxygen is depleted. Organic waste, sewage, and warm stagnant water are the usual causes."
        : "Oxygen is below a healthy river level, often from organic load or poor mixing.",
    });
  }
  if (body.bod != null) {
    const part = clamp(body.bod * 12);
    causes.push({
      name: "High biochemical oxygen demand",
      reading: `${body.bod.toFixed(2)} mg/L`,
      part,
      why: "Microbes are consuming oxygen to break down organic pollution.",
    });
  }
  if (body.no3 != null) {
    const part = clamp(body.no3 * 6);
    causes.push({
      name: "High nitrate",
      reading: `${body.no3.toFixed(2)} mg/L`,
      part,
      why: "Nitrate usually comes from fertilizer runoff, sewage, or animal waste.",
    });
  }
  if (body.ph != null) {
    const part = clamp(Math.abs(body.ph - 7.2) * 28);
    causes.push({
      name: body.ph < 7.2 ? "Acidic water" : "Alkaline water",
      reading: body.ph.toFixed(2),
      part,
      why: body.ph < 6.5
        ? "Low pH can come from mine drainage, acid rain, or industrial discharge."
        : "pH is away from neutral, which stresses fish and changes metal toxicity.",
    });
  }
  return causes.sort((a, b) => b.part - a.part);
}

function localPath(path) {
  const lons = path.map((point) => point[0]);
  const lats = path.map((point) => point[1]);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const span = Math.max(maxLon - minLon, maxLat - minLat, 0.01);
  return path.map(([lon, lat]) => ({
    x: (lon - (minLon + maxLon) / 2) / span,
    z: -((lat - (minLat + maxLat) / 2) / span),
  }));
}

export function drawWaterFractal(canvas, body) {
  const width = canvas.clientWidth || 320;
  const height = canvas.clientHeight || 220;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#0b1016";
  ctx.fillRect(0, 0, width, height);

  const base = localPath(body.path);
  const path = body.kind === "lake" ? base : fractalLine(base, 2, 0.18);
  const branches = body.kind === "river" ? riverBranches(path, 6) : [];
  const color = hex(waterColor(body.score));
  const pad = 18;
  const project = (point) => ({
    x: width / 2 + point.x * (width - pad * 2) * 0.46,
    y: height / 2 + point.z * (height - pad * 2) * 0.46,
  });

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (body.kind === "lake") {
    ctx.beginPath();
    path.forEach((point, index) => {
      const p = project(point);
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = `${color}55`;
    ctx.fill();
  }

  const stroke = (points, lineWidth) => {
    ctx.beginPath();
    points.forEach((point, index) => {
      const p = project(point);
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  };

  stroke(path, body.kind === "lake" ? 1.6 : 2.2);
  for (const branch of branches) stroke(branch, 1.1);
}

export function waterDetailModel(body) {
  const start = body.path[0];
  const end = body.path.at(-1);
  return {
    band: waterBand(body.score),
    lengthKm: pathLengthKm(body.path),
    start,
    end,
    causes: pollutionCauses(body),
  };
}
