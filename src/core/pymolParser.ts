import type { ColorScheme, FetchSource, PyMOLCommand, RepresentationType } from '../types/molecular.ts';

const REP_ALIASES: Record<string, RepresentationType> = {
  cartoon: 'cartoon',
  cartoons: 'cartoon',
  ribbon: 'cartoon',
  ribbons: 'cartoon',
  stick: 'stick',
  sticks: 'stick',
  licorice: 'stick',
  sphere: 'sphere',
  spheres: 'sphere',
  cpk: 'sphere',
  spacefill: 'sphere',
  vdw: 'sphere',
  line: 'line',
  lines: 'line',
  wire: 'line',
  wireframe: 'line',
  cross: 'cross',
  surface: 'surface',
  surf: 'surface',
  ballstick: 'ballstick',
  'ball+stick': 'ballstick',
  ball: 'ballstick'
};

const COLOR_ALIASES: Record<string, ColorScheme> = {
  spectrum: 'spectrum',
  rainbow: 'spectrum',
  chain: 'chain',
  chains: 'chain',
  bychain: 'chain',
  ss: 'ss',
  secondary: 'ss',
  element: 'element',
  cpk: 'element',
  elem: 'element',
  hydrophobic: 'hydrophobic',
  hydrophobicity: 'hydrophobic',
  kd: 'hydrophobic',
  bfactor: 'bfactor',
  b: 'bfactor',
  plddt: 'bfactor',
  amber: 'amber'
};

export const PYMOL_COMMANDS_HELP: Array<{ cmd: string; syntax: string; description: string }> = [
  { cmd: 'fetch', syntax: 'fetch <id> [pdb|af|pubchem]', description: 'Download from RCSB PDB, AlphaFold DB, or PubChem' },
  { cmd: 'load', syntax: 'load <1crn|aspirin|caffeine|heme>', description: 'Load an offline bundled sample molecule' },
  { cmd: 'show', syntax: 'show <cartoon|sticks|spheres|surface|lines|ballstick> [, sel]', description: 'Add representation to selection' },
  { cmd: 'hide', syntax: 'hide <rep|everything|waters|hetatm|labels> [, sel]', description: 'Hide representation or atom group' },
  { cmd: 'as', syntax: 'as <rep> [, sel]', description: 'Replace representations with a single style' },
  { cmd: 'color', syntax: 'color <spectrum|chain|ss|element|hydrophobic|bfactor|red|#hex> [, sel]', description: 'Color atoms or chains' },
  { cmd: 'select', syntax: 'select <name>, <expr>', description: 'Save a named selection (e.g. select pocket, resi 10-30 and chain A)' },
  { cmd: 'zoom', syntax: 'zoom [sel]', description: 'Zoom camera onto selection' },
  { cmd: 'center', syntax: 'center [sel]', description: 'Center camera on selection' },
  { cmd: 'orient', syntax: 'orient [sel]', description: 'Reset view orientation to principal axes' },
  { cmd: 'measure', syntax: 'measure <sel1>, <sel2>', description: 'Measure distance (Å) between two selections' },
  { cmd: 'hbonds', syntax: 'hbonds [on|off|3.5]', description: 'Detect and display hydrogen bonds' },
  { cmd: 'label', syntax: 'label <sel> [, resi|resn|atom|clear]', description: 'Show or clear 3D atom/residue labels' },
  { cmd: 'align', syntax: 'align <mobile>, <target>', description: 'Superpose two loaded models via Cα Kabsch RMSD' },
  { cmd: 'spin', syntax: 'spin [on|off]', description: 'Toggle continuous Y-axis turntable rotation' },
  { cmd: 'bg_color', syntax: 'bg_color <black|white|#0b101b>', description: 'Change viewport background color' },
  { cmd: 'png', syntax: 'png', description: 'Export high-DPI snapshot PNG' },
  { cmd: 'delete', syntax: 'delete <name|all>', description: 'Remove loaded model or clear scene' }
];

function splitArgs(rest: string): string[] {
  if (!rest.trim()) return [];
  if (rest.includes(',')) {
    return rest.split(',').map((s) => s.trim());
  }
  const parts = rest.trim().split(/\s+/);
  if (parts.length <= 1) return parts;
  return [parts[0], parts.slice(1).join(' ')];
}

