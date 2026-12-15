import { inferFetchSource } from '../core/pymolParser.ts';
import type { FetchSource, StructureFormat } from '../types/molecular.ts';

export interface FetchedStructure {
  id: string;
  name: string;
  sourceLabel: string;
  format: StructureFormat;
  data: string;
}

const memoryCache = new Map<string, FetchedStructure>();

async function fetchWithTimeout(url: string, timeoutMs = 12000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export function detectFormatFromFilename(filename: string): StructureFormat {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.cif') || lower.endsWith('.mmcif')) return 'cif';
  if (lower.endsWith('.sdf') || lower.endsWith('.mol')) return 'sdf';
  if (lower.endsWith('.mol2')) return 'mol2';
  if (lower.endsWith('.xyz')) return 'xyz';
  if (lower.endsWith('.pqr')) return 'pqr';
  return 'pdb';
}

export function detectFormatFromContent(content: string, fallback: StructureFormat = 'pdb'): StructureFormat {
  const head = content.slice(0, 600);
  if (/data_[A-Za-z0-9_]+/m.test(head) && /_atom_site\./m.test(content.slice(0, 8000))) {
    return 'cif';
  }
  if (/V2000|V3000/m.test(head)) return 'sdf';
  if (/@<TRIPOS>MOLECULE/m.test(head)) return 'mol2';
  if (/^\s*\d+\s*\r?\n[^\r\n]*\r?\n\s*[A-Za-z]{1,2}\s+[-+]?\d/m.test(head)) return 'xyz';
  if (/^(HEADER|ATOM|HETATM|MODEL|COMPND)/m.test(head)) return 'pdb';
  return fallback;
}

export async function fetchRemoteStructure(rawId: string, source: FetchSource = 'auto'): Promise<FetchedStructure> {
  const id = rawId.trim();
  if (!id) {
    throw new Error('Please enter a PDB ID, UniProt ID, or PubChem compound name.');
  }

  const resolvedSource = source === 'auto' ? inferFetchSource(id) : source;
  const cacheKey = `${resolvedSource}:${id.toUpperCase()}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  let fetched: FetchedStructure;

  if (resolvedSource === 'pdb') {
    const pdbId = id.toUpperCase();
    // Try mmCIF first (handles huge ribosomes/viruses cleanly), fall back to PDB
    const cifUrl = `https://files.rcsb.org/download/${encodeURIComponent(pdbId)}.cif`;
    const cifRes = await fetchWithTimeout(cifUrl);
    if (cifRes.ok) {
      const data = await cifRes.text();
      if (!data.includes('_atom_site')) {
        throw new Error(`RCSB returned unexpected CIF content for "${pdbId}".`);
      }
      fetched = { id: pdbId, name: pdbId, sourceLabel: 'RCSB PDB (mmCIF)', format: 'cif', data };
    } else {
      const pdbUrl = `https://files.rcsb.org/download/${encodeURIComponent(pdbId)}.pdb`;
      const pdbRes = await fetchWithTimeout(pdbUrl);
      if (!pdbRes.ok) {
        throw new Error(`PDB ID "${pdbId}" was not found on RCSB (HTTP ${pdbRes.status}).`);
      }
      const data = await pdbRes.text();
      fetched = { id: pdbId, name: pdbId, sourceLabel: 'RCSB PDB', format: 'pdb', data };
    }
  } else if (resolvedSource === 'alphafold') {
    const uniprot = id.replace(/^AF-/i, '').toUpperCase();
    const metaUrl = `https://alphafold.ebi.ac.uk/api/prediction/${encodeURIComponent(uniprot)}`;
    const metaRes = await fetchWithTimeout(metaUrl);
    if (!metaRes.ok) {
      throw new Error(`AlphaFold prediction not found for UniProt "${uniprot}" (HTTP ${metaRes.status}).`);
    }
    const entries = (await metaRes.json()) as Array<{ pdbUrl?: string; cifUrl?: string; gene?: string; organismScientificName?: string }>;
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new Error(`No AlphaFold models returned for "${uniprot}".`);
    }
    const entry = entries[0];
    const targetUrl = entry.pdbUrl ?? entry.cifUrl;
    if (!targetUrl) {
      throw new Error(`AlphaFold metadata for "${uniprot}" did not include a structure URL.`);
    }
    const structRes = await fetchWithTimeout(targetUrl);
    if (!structRes.ok) {
      throw new Error(`Failed to download AlphaFold coordinates for "${uniprot}".`);
    }
    const data = await structRes.text();
    const format: StructureFormat = targetUrl.endsWith('.cif') ? 'cif' : 'pdb';
    fetched = {
      id: `AF-${uniprot}`,
      name: entry.gene ? `${entry.gene} (${uniprot})` : `AF-${uniprot}`,
      sourceLabel: 'AlphaFold DB',
      format,
      data
    };
  } else {
    const isNumericCid = /^\d+$/.test(id);
    const endpoint = isNumericCid
      ? `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${encodeURIComponent(id)}`
      : `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(id)}`;

    let sdfRes = await fetchWithTimeout(`${endpoint}/SDF?record_type=3d`);
    if (!sdfRes.ok) {
      // Fall back to 2D conformer if 3D conformer is unavailable for salts/polymers
      sdfRes = await fetchWithTimeout(`${endpoint}/SDF`);
    }
    if (!sdfRes.ok) {
      throw new Error(`PubChem compound "${id}" not found (HTTP ${sdfRes.status}).`);
    }
    const data = await sdfRes.text();
    if (!data.includes('V2000') && !data.includes('V3000')) {
      throw new Error(`PubChem returned non-SDF response for "${id}".`);
    }
    fetched = {
      id: id.toLowerCase(),
      name: id,
      sourceLabel: 'PubChem',
      format: 'sdf',
      data
    };
  }

  memoryCache.set(cacheKey, fetched);
  return fetched;
}
