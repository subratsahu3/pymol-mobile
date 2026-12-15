import type {
  AlignmentResult,
  AtomLike,
  HBondResult,
  SequenceResidue,
  StructureStats
} from '../types/molecular.ts';
import { isOrganicLigandAtom, isProteinAtom, isWaterAtom } from './selection.ts';

export const THREE_TO_ONE: Record<string, string> = {
  ALA: 'A', ARG: 'R', ASN: 'N', ASP: 'D', CYS: 'C',
  GLN: 'Q', GLU: 'E', GLY: 'G', HIS: 'H', ILE: 'I',
  LEU: 'L', LYS: 'K', MET: 'M', PHE: 'F', PRO: 'P',
  SER: 'S', THR: 'T', TRP: 'W', TYR: 'Y', VAL: 'V',
  MSE: 'M', HID: 'H', HIE: 'H', HIP: 'H', SEC: 'U', PYL: 'O'
};

// Kyte-Doolittle hydrophobicity scale
export const KYTE_DOOLITTLE: Record<string, number> = {
  ILE: 4.5, VAL: 4.2, LEU: 3.8, PHE: 2.8, CYS: 2.5,
  MET: 1.9, ALA: 1.8, GLY: -0.4, THR: -0.7, SER: -0.8,
  TRP: -0.9, TYR: -1.3, PRO: -1.6, HIS: -3.2, GLU: -3.5,
  GLN: -3.5, ASP: -3.5, ASN: -3.5, LYS: -3.9, ARG: -4.5
};

export function hydrophobicityColor(resn?: string): string {
  const key = (resn ?? '').trim().toUpperCase();
  const val = KYTE_DOOLITTLE[key];
  if (val === undefined) return '#94a3b8';
  // Map [-4.5 .. 4.5] -> hydrophilic cyan/blue (#38bdf8) to neutral white (#e2e8f0) to hydrophobic orange/amber (#f97316)
  if (val >= 0) {
    const t = Math.min(1, val / 4.5);
    const r = Math.round(226 + (249 - 226) * t);
    const g = Math.round(232 + (115 - 232) * t);
    const b = Math.round(240 + (22 - 240) * t);
    return `rgb(${r},${g},${b})`;
  }
  const t = Math.min(1, Math.abs(val) / 4.5);
  const r = Math.round(226 + (56 - 226) * t);
  const g = Math.round(232 + (189 - 232) * t);
  const b = Math.round(240 + (248 - 240) * t);
  return `rgb(${r},${g},${b})`;
}

