import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  angle3D,
  computeKabschAlignment,
  computeStructureStats,
  detectHydrogenBonds,
  distance3D,
  extractSequence
} from '../src/core/analysis.ts';
import type { AtomLike } from '../src/types/molecular.ts';

describe('Molecular analysis & geometry', () => {
  it('computes 3D distance and bond angle accurately', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 3, y: 4, z: 0 };
    assert.equal(distance3D(a, b), 5);

    const ang = angle3D({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    assert.ok(Math.abs(ang - 90) < 1e-6);
  });

  it('detects polar hydrogen bonds within cutoff while ignoring same-residue atoms', () => {
    const atoms: AtomLike[] = [
      { atom: 'N', elem: 'N', resn: 'ASN', resi: 1, chain: 'A', x: 0, y: 0, z: 0 },
      { atom: 'O', elem: 'O', resn: 'ASN', resi: 1, chain: 'A', x: 2.8, y: 0, z: 0 }, // same residue -> skip
      { atom: 'O', elem: 'O', resn: 'TYR', resi: 5, chain: 'A', x: 2.9, y: 0, z: 0 }, // valid H-bond
      { atom: 'O', elem: 'O', resn: 'TRP', resi: 9, chain: 'A', x: 8.0, y: 0, z: 0 }  // too far
    ];
    const hbonds = detectHydrogenBonds(atoms, 3.5);
    assert.equal(hbonds.length, 1);
    assert.equal(hbonds[0].distance, 2.9);
  });

  it('extracts sequence and structure stats', () => {
    const atoms: AtomLike[] = [
      { atom: 'CA', elem: 'C', resn: 'ALA', resi: 1, chain: 'A', hetflag: false, ss: 'h' },
      { atom: 'CA', elem: 'C', resn: 'TRP', resi: 2, chain: 'A', hetflag: false, ss: 'h' },
      { atom: 'C1', elem: 'C', resn: 'LIG', resi: 99, chain: 'A', hetflag: true, ss: 'c' }
    ];
    const seq = extractSequence(atoms);
    assert.equal(seq.map((r) => r.oneLetter).join(''), 'AW•');
    const stats = computeStructureStats(atoms);
    assert.equal(stats.atomCount, 3);
    assert.deepEqual(stats.ligands, ['LIG']);
    assert.equal(stats.helixCount, 2);
  });

  it('recovers near-zero RMSD on rigidly rotated/translated C-alpha coordinates', () => {
    const target: AtomLike[] = [
      { atom: 'CA', x: 0, y: 0, z: 0 },
      { atom: 'CA', x: 3.8, y: 0, z: 0 },
      { atom: 'CA', x: 3.8, y: 3.8, z: 0 },
      { atom: 'CA', x: 0, y: 3.8, z: 2.0 }
    ];
    // Rotate 90 deg around Z and translate by (10, -5, 3)
    const mobile: AtomLike[] = target.map((a) => ({
      atom: 'CA',
      x: -(a.y ?? 0) + 10,
      y: (a.x ?? 0) - 5,
      z: (a.z ?? 0) + 3
    }));

    const { result, transformPoint } = computeKabschAlignment(mobile, target);
    assert.equal(result.matchedPairs, 4);
    assert.ok(result.rmsd < 0.001, `Expected RMSD < 0.001, got ${result.rmsd}`);

    const aligned0 = transformPoint({ x: mobile[0].x!, y: mobile[0].y!, z: mobile[0].z! });
    assert.ok(distance3D(aligned0, target[0]) < 0.001);
  });
});
