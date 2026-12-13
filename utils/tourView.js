// Helpers for the Pug templates: they turn tour documents into the route
// drawings, dates and labels that the pages show. Available as `tourView`.

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];
const NUMBERS = 'No One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve'.split(
  ' '
);
const LEVELS = { easy: 1, medium: 2, difficult: 3 };
const GRID_STEPS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20];

const round = n => Math.round(n * 10) / 10;
const hasPoint = place =>
  Boolean(place && place.coordinates && place.coordinates.length === 2);

// "Two", "Nine", then digits from 13 up
exports.count = n => NUMBERS[n] || String(n);

exports.list = words =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

exports.days = n => `${n} ${n === 1 ? 'day' : 'days'}`;

exports.money = n => `$${Number(n).toLocaleString('en-US')}`;

exports.level = difficulty => LEVELS[difficulty] || 0;

exports.capitalize = word =>
  word ? word.charAt(0).toUpperCase() + word.slice(1) : '';

// "Las Vegas, USA" => "Las Vegas"
exports.town = place =>
  place && place.description ? place.description.split(',')[0] : '';

// Month numbers (0-11) in which a tour departs, in calendar order
exports.months = tour =>
  Array.from(new Set(tour.startDates.map(date => date.getUTCMonth()))).sort(
    (a, b) => a - b
  );

exports.monthName = month => MONTHS[month];

// Full departure dates, oldest first: "5 August 2021"
exports.departures = tour =>
  tour.startDates
    .slice()
    .sort((a, b) => a - b)
    .map(
      date =>
        `${date.getUTCDate()} ${
          MONTHS[date.getUTCMonth()]
        } ${date.getUTCFullYear()}`
    );

// Everyone who guides at least one of the tours, lead guides first
exports.guides = tours => {
  const byId = new Map();
  tours.forEach(tour =>
    tour.guides.forEach(guide => {
      const entry = byId.get(guide.id) || { guide, tours: 0 };
      entry.tours += 1;
      byId.set(guide.id, entry);
    })
  );
  const isLead = entry => (entry.guide.role === 'lead-guide' ? 0 : 1);
  return Array.from(byId.values()).sort((a, b) => isLead(a) - isLead(b));
};

// Push markers apart until none overlap (two stops can be a mile apart)
const separate = (points, gap) => {
  for (let pass = 0; pass < 40; pass += 1) {
    let moved = false;
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < points.length; j += 1) {
        let dx = points[j].x - points[i].x;
        let dy = points[j].y - points[i].y;
        let distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < gap - 0.1) {
          if (distance < 0.01) {
            dx = 1;
            dy = 0;
            distance = 1;
          }
          const push = (gap - distance) / 2 / distance;
          points[i].x -= dx * push;
          points[i].y -= dy * push;
          points[j].x += dx * push;
          points[j].y += dy * push;
          moved = true;
        }
      }
    }
    if (!moved) return;
  }
};

// Lines too close to an edge (outside first..last) stay unlabelled
const gridLines = ({ min, max, toPixels, suffix, first, last }) => {
  const step = GRID_STEPS.find(s => (max - min) / s <= 4.5) || 45;
  const lines = [];
  for (let n = Math.ceil(min / step); n * step <= max; n += 1) {
    const degrees = Math.round(n * step * 100) / 100;
    const at = round(toPixels(degrees));
    const label = `${Math.abs(degrees)}° ${
      degrees < 0 ? suffix[0] : suffix[1]
    }`;
    lines.push({ at, label: at >= first && at <= last ? label : '' });
  }
  return lines;
};

// Places a tour's stops inside a width x height box, true to the real
// coordinates. Returns null when the tour has no usable stops.
exports.route = (tour, { width, height, pad, gap, withStart = false }) => {
  const stops = tour.locations.filter(hasPoint);
  if (!stops.length) return null;

  const start = withStart && hasPoint(tour.startLocation) && tour.startLocation;
  const places = start ? [start, ...stops] : stops;
  const lats = places.map(place => place.coordinates[1]);
  const lons = places.map(place => place.coordinates[0]);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const midLon = (Math.min(...lons) + Math.max(...lons)) / 2;
  // A degree of longitude gets shorter towards the poles
  const squeeze = Math.max(Math.cos((midLat * Math.PI) / 180), 0.1);
  const spanX = (Math.max(...lons) - Math.min(...lons)) * squeeze;
  const spanY = Math.max(...lats) - Math.min(...lats);
  const scale = Math.min(
    (width - 2 * pad) / Math.max(spanX, 0.05),
    (height - 2 * pad) / Math.max(spanY, 0.05)
  );
  const toX = lon => width / 2 + (lon - midLon) * squeeze * scale;
  const toY = lat => height / 2 - (lat - midLat) * scale;

  const points = stops.map(stop => ({
    x: toX(stop.coordinates[0]),
    y: toY(stop.coordinates[1]),
    day: stop.day
  }));
  separate(points, gap);
  points.forEach(point => {
    point.x = round(point.x);
    point.y = round(point.y);
  });

  const result = {
    points,
    path: points.map(point => `${point.x},${point.y}`).join(' '),
    start: null
  };
  if (!start) return result;

  const x = round(toX(start.coordinates[0]));
  const y = round(toY(start.coordinates[1]));
  // Leave the start out when the first stop is practically the same place
  const clear = points.every(
    point => Math.abs(point.x - x) > gap || Math.abs(point.y - y) > gap
  );
  if (clear) {
    const labelLeft = x > 100 && (points[0].x >= x || x > width - 100);
    result.start = { x, y, labelLeft, name: exports.town(start) };
  }
  const halfLon = width / 2 / scale / squeeze;
  const halfLat = height / 2 / scale;
  result.meridians = gridLines({
    min: midLon - halfLon,
    max: midLon + halfLon,
    toPixels: toX,
    suffix: 'WE',
    first: 0,
    last: width - 50
  });
  result.parallels = gridLines({
    min: midLat - halfLat,
    max: midLat + halfLat,
    toPixels: toY,
    suffix: 'SN',
    first: 18,
    last: height - 24
  });
  return result;
};