export function distance3D(
  a: Pick<AtomLike, 'x' | 'y' | 'z'>,
  b: Pick<AtomLike, 'x' | 'y' | 'z'>
): number {
  const dx = (a.x ?? 0) - (b.x ?? 0);
  const dy = (a.y ?? 0) - (b.y ?? 0);
  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function angle3D(
  a: Pick<AtomLike, 'x' | 'y' | 'z'>,
  b: Pick<AtomLike, 'x' | 'y' | 'z'>,
  c: Pick<AtomLike, 'x' | 'y' | 'z'>
): number {
  const v1x = (a.x ?? 0) - (b.x ?? 0);
  const v1y = (a.y ?? 0) - (b.y ?? 0);
  const v1z = (a.z ?? 0) - (b.z ?? 0);
  const v2x = (c.x ?? 0) - (b.x ?? 0);
  const v2y = (c.y ?? 0) - (b.y ?? 0);
  const v2z = (c.z ?? 0) - (b.z ?? 0);

  const mag1 = Math.sqrt(v1x * v1x + v1y * v1y + v1z * v1z);
  const mag2 = Math.sqrt(v2x * v2x + v2y * v2y + v2z * v2z);
  if (mag1 < 1e-8 || mag2 < 1e-8) return 0;

  const cosTheta = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (mag1 * mag2)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

export function centroid3D(atoms: AtomLike[]): { x: number; y: number; z: number } | null {
  if (atoms.length === 0) return null;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const a of atoms) {
    sx += a.x ?? 0;
    sy += a.y ?? 0;
    sz += a.z ?? 0;
  }
  return {
    x: sx / atoms.length,
    y: sy / atoms.length,
    z: sz / atoms.length
  };
}

export function extractSequence(atoms: AtomLike[]): SequenceResidue[] {
  const seen = new Map<string, SequenceResidue>();
  for (const atom of atoms) {
    if (isWaterAtom(atom)) continue;
    const chain = (atom.chain ?? 'A').trim() || 'A';
    const resi = atom.resi ?? 0;
    const resn = (atom.resn ?? 'UNK').trim().toUpperCase();
    const key = `${chain}:${resi}:${resn}`;
    if (!seen.has(key)) {
      const ssRaw = (atom.ss ?? 'c').toLowerCase();
      const ss: 'h' | 's' | 'c' = ssRaw === 'h' ? 'h' : ssRaw === 's' ? 's' : 'c';
      seen.set(key, {
        chain,
        resi,
        resn,
        oneLetter: THREE_TO_ONE[resn] ?? (atom.hetflag ? '•' : 'X'),
        ss,
        hydrophobicity: KYTE_DOOLITTLE[resn] ?? 0,
        isHet: Boolean(atom.hetflag)
      });
    }
  }
  return Array.from(seen.values());
}

export function computeStructureStats(atoms: AtomLike[]): StructureStats {
  const chains = new Set<string>();
  const residues = new Set<string>();
  const ligands = new Set<string>();
  const helixResidues = new Set<string>();
  const sheetResidues = new Set<string>();

  let proteinAtoms = 0;
  let hetAtoms = 0;
  let waterAtoms = 0;
  let hydroSum = 0;
  let hydroCount = 0;

  for (const a of atoms) {
    const chain = (a.chain ?? 'A').trim() || 'A';
    chains.add(chain);
    const resKey = `${chain}:${a.resi ?? 0}`;

    if (isWaterAtom(a)) {
      waterAtoms++;
      continue;
    }

    residues.add(resKey);

    if (isProteinAtom(a)) {
      proteinAtoms++;
      const resn = (a.resn ?? '').trim().toUpperCase();
      const kd = KYTE_DOOLITTLE[resn];
      if (kd !== undefined && (a.atom ?? '').trim().toUpperCase() === 'CA') {
        hydroSum += kd;
        hydroCount++;
      }
      if (a.ss === 'h') helixResidues.add(resKey);
      else if (a.ss === 's') sheetResidues.add(resKey);
    } else if (a.hetflag) {
      hetAtoms++;
      if (isOrganicLigandAtom(a) && a.resn) {
        ligands.add(a.resn.trim().toUpperCase());
      }
    }
  }

  return {
    atomCount: atoms.length,
    proteinAtoms,
    hetAtoms,
    waterAtoms,
    chains: Array.from(chains).sort(),
    residueCount: residues.size,
    ligands: Array.from(ligands).sort(),
    helixCount: helixResidues.size,
    sheetCount: sheetResidues.size,
    meanHydrophobicity: hydroCount > 0 ? Number((hydroSum / hydroCount).toFixed(2)) : 0
  };
}

/**
 * Spatial-grid accelerated geometric hydrogen-bond detector for N/O/S polar heavy atoms.
 * Defaults to 2.4–3.5 Å heavy-atom cutoff excluding same-residue or sequential backbone self-contacts.
 */
export function detectHydrogenBonds(
  atoms: AtomLike[],
  maxDist = 3.5,
  minDist = 2.2,
  maxResults = 160
): HBondResult[] {
  const polarSet = new Set(['N', 'O', 'S', 'F']);
  const polarIndices: number[] = [];
  for (let i = 0; i < atoms.length; i++) {
    const elem = (atoms[i].elem ?? '').trim().toUpperCase();
    if (polarSet.has(elem) && !isWaterAtom(atoms[i])) {
      polarIndices.push(i);
    }
  }

  const cellSize = maxDist;
  const grid = new Map<string, number[]>();
  const cellKey = (x: number, y: number, z: number) =>
    `${Math.floor(x / cellSize)},${Math.floor(y / cellSize)},${Math.floor(z / cellSize)}`;

  for (const idx of polarIndices) {
    const a = atoms[idx];
    const key = cellKey(a.x ?? 0, a.y ?? 0, a.z ?? 0);
    const list = grid.get(key);
    if (list) list.push(idx);
    else grid.set(key, [idx]);
  }

  const results: HBondResult[] = [];
  const seenPairs = new Set<string>();

  for (const i of polarIndices) {
    const a = atoms[i];
    const cx = Math.floor((a.x ?? 0) / cellSize);
    const cy = Math.floor((a.y ?? 0) / cellSize);
    const cz = Math.floor((a.z ?? 0) / cellSize);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const bucket = grid.get(`${cx + dx},${cy + dy},${cz + dz}`);
          if (!bucket) continue;
          for (const j of bucket) {
            if (j <= i) continue;
            const b = atoms[j];
            // Skip same residue
            if ((a.chain ?? '') === (b.chain ?? '') && a.resi === b.resi) continue;
            // Skip immediate covalent peptide neighbor backbone N-O/C-N contacts
            if (
              (a.chain ?? '') === (b.chain ?? '') &&
              Math.abs((a.resi ?? 0) - (b.resi ?? 0)) === 1 &&
              ['N', 'O', 'C'].includes((a.atom ?? '').trim().toUpperCase()) &&
              ['N', 'O', 'C'].includes((b.atom ?? '').trim().toUpperCase())
            ) {
              continue;
            }

            const dist = distance3D(a, b);
            if (dist >= minDist && dist <= maxDist) {
              const pairId = `${i}-${j}`;
              if (seenPairs.has(pairId)) continue;
              seenPairs.add(pairId);

              results.push({
                donorIndex: i,
                acceptorIndex: j,
                donorLabel: `${a.chain ?? 'A'}:${a.resn ?? ''}${a.resi ?? ''}.${a.atom ?? ''}`,
                acceptorLabel: `${b.chain ?? 'A'}:${b.resn ?? ''}${b.resi ?? ''}.${b.atom ?? ''}`,
                distance: Number(dist.toFixed(2)),
                from: { x: a.x ?? 0, y: a.y ?? 0, z: a.z ?? 0 },
                to: { x: b.x ?? 0, y: b.y ?? 0, z: b.z ?? 0 }
              });

              if (results.length >= maxResults) {
                return results.sort((u, v) => u.distance - v.distance);
              }
            }
          }
        }
      }
    }
  }

  return results.sort((u, v) => u.distance - v.distance);
}

