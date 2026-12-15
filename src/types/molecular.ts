export type StructureFormat = 'pdb' | 'cif' | 'sdf' | 'mol2' | 'xyz' | 'pqr';

export type RepresentationType =
  | 'cartoon'
  | 'stick'
  | 'sphere'
  | 'line'
  | 'cross'
  | 'surface'
  | 'ballstick';

export type ColorScheme =
  | 'spectrum'
  | 'chain'
  | 'ss'
  | 'element'
  | 'hydrophobic'
  | 'bfactor'
  | 'amber'
  | string;

export type FetchSource = 'auto' | 'pdb' | 'alphafold' | 'pubchem';

export interface AtomLike {
  serial?: number;
  atom?: string;
  elem?: string;
  resn?: string;
  resi?: number;
  chain?: string;
  hetflag?: boolean;
  ss?: string;
  b?: number;
  x?: number;
  y?: number;
  z?: number;
  model?: number;
}

export interface LoadedModelInfo {
  id: string;
  name: string;
  source: string;
  format: StructureFormat;
  atomCount: number;
  chains: string[];
  residueCount: number;
  ligands: string[];
  hasProtein: boolean;
  visible: boolean;
}

export interface SequenceResidue {
  chain: string;
  resi: number;
  resn: string;
  oneLetter: string;
  ss: 'h' | 's' | 'c';
  hydrophobicity: number;
  isHet: boolean;
}

export interface HBondResult {
  donorIndex: number;
  acceptorIndex: number;
  donorLabel: string;
  acceptorLabel: string;
  distance: number;
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
}

export interface MeasurementResult {
  id: string;
  kind: 'distance' | 'angle';
  label: string;
  value: number;
  unit: 'Å' | '°';
  points: Array<{ x: number; y: number; z: number }>;
}

export interface AlignmentResult {
  mobileName: string;
  targetName: string;
  matchedPairs: number;
  rmsd: number;
}

export interface StructureStats {
  atomCount: number;
  proteinAtoms: number;
  hetAtoms: number;
  waterAtoms: number;
  chains: string[];
  residueCount: number;
  ligands: string[];
  helixCount: number;
  sheetCount: number;
  meanHydrophobicity: number;
}

export type PyMOLCommand =
  | { type: 'fetch'; id: string; source: FetchSource }
  | { type: 'load'; target: string }
  | { type: 'show'; rep: RepresentationType | 'all'; selection: string }
  | { type: 'hide'; rep: RepresentationType | 'everything' | 'labels' | 'waters' | 'hetatm'; selection: string }
  | { type: 'as'; rep: RepresentationType; selection: string }
  | { type: 'color'; color: ColorScheme; selection: string }
  | { type: 'select'; name: string; selection: string }
  | { type: 'zoom'; selection: string }
  | { type: 'center'; selection: string }
  | { type: 'orient'; selection: string }
  | { type: 'reset' }
  | { type: 'measure'; sel1: string; sel2: string }
  | { type: 'hbonds'; enabled: boolean; cutoff?: number }
  | { type: 'label'; selection: string; mode: 'resi' | 'resn' | 'atom' | 'clear' }
  | { type: 'bg_color'; color: string }
  | { type: 'spin'; enabled?: boolean }
  | { type: 'png' }
  | { type: 'align'; mobile: string; target: string }
  | { type: 'delete'; target: string }
  | { type: 'clear' }
  | { type: 'help'; topic?: string }
  | { type: 'error'; message: string };
