// Aurora House Curling Club — shared constants for the sheet, teams and shot feel.
// World units are metres along a stylised, slightly compressed curling sheet:
// x runs from the hack (0) toward the house, y runs across the sheet.

export const SHEET = {
  hackX: 0,
  hogLineX: 6.4,          // a delivered stone must fully cross this line to stay
  houseX: 21,             // centre of the house (the tee / button)
  backLineX: 23.1,        // stones stopping fully past this line are removed
  halfWidth: 2.6,         // side lines at y = +/- halfWidth
  houseRadius: 1.83,      // 12-foot ring
  ringRadii: [1.83, 1.22, 0.61, 0.15],
  guardZoneFrontX: 15.2,  // free guard zone: hog line to tee line, outside the house
};

export const STONE_RADIUS = 0.21;
export const STONES_PER_TEAM = 8;

export const TEAMS = [
  {
    id: 'ember',
    name: 'Ember',
    club: 'Ember Curling Club',
    colour: '#e8452c',
    dark: '#a52a18',
    light: '#ff8a70',
    handle: '#c9331f',
  },
  {
    id: 'glacier',
    name: 'Glacier',
    club: 'Glacier Curling Club',
    colour: '#1479c9',
    dark: '#0b4f86',
    light: '#63b3ec',
    handle: '#0f66ad',
  },
];

// Shot feel. Friction is a constant deceleration, so resting distance is
// v^2 / (2a): the weight meter can honestly promise where a stone stops.
export const PHYSICS = {
  friction: 0.92,         // m/s^2 on unswept ice
  sweptFriction: 0.60,     // m/s^2 while the sweepers are working
  curlAccel: 0.145,       // peak sideways acceleration from the turn, m/s^2
  sweptCurlFactor: 0.45,  // sweeping straightens the line as well as lengthening it
  restitution: 0.93,       // stone-on-stone bounciness
  stopSpeed: 0.045,       // below this a stone is at rest
  timeScale: 1.3,          // game clock runs a touch faster than real time
};

export const SHOT = {
  minSpeed: 3.4,           // a soft guard
  maxSpeed: 10.2,          // a peel-weight takeout
  drawSpeed: 6.35,         // hack to button, unswept
  maxAimAngle: 0.085,      // radians either side of the centre line
};

export const DIFFICULTIES = {
  club: { label: 'Club', angleNoise: 0.0038, speedNoise: 0.16, thinkMs: 900 },
  pro: { label: 'Pro', angleNoise: 0.0016, speedNoise: 0.07, thinkMs: 1200 },
  skip: { label: 'Skip', angleNoise: 0.0007, speedNoise: 0.032, thinkMs: 1500 },
};

export const VIEW = { width: 1280, height: 720 };