/**
 * Computes optimal rigid-body superposition (Kabsch via Jacobi 4x4 quaternion eigensolver)
 * returning transformed mobile coordinates and C-alpha RMSD.
 */
export function computeKabschAlignment(
  mobileAtoms: AtomLike[],
  targetAtoms: AtomLike[]
): { result: AlignmentResult; transformPoint: (p: { x: number; y: number; z: number }) => { x: number; y: number; z: number } } {
  const mobileCAs = mobileAtoms.filter((a) => (a.atom ?? '').trim().toUpperCase() === 'CA');
  const targetCAs = targetAtoms.filter((a) => (a.atom ?? '').trim().toUpperCase() === 'CA');

  const n = Math.min(mobileCAs.length, targetCAs.length);
  if (n < 3) {
    throw new Error('Need at least 3 C-alpha atoms in both structures to align.');
  }

  const P = mobileCAs.slice(0, n).map((a) => [a.x ?? 0, a.y ?? 0, a.z ?? 0]);
  const Q = targetCAs.slice(0, n).map((a) => [a.x ?? 0, a.y ?? 0, a.z ?? 0]);

  const meanP = [0, 0, 0];
  const meanQ = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      meanP[k] += P[i][k] / n;
      meanQ[k] += Q[i][k] / n;
    }
  }

  // Cross-covariance matrix S = sum (p_i - meanP)(q_i - meanQ)^T
  const S = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0]
  ];
  for (let i = 0; i < n; i++) {
    const px = P[i][0] - meanP[0];
    const py = P[i][1] - meanP[1];
    const pz = P[i][2] - meanP[2];
    const qx = Q[i][0] - meanQ[0];
    const qy = Q[i][1] - meanQ[1];
    const qz = Q[i][2] - meanQ[2];
    S[0][0] += px * qx; S[0][1] += px * qy; S[0][2] += px * qz;
    S[1][0] += py * qx; S[1][1] += py * qy; S[1][2] += py * qz;
    S[2][0] += pz * qx; S[2][1] += pz * qy; S[2][2] += pz * qz;
  }

  // Davenport K-matrix (symmetric 4x4) for Horn's quaternion method
  const K = [
    [S[0][0] + S[1][1] + S[2][2], S[1][2] - S[2][1], S[2][0] - S[0][2], S[0][1] - S[1][0]],
    [S[1][2] - S[2][1], S[0][0] - S[1][1] - S[2][2], S[0][1] + S[1][0], S[2][0] + S[0][2]],
    [S[2][0] - S[0][2], S[0][1] + S[1][0], -S[0][0] + S[1][1] - S[2][2], S[1][2] + S[2][1]],
    [S[0][1] - S[1][0], S[2][0] + S[0][2], S[1][2] + S[2][1], -S[0][0] - S[1][1] + S[2][2]]
  ];

  const q = largestEigenvector4x4(K);
  const R = quaternionToMatrix(q);

  let sqErr = 0;
  for (let i = 0; i < n; i++) {
    const px = P[i][0] - meanP[0];
    const py = P[i][1] - meanP[1];
    const pz = P[i][2] - meanP[2];
    const rx = R[0][0] * px + R[0][1] * py + R[0][2] * pz + meanQ[0];
    const ry = R[1][0] * px + R[1][1] * py + R[1][2] * pz + meanQ[1];
    const rz = R[2][0] * px + R[2][1] * py + R[2][2] * pz + meanQ[2];
    const dx = rx - Q[i][0];
    const dy = ry - Q[i][1];
    const dz = rz - Q[i][2];
    sqErr += dx * dx + dy * dy + dz * dz;
  }
  const rmsd = Number(Math.sqrt(sqErr / n).toFixed(3));

  const transformPoint = (pt: { x: number; y: number; z: number }) => {
    const px = pt.x - meanP[0];
    const py = pt.y - meanP[1];
    const pz = pt.z - meanP[2];
    return {
      x: R[0][0] * px + R[0][1] * py + R[0][2] * pz + meanQ[0],
      y: R[1][0] * px + R[1][1] * py + R[1][2] * pz + meanQ[1],
      z: R[2][0] * px + R[2][1] * py + R[2][2] * pz + meanQ[2]
    };
  };

  return {
    result: {
      mobileName: 'mobile',
      targetName: 'target',
      matchedPairs: n,
      rmsd
    },
    transformPoint
  };
}