export function inferFetchSource(id: string): FetchSource {
  const clean = id.trim();
  if (/^\d+$/.test(clean)) return 'pubchem';
  if (/^[0-9][A-Za-z0-9]{3}$/.test(clean) && /[A-Za-z]/.test(clean)) return 'pdb';
  if (/^(AF-)?[OPQ][0-9][A-Z0-9]{3}[0-9]$/i.test(clean) || /^(AF-)?[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2}$/i.test(clean)) {
    return 'alphafold';
  }
  return 'pubchem';
}

export function parsePyMOLCommand(rawInput: string): PyMOLCommand {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { type: 'help' };
  }

  const firstSpace = trimmed.search(/\s/);
  const cmd = (firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace)).toLowerCase();
  const rest = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();

  switch (cmd) {
    case 'fetch': {
      const tokens = rest.split(/[\s,]+/).filter(Boolean);
      if (tokens.length === 0) {
        return { type: 'error', message: 'Usage: fetch <pdb_id|uniprot_id|compound_name> [pdb|af|pubchem]' };
      }
      const id = tokens[0];
      const srcRaw = (tokens[1] ?? '').toLowerCase();
      let source: FetchSource = 'auto';
      if (srcRaw === 'pdb' || srcRaw === 'rcsb') source = 'pdb';
      else if (srcRaw === 'af' || srcRaw === 'alphafold') source = 'alphafold';
      else if (srcRaw === 'pubchem' || srcRaw === 'pc') source = 'pubchem';
      else if (srcRaw) {
        return { type: 'error', message: `Unknown fetch source "${tokens[1]}". Use pdb, af, or pubchem.` };
      }
      return { type: 'fetch', id, source };
    }

    case 'load': {
      if (!rest) {
        return { type: 'error', message: 'Usage: load <1crn|aspirin|caffeine|heme>' };
      }
      return { type: 'load', target: rest.trim() };
    }

    case 'show': {
      const [repRaw, selRaw] = splitArgs(rest);
      if (!repRaw) {
        return { type: 'error', message: 'Usage: show <cartoon|sticks|spheres|surface|lines|ballstick> [, selection]' };
      }
      const lowerRep = repRaw.toLowerCase();
      if (lowerRep === 'all' || lowerRep === 'everything') {
        return { type: 'show', rep: 'all', selection: selRaw || 'all' };
      }
      const rep = REP_ALIASES[lowerRep];
      if (!rep) {
        return { type: 'error', message: `Unknown representation "${repRaw}". Try: cartoon, sticks, spheres, surface, lines, ballstick.` };
      }
      return { type: 'show', rep, selection: selRaw || 'all' };
    }

    case 'as': {
      const [repRaw, selRaw] = splitArgs(rest);
      if (!repRaw) {
        return { type: 'error', message: 'Usage: as <cartoon|sticks|spheres|surface|lines|ballstick> [, selection]' };
      }
      const rep = REP_ALIASES[repRaw.toLowerCase()];
      if (!rep) {
        return { type: 'error', message: `Unknown representation "${repRaw}" for "as".` };
      }
      return { type: 'as', rep, selection: selRaw || 'all' };
    }

    case 'hide': {
      const [repRaw, selRaw] = splitArgs(rest);
      if (!repRaw) {
        return { type: 'error', message: 'Usage: hide <everything|cartoon|sticks|spheres|surface|lines|waters|hetatm|labels> [, selection]' };
      }
      const lower = repRaw.toLowerCase();
      if (lower === 'everything' || lower === 'all') {
        return { type: 'hide', rep: 'everything', selection: selRaw || 'all' };
      }
      if (lower === 'labels' || lower === 'label') {
        return { type: 'hide', rep: 'labels', selection: selRaw || 'all' };
      }
      if (lower === 'waters' || lower === 'water' || lower === 'solvent') {
        return { type: 'hide', rep: 'waters', selection: 'water' };
      }
      if (lower === 'hetatm' || lower === 'het' || lower === 'ligands') {
        return { type: 'hide', rep: 'hetatm', selection: 'hetatm' };
      }
      const rep = REP_ALIASES[lower];
      if (!rep) {
        return { type: 'error', message: `Unknown hide target "${repRaw}".` };
      }
      return { type: 'hide', rep, selection: selRaw || 'all' };
    }

    case 'color':
    case 'colour': {
      const [colorRaw, selRaw] = splitArgs(rest);
      if (!colorRaw) {
        return { type: 'error', message: 'Usage: color <spectrum|chain|ss|element|hydrophobic|bfactor|red|#hex> [, selection]' };
      }
      const lower = colorRaw.toLowerCase();
      const mapped = COLOR_ALIASES[lower] ?? lower;
      return { type: 'color', color: mapped, selection: selRaw || 'all' };
    }

    case 'select':
    case 'sele': {
      if (!rest) {
        return { type: 'error', message: 'Usage: select <name>, <expression>  (e.g. select active, resi 10-25)' };
      }
      if (rest.includes(',')) {
        const idx = rest.indexOf(',');
        const name = rest.slice(0, idx).trim();
        const selection = rest.slice(idx + 1).trim();
        if (!name || !selection) {
          return { type: 'error', message: 'Usage: select <name>, <expression>' };
        }
        return { type: 'select', name, selection };
      }
      return { type: 'select', name: 'sele', selection: rest.trim() };
    }

    case 'zoom':
      return { type: 'zoom', selection: rest || 'all' };

    case 'center':
      return { type: 'center', selection: rest || 'all' };

    case 'orient':
      return { type: 'orient', selection: rest || 'all' };

    case 'reset':
      return { type: 'reset' };

    case 'measure':
    case 'dist':
    case 'distance': {
      const parts = rest.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length < 2) {
        return { type: 'error', message: 'Usage: measure <selection1>, <selection2>  (e.g. measure resi 10 and name CA, resi 25 and name CA)' };
      }
      return { type: 'measure', sel1: parts[0], sel2: parts[1] };
    }

    case 'hbonds':
    case 'hbond': {
      const arg = rest.trim().toLowerCase();
      if (!arg || arg === 'on' || arg === 'show' || arg === 'true') {
        return { type: 'hbonds', enabled: true, cutoff: 3.5 };
      }
      if (arg === 'off' || arg === 'hide' || arg === 'false') {
        return { type: 'hbonds', enabled: false };
      }
      const num = Number(arg);
      if (!Number.isNaN(num) && num >= 1.5 && num <= 6.0) {
        return { type: 'hbonds', enabled: true, cutoff: num };
      }
      return { type: 'error', message: 'Usage: hbonds [on|off|3.5]' };
    }

    case 'label': {
      const [selRaw, modeRaw] = splitArgs(rest);
      if (!selRaw) {
        return { type: 'error', message: 'Usage: label <selection> [, resi|resn|atom|clear]' };
      }
      const modeLower = (modeRaw ?? 'resn').toLowerCase();
      if (modeLower === 'clear' || modeLower === 'off' || modeLower === 'none') {
        return { type: 'label', selection: selRaw, mode: 'clear' };
      }
      if (modeLower === 'resi' || modeLower === 'resn' || modeLower === 'atom') {
        return { type: 'label', selection: selRaw, mode: modeLower };
      }
      return { type: 'error', message: 'Label mode must be resi, resn, atom, or clear.' };
    }

    case 'bg_color':
    case 'bg': {
      if (!rest) {
        return { type: 'error', message: 'Usage: bg_color <black|white|#0b101b>' };
      }
      return { type: 'bg_color', color: rest.trim() };
    }

    case 'spin': {
      const arg = rest.trim().toLowerCase();
      if (!arg) return { type: 'spin' };
      if (arg === 'on' || arg === 'true' || arg === '1') return { type: 'spin', enabled: true };
      if (arg === 'off' || arg === 'false' || arg === '0') return { type: 'spin', enabled: false };
      return { type: 'error', message: 'Usage: spin [on|off]' };
    }

    case 'png':
    case 'snapshot':
      return { type: 'png' };

    case 'align':
    case 'super': {
      const parts = rest.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
      if (parts.length < 2) {
        return { type: 'error', message: 'Usage: align <mobile_model>, <target_model>' };
      }
      return { type: 'align', mobile: parts[0], target: parts[1] };
    }

    case 'delete':
    case 'remove': {
      if (!rest) {
        return { type: 'error', message: 'Usage: delete <model_name|all>' };
      }
      return { type: 'delete', target: rest.trim() };
    }

    case 'clear':
    case 'reinitialize':
      return { type: 'clear' };

    case 'help':
    case '?':
      return { type: 'help', topic: rest || undefined };

    default:
      return {
        type: 'error',
        message: `Unknown command "${cmd}". Type "help" for PyMOL commands (fetch, show, hide, color, select, hbonds, measure, align).`
      };
  }
}
