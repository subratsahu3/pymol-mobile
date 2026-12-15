import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { inferFetchSource, parsePyMOLCommand } from '../src/core/pymolParser.ts';

describe('PyMOL CLI parser', () => {
  it('infers PDB, AlphaFold, and PubChem sources automatically', () => {
    assert.equal(inferFetchSource('1CRN'), 'pdb');
    assert.equal(inferFetchSource('4hhb'), 'pdb');
    assert.equal(inferFetchSource('P04637'), 'alphafold');
    assert.equal(inferFetchSource('AF-P00533'), 'alphafold');
    assert.equal(inferFetchSource('aspirin'), 'pubchem');
    assert.equal(inferFetchSource('2244'), 'pubchem');
  });

  it('parses show, hide, as, and color commands with selections', () => {
    assert.deepEqual(parsePyMOLCommand('show sticks, ligand'), {
      type: 'show',
      rep: 'stick',
      selection: 'ligand'
    });
    assert.deepEqual(parsePyMOLCommand('as cartoon, chain A'), {
      type: 'as',
      rep: 'cartoon',
      selection: 'chain A'
    });
    assert.deepEqual(parsePyMOLCommand('hide waters'), {
      type: 'hide',
      rep: 'waters',
      selection: 'water'
    });
    assert.deepEqual(parsePyMOLCommand('color hydrophobic, protein'), {
      type: 'color',
      color: 'hydrophobic',
      selection: 'protein'
    });
  });

  it('parses select, measure, hbonds, and align commands', () => {
    assert.deepEqual(parsePyMOLCommand('select pocket, resi 10-25 and chain A'), {
      type: 'select',
      name: 'pocket',
      selection: 'resi 10-25 and chain A'
    });
    assert.deepEqual(parsePyMOLCommand('measure resi 10 and name CA, resi 20 and name CA'), {
      type: 'measure',
      sel1: 'resi 10 and name CA',
      sel2: 'resi 20 and name CA'
    });
    assert.deepEqual(parsePyMOLCommand('hbonds 3.2'), {
      type: 'hbonds',
      enabled: true,
      cutoff: 3.2
    });
    assert.deepEqual(parsePyMOLCommand('align model1, model2'), {
      type: 'align',
      mobile: 'model1',
      target: 'model2'
    });
  });

  it('returns helpful error objects on malformed commands', () => {
    const badShow = parsePyMOLCommand('show banana');
    assert.equal(badShow.type, 'error');
    const badCmd = parsePyMOLCommand('notacommand 123');
    assert.equal(badCmd.type, 'error');
  });
});