function largestEigenvector4x4(mat: number[][]): [number, number, number, number] {
  const A = mat.map((row) => [...row]);
  const V = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1]
  ];

  for (let iter = 0; iter < 50; iter++) {
    let p = 0;
    let q = 1;
    let maxVal = Math.abs(A[0][1]);
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        if (Math.abs(A[i][j]) > maxVal) {
          maxVal = Math.abs(A[i][j]);
          p = i;
          q = j;
        }
      }
    }
    if (maxVal < 1e-12) break;

    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    A[p][p] = app - t * apq;
    A[q][q] = aqq + t * apq;
    A[p][q] = 0;
    A[q][p] = 0;

    for (let r = 0; r < 4; r++) {
      if (r !== p && r !== q) {
        const arp = A[r][p];
        const arq = A[r][q];
        A[r][p] = c * arp - s * arq;
        A[p][r] = A[r][p];
        A[r][q] = s * arp + c * arq;
        A[q][r] = A[r][q];
      }
      const vrp = V[r][p];
      const vrq = V[r][q];
      V[r][p] = c * vrp - s * vrq;
      V[r][q] = s * vrp + c * vrq;
    }
  }

  let bestCol = 0;
  let bestEig = A[0][0];
  for (let i = 1; i < 4; i++) {
    if (A[i][i] > bestEig) {
      bestEig = A[i][i];
      bestCol = i;
    }
  }
  return [V[0][bestCol], V[1][bestCol], V[2][bestCol], V[3][bestCol]];
}

function quaternionToMatrix(q: [number, number, number, number]): number[][] {
  const [w, x, y, z] = q;
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]
  ];
}
