export type Direction = 'down' | 'up' | 'left' | 'right';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED';

export type FloorType =
  | 'grass'
  | 'brick_patio'
  | 'wood_floor'
  | 'corridor_tile'
  | 'courtyard_stone'
  | 'courtyard_diamond'
  | 'bath_pink'
  | 'bath_blue'
  | 'kitchen_tile'
  | 'sum_floor'
  | 'stage_wood'
  | 'court_asphalt'
  | 'sidewalk'
  | 'road'
  | 'garden_soil'
  | 'garden_grass'
  | 'door_threshold';

export type LightingMood = 'day' | 'golden' | 'evening';

export type PropKind =
  | 'tree_green'
  | 'tree_pink'
  | 'tree_courtyard'
  | 'bush_flower'
  | 'bush_green'
  | 'rock'
  | 'potted_plant'
  | 'planter_round'
  | 'lamp_post'
  | 'bench_h'
  | 'bench_v'
  | 'flagpole'
  | 'student_desk'
  | 'teacher_desk'
  | 'pc_desk'
  | 'pc_tower'
  | 'printer_table'
  | 'repair_bench'
  | 'workshop_machine'
  | 'chalkboard'
  | 'bulletin_board'
  | 'projector'
  | 'locker_bank'
  | 'fire_extinguisher'
  | 'wall_clock'
  | 'auditorium_seat'
  | 'speaker'
  | 'bookshelf'
  | 'library_table'
  | 'library_pc'
  | 'office_desk_pc'
  | 'office_desk'
  | 'fridge'
  | 'kitchen_counter_stove'
  | 'kitchen_counter_sink'
  | 'kitchen_cabinet'
  | 'kitchen_table'
  | 'toilet_stall_pink'
  | 'toilet_stall_blue'
  | 'sink_mirror'
  | 'urinal'
  | 'water_fountain'
  | 'trash_bin'
  | 'fence_pillar'
  | 'fence_rail'
  | 'fence_gate_double'
  | 'fence_gate_single'
  | 'hedge';

export interface WindowSpec {
  tx: number;
  ty: number;
  w?: number;
  rayLength?: number;
}

export interface MapProp {
  id: string;
  kind: PropKind;
  tx: number;
  ty: number;
  w?: number;
  h?: number;
  solid?: boolean;
  variant?: number;
}

export interface CampusZone {
  id: string;
  name: string;
  category: 'Academico' | 'Taller' | 'Comun' | 'Servicio' | 'Exterior';
  x: number;
  y: number;
  w: number;
  h: number;
  description: string;
}

export interface InteractiveSpot {
  id: string;
  tx: number;
  ty: number;
  title: string;
  message: string;
  zoneId: string;
}

export interface MapBlueprint {
  cols: number;
  rows: number;
  tileSize: number;
  floors: FloorType[][];
  walls: boolean[][];
  doors: { tx: number; ty: number; orientation: 'h' | 'v' }[];
  windows: WindowSpec[];
  collision: boolean[][];
  props: MapProp[];
  zones: CampusZone[];
  interactives: InteractiveSpot[];
  spawn: { tx: number; ty: number };
  courtRect: { x: number; y: number; w: number; h: number };
  stageRect: { x: number; y: number; w: number; h: number };
  courtyardGardenRect: { x: number; y: number; w: number; h: number };
  flagTile: { tx: number; ty: number };
}

export interface SoccerBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface NpcStudent {
  id: string;
  name: string;
  role: 'patrol' | 'soccer' | 'hangout';
  variant: number;
  x: number;
  y: number;
  z: number;
  vz: number;
  dir: Direction;
  moving: boolean;
  animTime: number;
  speed: number;
  waypoints: { x: number; y: number }[];
  waypointIndex: number;
  pauseTimer: number;
  kickCooldown: number;
  dialogues: string[];
  dialogueIndex: number;
  team?: 'celeste' | 'rojo';
}

export interface CollectibleItem {
  id: string;
  kind: 'ram' | 'pendrive';
  name: string;
  hint: string;
  tx: number;
  ty: number;
  color: string;
  accent: string;
  collected: boolean;
}

export interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  z?: number;
  vz?: number;
}

export interface EnergyProjectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  trail: { x: number; y: number }[];
}

export interface ShockwaveEffect {
  id: string;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  hitCells: Set<string>;
}

export interface RubblePatch {
  key: string;
  tx: number;
  ty: number;
  w: number;
  h: number;
  kind: 'wall' | 'prop';
  propId?: string;
  respawnTimer: number;
  maxTimer: number;
}

export interface RemotePlayer {
  id: string;
  name: string;
  colorIndex: number; // 0..5
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  dir: Direction;
  moving: boolean;
  running: boolean;
  animTime: number;
  castFlash: number;
}

export interface PlayerColorOption {
  index: number;
  name: string;
  hex: string;
  accent: string;
  paletteIndex: number;
}


