import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BUNDLED_SAMPLES } from '../src/data/samples.ts';

describe('Bundled offline molecular structures', () => {
  it('all SDF samples have valid atom counts and unique, non-self bonds', () => {
    for (const sample of Object.values(BUNDLED_SAMPLES)) {
      if (sample.format !== 'sdf') continue;
      const lines = sample.data.split(/\r?\n/);
      const countsLine = lines[3];
      const atomCount = Number(countsLine.slice(0, 3).trim());
      const bondCount = Number(countsLine.slice(3, 6).trim());
      assert.ok(atomCount > 0 && bondCount > 0, `${sample.id} invalid SDF counts`);

      const seenBonds = new Set<string>();
      const bondStart = 4 + atomCount;
      for (let i = 0; i < bondCount; i++) {
        const line = lines[bondStart + i];
        const a = Number(line.slice(0, 3).trim());
        const b = Number(line.slice(3, 6).trim());
        assert.notEqual(a, b, `${sample.id} has self-bond on atom ${a}`);
        assert.ok(a >= 1 && a <= atomCount && b >= 1 && b <= atomCount, `${sample.id} bond index out of range`);
        const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
        assert.ok(!seenBonds.has(key), `${sample.id} has duplicate bond ${key}`);
        seenBonds.add(key);
      }
    }
  });

  it('all PDB samples have valid ATOM/HETATM coordinates with no NaN', () => {
    for (const sample of Object.values(BUNDLED_SAMPLES)) {
      if (sample.format !== 'pdb') continue;
      const atomLines = sample.data.split(/\r?\n/).filter((l) => l.startsWith('ATOM') || l.startsWith('HETATM'));
      assert.ok(atomLines.length > 0, `${sample.id} has no ATOM/HETATM lines`);
      for (const l of atomLines) {
        const x = Number(l.slice(30, 38).trim());
        const y = Number(l.slice(38, 46).trim());
        const z = Number(l.slice(46, 54).trim());
        assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${sample.id} non-finite coord`);
      }
    }
  });
});
