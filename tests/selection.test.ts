import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { compileSelectionPredicate, filterAtoms } from '../src/core/selection.ts';
import type { AtomLike } from '../src/types/molecular.ts';

const SAMPLE_ATOMS: AtomLike[] = [
  { serial: 1, atom: 'N', elem: 'N', resn: 'ALA', resi: 10, chain: 'A', hetflag: false, ss: 'h', x: 0, y: 0, z: 0 },
  { serial: 2, atom: 'CA', elem: 'C', resn: 'ALA', resi: 10, chain: 'A', hetflag: false, ss: 'h', x: 1.4, y: 0, z: 0 },
  { serial: 3, atom: 'CB', elem: 'C', resn: 'ALA', resi: 10, chain: 'A', hetflag: false, ss: 'h', x: 2.1, y: 1.2, z: 0 },
  { serial: 4, atom: 'CA', elem: 'C', resn: 'GLU', resi: 15, chain: 'B', hetflag: false, ss: 's', x: 4, y: 0, z: 0 },
  { serial: 5, atom: 'C1', elem: 'C', resn: 'ATP', resi: 301, chain: 'A', hetflag: true, ss: 'c', x: 5, y: 1, z: 0 },
  { serial: 6, atom: 'FE', elem: 'FE', resn: 'HEM', resi: 302, chain: 'A', hetflag: true, ss: 'c', x: 6, y: 1, z: 0 },
  { serial: 7, atom: 'O', elem: 'O', resn: 'HOH', resi: 500, chain: 'A', hetflag: true, ss: 'c', x: 9, y: 2, z: 0 }
];

describe('PyMOL selection compiler', () => {
  it('filters protein, ligand, metals, and water correctly', () => {
    assert.equal(filterAtoms(SAMPLE_ATOMS, 'protein').length, 4);
    assert.deepEqual(
      filterAtoms(SAMPLE_ATOMS, 'ligand').map((a) => a.resn),
      ['ATP']
    );
    assert.deepEqual(
      filterAtoms(SAMPLE_ATOMS, 'metals').map((a) => a.elem),
      ['FE']
    );
    assert.deepEqual(
      filterAtoms(SAMPLE_ATOMS, 'water').map((a) => a.resn),
      ['HOH']
    );
  });

  it('supports boolean operators, ranges, and aliases', () => {
    const res = filterAtoms(SAMPLE_ATOMS, '(chain A and resi 10-12) and not name N');
    assert.deepEqual(
      res.map((a) => a.atom),
      ['CA', 'CB']
    );

    const charged = filterAtoms(SAMPLE_ATOMS, 'charged or e. FE');
    assert.deepEqual(
      charged.map((a) => a.resn),
      ['GLU', 'HEM']
    );
  });

  it('supports byres expansion and named selections', () => {
    const named = new Map([['pocket', 'chain A and name CB']]);
    const res = filterAtoms(SAMPLE_ATOMS, 'byres pocket', named);
    assert.deepEqual(
      res.map((a) => a.serial),
      [1, 2, 3]
    );
  });

  it('throws clear error on unknown selection keyword', () => {
    assert.throws(() => compileSelectionPredicate('foobar_invalid'), /Unknown selection keyword/);
  });
});
