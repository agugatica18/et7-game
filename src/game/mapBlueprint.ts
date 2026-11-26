import type { CampusZone, FloorType, InteractiveSpot, MapBlueprint, MapProp, WindowSpec } from './types';

export const MAP_COLS = 64;
export const MAP_ROWS = 48;
export const TILE_SIZE = 32;

function createGrid<T>(rows: number, cols: number, value: T): T[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => value));
}

export function buildET7Blueprint(): MapBlueprint {
  const floors = createGrid<FloorType>(MAP_ROWS, MAP_COLS, 'grass');
  const walls = createGrid<boolean>(MAP_ROWS, MAP_COLS, false);
  const collision = createGrid<boolean>(MAP_ROWS, MAP_COLS, false);
  const doors: { tx: number; ty: number; orientation: 'h' | 'v' }[] = [];
  const props: MapProp[] = [];
  let propSeq = 0;

  const fillFloor = (x1: number, y1: number, x2: number, y2: number, type: FloorType) => {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        if (y >= 0 && y < MAP_ROWS && x >= 0 && x < MAP_COLS) {
          floors[y][x] = type;
        }
      }
    }
  };

  const drawWallRect = (x1: number, y1: number, x2: number, y2: number) => {
    for (let x = x1; x <= x2; x++) {
      walls[y1][x] = true;
      walls[y2][x] = true;
    }
    for (let y = y1; y <= y2; y++) {
      walls[y][x1] = true;
      walls[y][x2] = true;
    }
  };

  const carveOpening = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    floorType: FloorType,
    isDoor = true,
    orientation: 'h' | 'v' = 'h'
  ) => {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        walls[y][x] = false;
        floors[y][x] = floorType;
        if (isDoor) {
          doors.push({ tx: x, ty: y, orientation });
        }
      }
    }
  };

  const addProp = (
    kind: MapProp['kind'],
    tx: number,
    ty: number,
    options?: { w?: number; h?: number; solid?: boolean; variant?: number }
  ) => {
    props.push({
      id: `prop_${propSeq++}`,
      kind,
      tx,
      ty,
      w: options?.w ?? 1,
      h: options?.h ?? 1,
      solid: options?.solid ?? true,
      variant: options?.variant ?? 0,
    });
  };

  // =========================================================================
  // 1. EXTERIOR GROUNDS, SIDEWALK, ROAD & SPORTS PATIO
  // =========================================================================
  // Bottom road & sidewalk
  fillFloor(0, 47, MAP_COLS - 1, 47, 'road');
  fillFloor(0, 46, MAP_COLS - 1, 46, 'sidewalk');

  // Front paved entrance promenade behind fence
  fillFloor(8, 44, 51, 44, 'sidewalk');

  // Top-center / Top-right Exterior Brick Patio (Mástil + Cancha + Canteros)
  fillFloor(25, 0, 50, 13, 'brick_patio');
  // Brick garden border strip right above SUM
  fillFloor(10, 5, 24, 5, 'brick_patio');

  // Sports Court (Fútbol + Básquet) inside exterior patio
  const courtRect = { x: 31, y: 1, w: 11, h: 10 };
  fillFloor(
    courtRect.x,
    courtRect.y,
    courtRect.x + courtRect.w - 1,
    courtRect.y + courtRect.h - 1,
    'court_asphalt'
  );

  // =========================================================================
  // 2. CORRIDORS & CENTRAL INTERNAL COURTYARD
  // =========================================================================
  // Main interior circulation corridors (light tan tiles)
  fillFloor(21, 19, 23, 39, 'corridor_tile'); // West main corridor (3 tiles wide)
  fillFloor(21, 20, 44, 21, 'corridor_tile'); // North inner corridor (2 tiles wide)
  fillFloor(21, 36, 44, 37, 'corridor_tile'); // South inner corridor (2 tiles wide)
  fillFloor(43, 14, 44, 44, 'corridor_tile'); // East corridor connecting patio -> south gate
  fillFloor(9, 34, 21, 34, 'corridor_tile'); // West side corridor above Dirección/Preceptoría

  // Central Internal Courtyard (Patio Interno Central)
  fillFloor(24, 22, 42, 35, 'courtyard_stone');
  // Four corner diamond inlays
  const diamondCoords = [
    [27, 24],
    [39, 24],
    [27, 33],
    [39, 33],
  ];
  for (const [dx, dy] of diamondCoords) {
    floors[dy][dx] = 'courtyard_diamond';
  }

  // Central Square Garden Bed inside courtyard
  const courtyardGardenRect = { x: 30, y: 26, w: 7, h: 5 };
  fillFloor(
    courtyardGardenRect.x,
    courtyardGardenRect.y,
    courtyardGardenRect.x + courtyardGardenRect.w - 1,
    courtyardGardenRect.y + courtyardGardenRect.h - 1,
    'garden_grass'
  );

  // Courtyard perimeter wall with wide open entrances matching the reference
  drawWallRect(24, 22, 42, 35);
  carveOpening(24, 25, 24, 27, 'courtyard_stone', false); // West upper entrance
  carveOpening(24, 32, 24, 33, 'courtyard_stone', false); // West lower entrance
  carveOpening(26, 35, 28, 35, 'courtyard_stone', false); // South-west entrance
  carveOpening(42, 25, 42, 27, 'courtyard_stone', false); // East entrance
  carveOpening(32, 22, 34, 22, 'courtyard_stone', false); // North center entrance

  // =========================================================================
  // 3. WEST WING: SUM, AULA OESTE, 2 LABS INFORMÁTICA, DIRECCIÓN, PRECEPTORÍA, COCINA
  // =========================================================================
  // SUM (Salón de Usos Múltiples)
  const stageRect = { x: 10, y: 7, w: 13, h: 3 };
  fillFloor(8, 6, 24, 19, 'sum_floor');
  fillFloor(
    stageRect.x,
    stageRect.y,
    stageRect.x + stageRect.w - 1,
    stageRect.y + stageRect.h - 1,
    'stage_wood'
  );
  drawWallRect(8, 6, 24, 19);
  // Wide double entrance from SUM to West corridor
  carveOpening(21, 19, 23, 19, 'corridor_tile', false);

  // Aula Oeste (directly below SUM)
  fillFloor(8, 19, 20, 24, 'wood_floor');
  drawWallRect(8, 19, 20, 24);
  carveOpening(20, 21, 20, 22, 'door_threshold', true, 'v');

  // Laboratorio de Informática 1
  fillFloor(8, 24, 20, 29, 'wood_floor');
  drawWallRect(8, 24, 20, 29);
  carveOpening(20, 26, 20, 27, 'door_threshold', true, 'v');

  // Laboratorio de Informática 2
  fillFloor(8, 29, 20, 34, 'wood_floor');
  drawWallRect(8, 29, 20, 34);
  carveOpening(20, 31, 20, 32, 'door_threshold', true, 'v');

  // Keep West side corridor open along y=34 (between Lab 2 wall at y=34? Move wall up—actually Lab 2 south wall is y=34, let's put corridor at y=35!)
  // Wait: let's place Dirección/Preceptoría/Cocina from y=35..43 with north wall at y=35 and keep a crisp hallway connection!
  // Actually let's check: y=34 is Lab 2's south wall, so y=35..43 is Dirección/Preceptoría/Cocina block directly below, OR leave y=35 as an alcove.
  // Look at the reference image: there IS a narrow light-tan corridor gap between Lab 2 and Dirección!
  // Let's make Lab 2's south wall at y=33 (interior y=30..32 -> still 3 full tiles!), corridor gap at y=34, and Dirección/Preceptoría/Cocina at y=35..43!
  // Let's cleanly re-apply Lab 2 & corridor gap:
  for (let x = 8; x <= 20; x++) {
    walls[34][x] = false;
    floors[34][x] = 'corridor_tile';
  }
  // Re-draw Lab 2 south wall at y=33
  for (let x = 8; x <= 20; x++) {
    walls[33][x] = true;
  }
  walls[33][20] = true;
  walls[34][8] = true; // outer west building wall continuous
  carveOpening(20, 31, 20, 32, 'door_threshold', true, 'v');

  // Dirección (x=8..15, y=35..39)
  fillFloor(8, 35, 15, 39, 'wood_floor');
  drawWallRect(8, 35, 15, 39);

  // Preceptoría (x=15..20, y=35..39)
  fillFloor(15, 35, 20, 39, 'wood_floor');
  drawWallRect(15, 35, 20, 39);

  // Cocina (x=8..16, y=39..43) + Kitchen passage (x=16..20, y=39..43)
  fillFloor(8, 39, 16, 43, 'kitchen_tile');
  fillFloor(16, 39, 20, 43, 'wood_floor');
  drawWallRect(8, 39, 16, 43);
  drawWallRect(16, 39, 20, 43);

  // Doors for Dirección, Preceptoría, Cocina
  carveOpening(15, 37, 15, 37, 'door_threshold', true, 'v'); // Dirección <-> Preceptoría
  carveOpening(20, 37, 20, 37, 'door_threshold', true, 'v'); // Preceptoría <-> Main Corridor
  carveOpening(18, 39, 18, 39, 'door_threshold', true, 'h'); // Preceptoría <-> Kitchen hall
  carveOpening(16, 41, 16, 41, 'door_threshold', true, 'v'); // Cocina <-> Kitchen hall
  carveOpening(20, 41, 20, 41, 'door_threshold', true, 'v'); // Kitchen hall <-> South-West Corridor

  // Small Utility Bathroom next to Cocina (x=21..23, y=40..43) matching reference
  fillFloor(21, 40, 23, 43, 'bath_blue');
  drawWallRect(21, 40, 23, 43);
  carveOpening(22, 40, 22, 40, 'door_threshold', true, 'h');

  // =========================================================================
  // 4. NORTH WING: 3 AULAS NORTE (x=24..42, y=14..19)
  // =========================================================================
  const northClassrooms = [
    { x1: 24, x2: 30, doorX: 29 },
    { x1: 30, x2: 36, doorX: 35 },
    { x1: 36, x2: 42, doorX: 41 },
  ];
  for (const room of northClassrooms) {
    fillFloor(room.x1, 14, room.x2, 19, 'wood_floor');
    drawWallRect(room.x1, 14, room.x2, 19);
    carveOpening(room.doorX, 19, room.doorX, 19, 'door_threshold', true, 'h');
  }

  // =========================================================================
  // 5. SOUTH WING: 3 AULAS SUR (x=24..42, y=38..43)
  // =========================================================================
  const southClassrooms = [
    { x1: 24, x2: 30, doorX: 25 },
    { x1: 30, x2: 36, doorX: 31 },
    { x1: 36, x2: 42, doorX: 37 },
  ];
  for (const room of southClassrooms) {
    fillFloor(room.x1, 38, room.x2, 43, 'wood_floor');
    drawWallRect(room.x1, 38, room.x2, 43);
    carveOpening(room.doorX, 38, room.doorX, 38, 'door_threshold', true, 'h');
  }

  // =========================================================================
  // 6. EAST WING: BAÑOS, BIBLIOTECA, LAB INFORMÁTICA ESTE, 3 AULAS ESTE
  // =========================================================================
  // Baño de Mujeres (Pink)
  fillFloor(45, 14, 51, 18, 'bath_pink');
  drawWallRect(45, 14, 51, 18);
  carveOpening(45, 16, 45, 16, 'door_threshold', true, 'v');

  // Baño de Varones (Blue)
  fillFloor(45, 18, 51, 22, 'bath_blue');
  drawWallRect(45, 18, 51, 22);
  carveOpening(45, 20, 45, 20, 'door_threshold', true, 'v');

  // Biblioteca
  fillFloor(45, 22, 51, 27, 'wood_floor');
  drawWallRect(45, 22, 51, 27);
  carveOpening(45, 24, 45, 25, 'door_threshold', true, 'v');

  // Laboratorio de Informática Este / Taller
  fillFloor(45, 27, 51, 31, 'wood_floor');
  drawWallRect(45, 27, 51, 31);
  carveOpening(45, 29, 45, 29, 'door_threshold', true, 'v');

  // 3 Aulas Este (stacked)
  const eastAulas = [
    { y1: 31, y2: 35, doorY: 33 },
    { y1: 35, y2: 39, doorY: 37 },
    { y1: 39, y2: 43, doorY: 41 },
  ];
  for (const ea of eastAulas) {
    fillFloor(45, ea.y1, 51, ea.y2, 'wood_floor');
    drawWallRect(45, ea.y1, 51, ea.y2);
    carveOpening(45, ea.doorY, 45, ea.doorY, 'door_threshold', true, 'v');
  }

  // Ensure clear open gateway at bottom of East Corridor (x=43..44, y=43..45)
  walls[43][43] = false;
  walls[43][44] = false;
  floors[43][43] = 'corridor_tile';
  floors[43][44] = 'corridor_tile';

  // Ensure open passage from East Corridor north to Exterior Sports Patio (x=43..44, y=13..14)
  walls[14][43] = false;
  walls[14][44] = false;
  floors[14][43] = 'corridor_tile';
  floors[14][44] = 'corridor_tile';

  // =========================================================================
  // 7. FURNITURE, EQUIPMENT & DECORATION (WITH GENEROUS WALKABILITY)
  // =========================================================================

  // --- SUM Props ---
  addProp('speaker', 10, 9, { solid: true });
  addProp('speaker', 22, 9, { solid: true });
  // Auditorium seating blocks (2 blocks with 3-tile central aisle + 2-tile side aisles)
  for (const rowY of [12, 14, 16]) {
    for (const colX of [11, 12, 13, 14]) {
      addProp('auditorium_seat', colX, rowY, { solid: true });
    }
    for (const colX of [18, 19, 20, 21]) {
      addProp('auditorium_seat', colX, rowY, { solid: true });
    }
  }
  addProp('potted_plant', 9, 12, { solid: true });
  addProp('potted_plant', 9, 17, { solid: true });
  addProp('potted_plant', 23, 12, { solid: true });

  // --- Aula Oeste ---
  addProp('chalkboard', 13, 19, { w: 3, h: 1, solid: false });
  addProp('projector', 14, 21, { solid: false });
  addProp('teacher_desk', 9, 20, { solid: true });
  for (const colX of [11, 13, 15, 17]) {
    addProp('student_desk', colX, 21, { solid: true });
    addProp('student_desk', colX, 23, { solid: true });
  }
  addProp('potted_plant', 9, 23, { solid: true });

  // --- Laboratorio de Informática 1 ---
  addProp('chalkboard', 13, 24, { w: 3, h: 1, solid: false });
  addProp('projector', 14, 26, { solid: false });
  for (const colX of [11, 13, 15, 17]) {
    addProp('pc_desk', colX, 27, { solid: true });
  }
  addProp('pc_tower', 9, 27, { solid: true });
  addProp('printer_table', 9, 25, { solid: true });
  addProp('repair_bench', 19, 25, { solid: true });
  addProp('potted_plant', 19, 28, { solid: true });

  // --- Laboratorio de Informática 2 ---
  addProp('chalkboard', 13, 29, { w: 3, h: 1, solid: false });
  for (const colX of [11, 13, 15, 17]) {
    addProp('pc_desk', colX, 31, { solid: true });
  }
  addProp('pc_tower', 9, 31, { solid: true });
  addProp('repair_bench', 9, 30, { solid: true });
  addProp('printer_table', 19, 30, { solid: true });

  // --- Dirección ---
  addProp('office_desk_pc', 11, 37, { w: 2, h: 1, solid: true });
  addProp('bookshelf', 13, 36, { w: 2, h: 1, solid: true });
  addProp('wall_clock', 11, 35, { solid: false });
  addProp('potted_plant', 9, 36, { solid: true });

  // --- Preceptoría ---
  addProp('bookshelf', 18, 36, { w: 2, h: 1, solid: true });
  addProp('office_desk', 17, 37, { solid: true });
  addProp('potted_plant', 16, 36, { solid: true });

  // --- Cocina ---
  addProp('fridge', 9, 40, { solid: true });
  addProp('kitchen_counter_stove', 11, 40, { w: 2, h: 1, solid: true });
  addProp('kitchen_counter_sink', 13, 40, { w: 2, h: 1, solid: true });
  addProp('kitchen_cabinet', 11, 39, { w: 3, h: 1, solid: false });
  addProp('kitchen_table', 11, 42, { w: 3, h: 1, solid: true });
  addProp('office_desk', 19, 42, { solid: true });

  // --- Auxiliary Utility Restroom ---
  addProp('sink_mirror', 22, 42, { solid: true });

  // --- 3 North Classrooms ---
  for (const room of northClassrooms) {
    addProp('chalkboard', room.x1 + 2, 14, { w: 3, h: 1, solid: false });
    addProp('projector', room.x1 + 3, 17, { solid: false });
    addProp('teacher_desk', room.x1 + 1, 15, { solid: true });
    addProp('student_desk', room.x1 + 1, 16, { solid: true });
    addProp('student_desk', room.x1 + 3, 16, { solid: true });
    addProp('student_desk', room.x1 + 5, 16, { solid: true });
    addProp('student_desk', room.x1 + 1, 18, { solid: true });
    addProp('student_desk', room.x1 + 3, 18, { solid: true });
    addProp('potted_plant', room.x1 + 5, 18, { solid: true });
  }

  // --- 3 South Classrooms ---
  for (const room of southClassrooms) {
    addProp('chalkboard', room.x1 + 2, 38, { w: 3, h: 1, solid: false });
    addProp('teacher_desk', room.x1 + 5, 39, { solid: true });
    addProp('student_desk', room.x1 + 1, 40, { solid: true });
    addProp('student_desk', room.x1 + 3, 40, { solid: true });
    addProp('student_desk', room.x1 + 5, 40, { solid: true });
    addProp('student_desk', room.x1 + 2, 42, { solid: true });
    addProp('student_desk', room.x1 + 4, 42, { solid: true });
    addProp('potted_plant', room.x1 + 1, 42, { solid: true });
  }

  // --- East Wing: Baños ---
  addProp('toilet_stall_pink', 48, 15, { solid: true });
  addProp('toilet_stall_pink', 49, 15, { solid: true });
  addProp('toilet_stall_pink', 50, 15, { solid: true });
  addProp('sink_mirror', 48, 17, { solid: true });
  addProp('sink_mirror', 50, 17, { solid: true });

  addProp('toilet_stall_blue', 48, 19, { solid: true });
  addProp('toilet_stall_blue', 49, 19, { solid: true });
  addProp('urinal', 50, 19, { solid: true });
  addProp('sink_mirror', 48, 21, { solid: true });
  addProp('sink_mirror', 50, 21, { solid: true });

  // --- Biblioteca (y=23..26) ---
  addProp('bookshelf', 46, 23, { w: 2, h: 1, solid: true });
  addProp('bookshelf', 48, 23, { w: 2, h: 1, solid: true });
  addProp('bookshelf', 50, 24, { solid: true });
  addProp('bookshelf', 50, 25, { solid: true });
  addProp('library_table', 47, 25, { w: 2, h: 1, solid: true });
  addProp('library_pc', 50, 26, { solid: true });
  addProp('potted_plant', 46, 26, { solid: true });

  // --- Lab Informática Este / Taller (y=28..30) ---
  addProp('pc_desk', 47, 28, { solid: true });
  addProp('pc_desk', 49, 28, { solid: true });
  addProp('workshop_machine', 50, 28, { solid: true });
  addProp('repair_bench', 50, 30, { solid: true });
  addProp('printer_table', 47, 30, { solid: true });

  // --- 3 Aulas Este ---
  for (const ea of eastAulas) {
    addProp('chalkboard', 47, ea.y1, { w: 3, h: 1, solid: false });
    addProp('student_desk', 47, ea.y1 + 1, { solid: true });
    addProp('student_desk', 49, ea.y1 + 1, { solid: true });
    addProp('student_desk', 47, ea.y1 + 3, { solid: true });
    addProp('student_desk', 49, ea.y1 + 3, { solid: true });
    addProp('potted_plant', 50, ea.y1 + 2, { solid: true });
  }

  // --- Central Courtyard Garden, Tree, Benches & Plants ---
  addProp('tree_courtyard', 33, 28, { solid: true });
  addProp('bush_flower', 31, 27, { solid: true, variant: 0 });
  addProp('bush_flower', 35, 27, { solid: true, variant: 1 });
  addProp('bush_flower', 31, 29, { solid: true, variant: 1 });
  addProp('bush_flower', 35, 29, { solid: true, variant: 0 });
  addProp('bench_v', 28, 27, { solid: true });
  addProp('bench_v', 28, 29, { solid: true });
  addProp('bench_v', 38, 27, { solid: true });
  addProp('bench_v', 38, 29, { solid: true });
  addProp('bench_h', 31, 32, { w: 2, h: 1, solid: true });
  addProp('bench_h', 34, 32, { w: 2, h: 1, solid: true });
  addProp('potted_plant', 25, 23, { solid: true });
  addProp('potted_plant', 41, 23, { solid: true });
  addProp('potted_plant', 25, 34, { solid: true });
  addProp('potted_plant', 41, 34, { solid: true });

  // --- Corridor Technical School Props (Armarios, Matafuegos, Relojes, Bebederos, Tachos, Carteleras) ---
  addProp('water_fountain', 21, 20, { solid: true });
  addProp('water_fountain', 44, 22, { solid: true });
  addProp('locker_bank', 25, 20, { w: 3, h: 1, solid: true });
  addProp('locker_bank', 37, 20, { w: 3, h: 1, solid: true });
  addProp('fire_extinguisher', 21, 25, { solid: false });
  addProp('fire_extinguisher', 44, 31, { solid: false });
  addProp('wall_clock', 33, 19, { solid: false });
  addProp('wall_clock', 22, 19, { solid: false });
  addProp('trash_bin', 23, 21, { solid: true });
  addProp('trash_bin', 44, 36, { solid: true });
  addProp('trash_bin', 26, 12, { solid: true });
  addProp('bulletin_board', 13, 33, { w: 2, h: 1, solid: false });
  addProp('bulletin_board', 30, 19, { w: 2, h: 1, solid: false });

  // --- Exterior Sports Patio Props (Mástil, Luminarias, Canteros, Bancos) ---
  const flagTile = { tx: 28, ty: 6 };
  addProp('flagpole', flagTile.tx, flagTile.ty, { solid: true });
  addProp('lamp_post', 26, 2, { solid: true });
  addProp('lamp_post', 26, 9, { solid: true });
  addProp('lamp_post', 49, 4, { solid: true });
  addProp('lamp_post', 42, 11, { solid: true });

  // 3 circular stone planters to the right of the court
  addProp('planter_round', 45, 2, { w: 2, h: 2, solid: true, variant: 0 });
  addProp('planter_round', 45, 6, { w: 2, h: 2, solid: true, variant: 1 });
  addProp('planter_round', 45, 10, { w: 2, h: 2, solid: true, variant: 2 });

  // Benches along south of brick patio
  addProp('bench_h', 27, 12, { w: 2, h: 1, solid: true });
  addProp('bench_h', 37, 12, { w: 2, h: 1, solid: true });
  addProp('bench_h', 47, 12, { w: 2, h: 1, solid: true });

  // --- Perimeter Fence, Hedges & Entrance Gates ---
  for (let x = 0; x < MAP_COLS; x++) {
    // Open main double gate (x=28..31) & right corridor gate (x=43..44)
    if (x === 28) {
      addProp('fence_gate_double', 28, 45, { w: 4, h: 1, solid: false });
      continue;
    }
    if (x > 28 && x <= 31) continue;

    if (x === 43) {
      addProp('fence_gate_single', 43, 45, { w: 2, h: 1, solid: false });
      continue;
    }
    if (x === 44) continue;

    if (x % 5 === 1 || x === 27 || x === 32 || x === 42 || x === 45) {
      addProp('fence_pillar', x, 45, { solid: true });
    } else {
      addProp('fence_rail', x, 45, { solid: true });
    }
  }

  // Hedges along front wall (leaving walk paths open from gates to entrance!)
  for (let x = 8; x <= 51; x++) {
    // Leave front promenade walkable from x=27..45 so both gates connect smoothly!
    if (x >= 27 && x <= 45) continue;
    addProp('hedge', x, 44, { solid: true });
  }

  // --- Perimeter Trees, Cherry Blossoms, Bushes & Rocks ---
  const greenTrees: [number, number][] = [
    [3, 3], [8, 2], [13, 2], [18, 2], [22, 2],
    [3, 10], [3, 24], [3, 33], [4, 41],
    [54, 2], [60, 3], [54, 11], [59, 18], [55, 25], [60, 31], [55, 38], [61, 41],
  ];
  for (const [tx, ty] of greenTrees) {
    addProp('tree_green', tx, ty, { solid: true });
  }

  // Signature pink cherry blossom trees (matching reference left & right margins)
  addProp('tree_pink', 3, 17, { solid: true });
  addProp('tree_pink', 60, 10, { solid: true });

  // Decorative flowers & rocks in outer grass (strictly outside walking lanes)
  const flowers: [number, number, number][] = [
    [9, 4, 0], [15, 4, 1], [20, 4, 0], [23, 4, 1],
    [6, 7, 1], [5, 14, 0], [6, 21, 1], [5, 29, 0], [6, 37, 1],
    [53, 6, 0], [57, 7, 1], [53, 16, 1], [57, 22, 0], [53, 29, 1], [58, 35, 0], [53, 42, 1],
  ];
  for (const [fx, fy, variant] of flowers) {
    addProp('bush_flower', fx, fy, { solid: false, variant });
  }

  const rocks: [number, number][] = [
    [5, 36], [1, 42], [53, 14], [58, 28], [62, 16],
  ];
  for (const [rx, ry] of rocks) {
    addProp('rock', rx, ry, { solid: true });
  }

  // =========================================================================
  // 8. BUILD COLLISION MATRIX
  // =========================================================================
  for (let y = 0; y < MAP_ROWS; y++) {
    for (let x = 0; x < MAP_COLS; x++) {
      if (walls[y][x]) {
        collision[y][x] = true;
      }
    }
  }

  // Garden bed interior is solid (you walk around it on the courtyard pavers!)
  for (let y = courtyardGardenRect.y; y < courtyardGardenRect.y + courtyardGardenRect.h; y++) {
    for (let x = courtyardGardenRect.x; x < courtyardGardenRect.x + courtyardGardenRect.w; x++) {
      collision[y][x] = true;
    }
  }

  // Flagpole stone pedestal base (x=28, y=6..7)
  collision[6][28] = true;
  collision[7][28] = true;

  // Apply solid props
  for (const p of props) {
    if (!p.solid) continue;
    const w = p.w ?? 1;
    const h = p.h ?? 1;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const cx = p.tx + dx;
        const cy = p.ty + dy;
        if (cy >= 0 && cy < MAP_ROWS && cx >= 0 && cx < MAP_COLS) {
          collision[cy][cx] = true;
        }
      }
    }
  }

  // Guarantee doorway tiles + front/back clearance are always walkable
  for (const d of doors) {
    collision[d.ty][d.tx] = false;
  }
  // Guarantee spawn & main entrance gates are clear
  collision[45][29] = false;
  collision[45][30] = false;
  collision[45][43] = false;
  collision[45][44] = false;

  // =========================================================================
  // 9. CAMPUS ZONES (HUD METADATA ONLY — NEVER DRAWN ON MAP)
  // =========================================================================
  const zones: CampusZone[] = [
    {
      id: 'patio_central',
      name: 'Patio Interno Central',
      category: 'Comun',
      x: 24,
      y: 22,
      w: 19,
      h: 14,
      description: 'Espacio central arbolado con cantero, bancos de madera y circulación hacia todos los sectores.',
    },
    {
      id: 'sum',
      name: 'SUM — Salón de Usos Múltiples',
      category: 'Comun',
      x: 8,
      y: 6,
      w: 17,
      h: 14,
      description: 'Auditorio escolar con escenario, telón, reflectores, sonido y platea de butacas.',
    },
    {
      id: 'patio_exterior',
      name: 'Patio Exterior y Cancha',
      category: 'Exterior',
      x: 25,
      y: 0,
      w: 26,
      h: 14,
      description: 'Cancha polideportiva de fútbol y básquet, mástil con bandera argentina y canteros circulares.',
    },
    {
      id: 'aulas_norte',
      name: 'Aulas Sector Norte',
      category: 'Academico',
      x: 24,
      y: 14,
      w: 19,
      h: 6,
      description: 'Tres aulas luminosas equipadas con pizarrones y bancos de madera.',
    },
    {
      id: 'aula_oeste',
      name: 'Aula Sector Oeste',
      category: 'Academico',
      x: 8,
      y: 19,
      w: 13,
      h: 6,
      description: 'Aula técnica del ala oeste lindera al SUM.',
    },
    {
      id: 'lab_info_1',
      name: 'Laboratorio de Informática I',
      category: 'Taller',
      x: 8,
      y: 24,
      w: 13,
      h: 6,
      description: 'Puestos con computadoras, impresora y mesa de diagnóstico y reparación de hardware.',
    },
    {
      id: 'lab_info_2',
      name: 'Laboratorio de Informática II',
      category: 'Taller',
      x: 8,
      y: 29,
      w: 13,
      h: 5,
      description: 'Segundo laboratorio técnico de programación, redes y mantenimiento de equipos.',
    },
    {
      id: 'direccion',
      name: 'Dirección y Preceptoría',
      category: 'Servicio',
      x: 8,
      y: 35,
      w: 13,
      h: 5,
      description: 'Oficinas de coordinación directiva, legajos y preceptoría estudiantil.',
    },
    {
      id: 'cocina',
      name: 'Cocina Escolar',
      category: 'Servicio',
      x: 8,
      y: 39,
      w: 13,
      h: 5,
      description: 'Sector de cocina con mesadas, hornallas, heladera y mesa de comedor.',
    },
    {
      id: 'aulas_sur',
      name: 'Aulas Sector Sur',
      category: 'Academico',
      x: 24,
      y: 38,
      w: 19,
      h: 6,
      description: 'Tres aulas del frente escolar orientadas hacia los jardines de ingreso.',
    },
    {
      id: 'banos',
      name: 'Sanitarios (Mujeres y Varones)',
      category: 'Servicio',
      x: 45,
      y: 14,
      w: 7,
      h: 9,
      description: 'Baños separados por sector con cubículos, lavamanos y espejos.',
    },
    {
      id: 'biblioteca',
      name: 'Biblioteca Técnica',
      category: 'Academico',
      x: 45,
      y: 22,
      w: 7,
      h: 6,
      description: 'Estanterías de manuales técnicos, literatura y mesa central de lectura.',
    },
    {
      id: 'lab_info_este',
      name: 'Laboratorio Técnico Este',
      category: 'Taller',
      x: 45,
      y: 27,
      w: 7,
      h: 5,
      description: 'Estaciones de computación, impresora y banco de herramientas técnicas.',
    },
    {
      id: 'aulas_este',
      name: 'Aulas Sector Este',
      category: 'Academico',
      x: 45,
      y: 31,
      w: 7,
      h: 13,
      description: 'Tres aulas del ala este con acceso directo al pasillo principal.',
    },
  ];

  // =========================================================================
  // 10. INTERACTIVE RPG SPOTS (TRIGGERED BY E / SPACE NEARBY)
  // =========================================================================
  const interactives: InteractiveSpot[] = [
    {
      id: 'int_stage',
      tx: 16,
      ty: 9,
      title: 'Escenario del SUM',
      message: 'Los reflectores y parlantes están listos para la muestra anual de proyectos técnicos de la ET7.',
      zoneId: 'sum',
    },
    {
      id: 'int_flag',
      tx: 28,
      ty: 7,
      title: 'Mástil Central',
      message: 'La bandera argentina flamea sobre el patio exterior frente a la cancha polideportiva.',
      zoneId: 'patio_exterior',
    },
    {
      id: 'int_lab1',
      tx: 13,
      ty: 27,
      title: 'Estación de Informática I',
      message: 'Monitores encendidos con entorno de programación y banco de herramientas para reparación de PC.',
      zoneId: 'lab_info_1',
    },
    {
      id: 'int_lab2',
      tx: 15,
      ty: 31,
      title: 'Estación de Informática II',
      message: 'Equipos configurados en red local junto a la impresora del taller.',
      zoneId: 'lab_info_2',
    },
    {
      id: 'int_library',
      tx: 47,
      ty: 25,
      title: 'Mesa de Biblioteca',
      message: 'Manuales de electrónica, programación, dibujo técnico y circuitos ordenados sobre las estanterías.',
      zoneId: 'biblioteca',
    },
    {
      id: 'int_direccion',
      tx: 11,
      ty: 37,
      title: 'Escritorio de Dirección',
      message: 'Planillas de talleres, horarios de cursada y planos de la escuela técnica.',
      zoneId: 'direccion',
    },
    {
      id: 'int_cocina',
      tx: 12,
      ty: 40,
      title: 'Mesada de Cocina',
      message: 'Hornallas, heladera y mesa preparada para los recreos de la jornada extendida.',
      zoneId: 'cocina',
    },
    {
      id: 'int_courtyard',
      tx: 32,
      ty: 32,
      title: 'Árbol del Patio Central',
      message: 'Un espacio sombreado rodeado de bancos de madera donde se reúnen los estudiantes en el recreo.',
      zoneId: 'patio_central',
    },
    {
      id: 'int_fountain',
      tx: 21,
      ty: 20,
      title: 'Bebedero del Pasillo',
      message: 'Agua fresca disponible antes de volver al laboratorio o a la cancha.',
      zoneId: 'patio_central',
    },
  ];

  // =========================================================================
  // 11. ARCHITECTURAL SCHOOL WINDOWS (FOR HD-2D WINDOW LIGHT RAYS)
  // =========================================================================
  const windows: WindowSpec[] = [
    // SUM north exterior wall windows
    { tx: 11, ty: 6, w: 2, rayLength: 88 },
    { tx: 15, ty: 6, w: 2, rayLength: 88 },
    { tx: 19, ty: 6, w: 2, rayLength: 88 },
    // North Classrooms (facing exterior sports patio)
    { tx: 26, ty: 14, w: 2, rayLength: 80 },
    { tx: 32, ty: 14, w: 2, rayLength: 80 },
    { tx: 38, ty: 14, w: 2, rayLength: 80 },
    // North Classrooms south corridor windows
    { tx: 26, ty: 19, w: 2, rayLength: 52 },
    { tx: 32, ty: 19, w: 2, rayLength: 52 },
    { tx: 38, ty: 19, w: 2, rayLength: 52 },
    // West Wing interior classrooms & labs (north wall clerestory / exterior light)
    { tx: 10, ty: 19, w: 2, rayLength: 76 },
    { tx: 17, ty: 19, w: 2, rayLength: 76 },
    { tx: 10, ty: 24, w: 2, rayLength: 72 },
    { tx: 17, ty: 24, w: 2, rayLength: 72 },
    { tx: 10, ty: 29, w: 2, rayLength: 68 },
    { tx: 17, ty: 29, w: 2, rayLength: 68 },
    // Dirección, Preceptoría & Cocina windows
    { tx: 10, ty: 35, w: 2, rayLength: 68 },
    { tx: 17, ty: 35, w: 2, rayLength: 64 },
    { tx: 10, ty: 39, w: 2, rayLength: 64 },
    // South Classrooms (facing south corridor & gardens)
    { tx: 27, ty: 38, w: 2, rayLength: 78 },
    { tx: 33, ty: 38, w: 2, rayLength: 78 },
    { tx: 39, ty: 38, w: 2, rayLength: 78 },
    // East Wing (Biblioteca, Lab Este, Aulas Este)
    { tx: 47, ty: 22, w: 2, rayLength: 78 },
    { tx: 47, ty: 27, w: 2, rayLength: 66 },
    { tx: 47, ty: 31, w: 2, rayLength: 66 },
    { tx: 47, ty: 35, w: 2, rayLength: 66 },
    { tx: 47, ty: 39, w: 2, rayLength: 66 },
  ];

  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    tileSize: TILE_SIZE,
    floors,
    walls,
    doors,
    windows,
    collision,
    props,
    zones,
    interactives,
    spawn: { tx: 43, ty: 38 }, // Inside south-east main entrance corridor looking up toward courtyard
    courtRect,
    stageRect,
    courtyardGardenRect,
    flagTile,
  };
}
