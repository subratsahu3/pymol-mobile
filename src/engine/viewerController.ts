import * as $3Dmol from '3dmol';
import {
  angle3D,
  centroid3D,
  computeKabschAlignment,
  computeStructureStats,
  detectHydrogenBonds,
  distance3D,
  extractSequence,
  hydrophobicityColor
} from '../core/analysis.ts';
import { compileSelectionPredicate, filterAtoms } from '../core/selection.ts';
import type {
  AlignmentResult,
  AtomLike,
  ColorScheme,
  HBondResult,
  LoadedModelInfo,
  MeasurementResult,
  RepresentationType,
  SequenceResidue,
  StructureFormat,
  StructureStats
} from '../types/molecular.ts';

interface ModelRecord {
  info: LoadedModelInfo;
  glModel: $3Dmol.GLModel;
  atoms: AtomLike[];
  rawData: string;
  activeReps: Set<RepresentationType>;
  lastColor: ColorScheme;
}

export class ViewerController {
  private viewer: $3Dmol.GLViewer | null = null;
  private container: HTMLElement;
  private models: ModelRecord[] = [];
  private activeModelIndex = -1;
  private namedSelections = new Map<string, string>();
  private hbonds: HBondResult[] = [];
  private hbondsVisible = false;
  private hbondShapes: unknown[] = [];
  private measurements: MeasurementResult[] = [];
  private measureShapes: unknown[] = [];
  private pickedAtoms: AtomLike[] = [];
  private spinning = false;
  private surfaceGeneration = 0;
  private pickMode: 'inspect' | 'distance' | 'angle' = 'inspect';
  private onPickCallback?: (atom: AtomLike, note?: string) => void;
  private onStateChange?: () => void;
  private onErrorCallback?: (message: string) => void;

  constructor(
    container: HTMLElement,
    callbacks?: {
      onPick?: (atom: AtomLike, note?: string) => void;
      onStateChange?: () => void;
      onError?: (message: string) => void;
    }
  ) {
    this.container = container;
    this.onPickCallback = callbacks?.onPick;
    this.onStateChange = callbacks?.onStateChange;
    this.onErrorCallback = callbacks?.onError;

    this.initViewer();
  }

  private initViewer(): void {
    const created = $3Dmol.createViewer(this.container, {
      backgroundColor: '#0b101b',
      antialias: true,
      disableFog: false
    });
    if (!created) {
      this.viewer = null;
      throw new Error('WebGL context could not be initialized on this device.');
    }
    this.viewer = created;

    const canvas = this.container.querySelector('canvas');
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (ev) => {
        ev.preventDefault();
        this.onErrorCallback?.('WebGL graphics context lost — waiting for GPU restore…');
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.viewer?.resize();
        this.viewer?.render();
        this.onErrorCallback?.('Graphics context restored.');
      });
    }
  }

  private requireViewer(): $3Dmol.GLViewer {
    if (!this.viewer) {
      this.initViewer();
    }
    if (!this.viewer) {
      throw new Error('WebGL renderer is unavailable.');
    }
    return this.viewer;
  }

  public isReady(): boolean {
    return this.viewer !== null;
  }

  public resize(): void {
    if (!this.viewer) return;
    try {
      this.viewer.resize();
      this.viewer.render();
    } catch {
      // Ignore transient resize during teardown/context loss
    }
  }

  public setPickMode(mode: 'inspect' | 'distance' | 'angle'): void {
    this.pickMode = mode;
    this.pickedAtoms = [];
  }

  public getPickMode(): 'inspect' | 'distance' | 'angle' {
    return this.pickMode;
  }

  public getModels(): LoadedModelInfo[] {
    return this.models.map((m) => m.info);
  }

  public getActiveModel(): LoadedModelInfo | null {
    return this.models[this.activeModelIndex]?.info ?? null;
  }

  public setActiveModel(index: number): void {
    if (index >= 0 && index < this.models.length) {
      this.activeModelIndex = index;
      this.onStateChange?.();
    }
  }

  public getNamedSelections(): Map<string, string> {
    return new Map(this.namedSelections);
  }

  public getMeasurements(): MeasurementResult[] {
    return [...this.measurements];
  }

  public getHBonds(): HBondResult[] {
    return [...this.hbonds];
  }

  public isSpinning(): boolean {
    return this.spinning;
  }

  public getActiveAtoms(): AtomLike[] {
    return this.models[this.activeModelIndex]?.atoms ?? [];
  }

  public getActiveSequence(): SequenceResidue[] {
    return extractSequence(this.getActiveAtoms());
  }

  public getActiveStats(): StructureStats | null {
    const atoms = this.getActiveAtoms();
    if (atoms.length === 0) return null;
    return computeStructureStats(atoms);
  }

  public loadStructure(params: {
    id: string;
    name: string;
    source: string;
    format: StructureFormat;
    data: string;
    replace?: boolean;
  }): LoadedModelInfo {
    const { id, name, source, format, data, replace = true } = params;

    const viewer = this.requireViewer();

    if (replace) {
      this.clearAll(false);
    }

    const glModel = viewer.addModel(data, format, { keepH: true });
    const atoms = (glModel.selectedAtoms({}) ?? []) as AtomLike[];
    if (atoms.length === 0) {
      viewer.removeModel(glModel);
      throw new Error(`No atoms could be parsed from "${name}" (${format.toUpperCase()}).`);
    }

    // Sanitize duplicate or self-referential bonds so 3Dmol double-bond renderer never hits null getGoodCross()
    for (const rawAtom of atoms as Array<{ index?: number; bonds?: number[]; bondOrder?: number[] }>) {
      if (!Array.isArray(rawAtom.bonds)) continue;
      const seen = new Map<number, number>();
      const orders = Array.isArray(rawAtom.bondOrder) ? rawAtom.bondOrder : [];
      for (let i = 0; i < rawAtom.bonds.length; i++) {
        const targetIdx = rawAtom.bonds[i];
        if (targetIdx === rawAtom.index || targetIdx === undefined || targetIdx < 0) continue;
        const order = orders[i] ?? 1;
        const prev = seen.get(targetIdx) ?? 0;
        if (order > prev) seen.set(targetIdx, order);
      }
      rawAtom.bonds = Array.from(seen.keys());
      rawAtom.bondOrder = Array.from(seen.values());
    }

    const stats = computeStructureStats(atoms);
    const hasProtein = stats.proteinAtoms > 0;

    const info: LoadedModelInfo = {
      id,
      name,
      source,
      format,
      atomCount: stats.atomCount,
      chains: stats.chains,
      residueCount: stats.residueCount,
      ligands: stats.ligands,
      hasProtein,
      visible: true
    };

    const defaultRep: RepresentationType = hasProtein ? 'cartoon' : 'ballstick';
    const defaultColor: ColorScheme = hasProtein ? 'spectrum' : 'element';

    const record: ModelRecord = {
      info,
      glModel,
      atoms,
      rawData: data,
      activeReps: new Set([defaultRep]),
      lastColor: defaultColor
    };

    this.models.push(record);
    this.activeModelIndex = this.models.length - 1;

    this.applyDefaultView(record);
    this.bindAtomClicks();
    viewer.zoomTo({}, 400);
    viewer.render();
    this.onStateChange?.();
    return info;
  }

  private applyDefaultView(record: ModelRecord): void {
    const { glModel, info } = record;
    glModel.setStyle({}, {});
    if (info.hasProtein) {
      glModel.setStyle({ hetflag: false }, { cartoon: { color: 'spectrum', arrows: true, thickness: 0.4 } });
      glModel.setStyle({ hetflag: true }, { stick: { radius: 0.18, colorscheme: 'Jmol' }, sphere: { scale: 0.25, colorscheme: 'Jmol' } });
      // Hide isolated water dots by default for cleaner mobile look
      glModel.setStyle({ predicate: (a) => ['HOH', 'WAT', 'DOD'].includes((a.resn ?? '').toUpperCase()) }, {});
    } else {
      glModel.setStyle({}, { stick: { radius: 0.16, colorscheme: 'Jmol' }, sphere: { scale: 0.28, colorscheme: 'Jmol' } });
    }
  }

  private bindAtomClicks(): void {
    this.viewer?.setClickable({}, true, (atom: unknown) => {
      const a = atom as AtomLike;
      if (!a) return;
      this.handleAtomPick(a);
    });
  }

  private handleAtomPick(atom: AtomLike): void {
    if (this.pickMode === 'inspect') {
      const msg = `${atom.chain || 'A'}:${atom.resn || ''}${atom.resi ?? ''} • ${atom.atom || atom.elem || ''}`;
      this.onPickCallback?.(atom, msg);
      return;
    }

    this.pickedAtoms.push(atom);
    if (this.pickMode === 'distance' && this.pickedAtoms.length >= 2) {
      const a = this.pickedAtoms[this.pickedAtoms.length - 2];
      const b = this.pickedAtoms[this.pickedAtoms.length - 1];
      const dist = Number(distance3D(a, b).toFixed(2));
      const p1 = { x: a.x ?? 0, y: a.y ?? 0, z: a.z ?? 0 };
      const p2 = { x: b.x ?? 0, y: b.y ?? 0, z: b.z ?? 0 };
      const label = `${a.resn ?? ''}${a.resi ?? ''}.${a.atom ?? ''} ↔ ${b.resn ?? ''}${b.resi ?? ''}.${b.atom ?? ''}`;
      this.addMeasurementShape(p1, p2, `${dist} Å`, label, dist, 'distance');
      this.pickedAtoms = [];
      this.onPickCallback?.(atom, `Distance: ${dist} Å`);
      return;
    }

    if (this.pickMode === 'angle' && this.pickedAtoms.length >= 3) {
      const a = this.pickedAtoms[this.pickedAtoms.length - 3];
      const b = this.pickedAtoms[this.pickedAtoms.length - 2];
      const c = this.pickedAtoms[this.pickedAtoms.length - 1];
      const ang = Number(angle3D(a, b, c).toFixed(1));
      const p1 = { x: a.x ?? 0, y: a.y ?? 0, z: a.z ?? 0 };
      const p2 = { x: b.x ?? 0, y: b.y ?? 0, z: b.z ?? 0 };
      const p3 = { x: c.x ?? 0, y: c.y ?? 0, z: c.z ?? 0 };
      const label = `${a.atom ?? ''}-${b.atom ?? ''}-${c.atom ?? ''}`;
      this.addAngleMeasurement(p1, p2, p3, `${ang}°`, label, ang);
      this.pickedAtoms = [];
      this.onPickCallback?.(atom, `Angle: ${ang}°`);
      return;
    }

    const needed = this.pickMode === 'distance' ? 2 : 3;
    this.onPickCallback?.(atom, `Picked ${this.pickedAtoms.length}/${needed}: ${atom.resn ?? ''}${atom.resi ?? ''}.${atom.atom ?? ''}`);
  }

  private addMeasurementShape(
    p1: { x: number; y: number; z: number },
    p2: { x: number; y: number; z: number },
    badge: string,
    label: string,
    value: number,
    kind: 'distance' | 'angle'
  ): void {
    const viewer = this.requireViewer();
    const line = viewer.addCylinder({
      start: p1,
      end: p2,
      radius: 0.06,
      dashed: true,
      color: '#fbbf24',
      fromCap: 1,
      toCap: 1
    });
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2, z: (p1.z + p2.z) / 2 };
    const lbl = viewer.addLabel(badge, {
      position: mid,
      backgroundColor: '#0f172a',
      backgroundOpacity: 0.85,
      fontColor: '#fbbf24',
      fontSize: 12
    });
    this.measureShapes.push(line, lbl);
    this.measurements.push({
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      label,
      value,
      unit: 'Å',
      points: [p1, p2]
    });
    viewer.render();
    this.onStateChange?.();
  }

  private addAngleMeasurement(
    p1: { x: number; y: number; z: number },
    p2: { x: number; y: number; z: number },
    p3: { x: number; y: number; z: number },
    badge: string,
    label: string,
    value: number
  ): void {
    const viewer = this.requireViewer();
    const l1 = viewer.addCylinder({ start: p1, end: p2, radius: 0.05, dashed: true, color: '#34d399' });
    const l2 = viewer.addCylinder({ start: p2, end: p3, radius: 0.05, dashed: true, color: '#34d399' });
    const lbl = viewer.addLabel(badge, {
      position: p2,
      backgroundColor: '#0f172a',
      backgroundOpacity: 0.85,
      fontColor: '#34d399',
      fontSize: 12
    });
    this.measureShapes.push(l1, l2, lbl);
    this.measurements.push({
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'angle',
      label,
      value,
      unit: '°',
      points: [p1, p2, p3]
    });
    viewer.render();
    this.onStateChange?.();
  }

  public clearMeasurements(): void {
    const viewer = this.viewer;
    if (!viewer) return;
    for (const shape of this.measureShapes) {
      try {
        viewer.removeShape(shape as $3Dmol.GLShape);
      } catch {
        // ignore
      }
      try {
        viewer.removeLabel(shape as $3Dmol.Label);
      } catch {
        // ignore
      }
    }
    this.measureShapes = [];
    this.measurements = [];
    this.pickedAtoms = [];
    viewer.render();
    this.onStateChange?.();
  }

  private selectionSpecForModel(record: ModelRecord, expr: string): $3Dmol.AtomSelectionSpec {
    const pred = compileSelectionPredicate(expr, this.namedSelections, record.atoms);
    return { predicate: pred as (atom: $3Dmol.AtomSpec) => boolean };
  }

  private buildStyleObject(rep: RepresentationType, color: ColorScheme): $3Dmol.AtomStyleSpec {
    const colorSpec = this.resolveColorSpec(color);
    switch (rep) {
      case 'cartoon':
        return { cartoon: { ...colorSpec, arrows: true, thickness: 0.42 } };
      case 'stick':
        return { stick: { radius: 0.18, ...colorSpec } };
      case 'sphere':
        return { sphere: { scale: 0.85, ...colorSpec } };
      case 'line':
        return { line: { linewidth: 2, ...colorSpec } };
      case 'cross':
        return { cross: { linewidth: 2, radius: 0.4, ...colorSpec } };
      case 'ballstick':
        return {
          stick: { radius: 0.14, ...colorSpec },
          sphere: { scale: 0.27, ...colorSpec }
        };
      case 'surface':
        return {};
    }
  }

  private resolveColorSpec(color: ColorScheme): Record<string, unknown> {
    const lower = color.toLowerCase();
    switch (lower) {
      case 'spectrum':
        return { color: 'spectrum' };
      case 'chain':
        return { colorscheme: 'chain' };
      case 'ss':
        return { colorscheme: 'ssPyMOL' };
      case 'element':
        return { colorscheme: 'Jmol' };
      case 'amber':
        return { color: '#f59e0b' };
      case 'hydrophobic':
        return { colorfunc: (atom: AtomLike) => hydrophobicityColor(atom.resn) };
      case 'bfactor':
        return {
          colorfunc: (atom: AtomLike) => {
            const b = atom.b ?? 50;
            if (b >= 90) return '#2563eb';
            if (b >= 70) return '#38bdf8';
            if (b >= 50) return '#facc15';
            return '#f97316';
          }
        };
      default:
        return { color };
    }
  }

  public showRepresentation(rep: RepresentationType | 'all', selection = 'all', replaceExisting = false): void {
    const viewer = this.requireViewer();
    const record = this.models[this.activeModelIndex];
    if (!record) throw new Error('No molecule loaded.');

    const sel = this.selectionSpecForModel(record, selection);

    if (rep === 'surface') {
      const gen = ++this.surfaceGeneration;
      const surfResult = viewer.addSurface(
        $3Dmol.SurfaceType.VDW,
        { opacity: 0.78, ...this.resolveColorSpec(record.lastColor) },
        sel
      ) as Promise<unknown> | undefined;
      if (surfResult && typeof (surfResult as Promise<unknown>).then === 'function') {
        void (surfResult as Promise<unknown>)
          .then(() => {
            if (gen !== this.surfaceGeneration) {
              viewer.removeAllSurfaces();
            }
            viewer.render();
          })
          .catch(() => {
            this.onErrorCallback?.('Surface generation skipped for this structure.');
          });
      }
      record.activeReps.add('surface');
      viewer.render();
      this.onStateChange?.();
      return;
    }

    if (rep === 'all') {
      const style = {
        cartoon: { ...this.resolveColorSpec(record.lastColor), arrows: true },
        stick: { radius: 0.14, ...this.resolveColorSpec(record.lastColor) }
      };
      if (replaceExisting) {
        record.glModel.setStyle(sel, style);
        record.activeReps = new Set(['cartoon', 'stick']);
      } else {
        record.glModel.setStyle(sel, style, true);
        record.activeReps.add('cartoon');
        record.activeReps.add('stick');
      }
    } else {
      const style = this.buildStyleObject(rep, record.lastColor);
      if (replaceExisting) {
        this.surfaceGeneration++;
        viewer.removeAllSurfaces();
        record.glModel.setStyle(sel, style);
        if (selection.trim().toLowerCase() === 'all') {
          record.activeReps = new Set([rep]);
        }
      } else {
        record.glModel.setStyle(sel, style, true);
        record.activeReps.add(rep);
      }
    }

    viewer.render();
    this.onStateChange?.();
  }

  public hideRepresentation(
    target: RepresentationType | 'everything' | 'labels' | 'waters' | 'hetatm',
    selection = 'all'
  ): void {
    const viewer = this.requireViewer();
    const record = this.models[this.activeModelIndex];
    if (!record) throw new Error('No molecule loaded.');

    if (target === 'labels') {
      viewer.removeAllLabels();
      viewer.render();
      return;
    }

    if (target === 'surface') {
      this.surfaceGeneration++;
      viewer.removeAllSurfaces();
      record.activeReps.delete('surface');
      viewer.render();
      this.onStateChange?.();
      return;
    }

    if (target === 'everything') {
      const sel = this.selectionSpecForModel(record, selection);
      this.surfaceGeneration++;
      viewer.removeAllSurfaces();
      record.glModel.setStyle(sel, {});
      if (selection.trim().toLowerCase() === 'all') {
        record.activeReps.clear();
      }
      viewer.render();
      this.onStateChange?.();
      return;
    }

    if (target === 'waters') {
      const sel = this.selectionSpecForModel(record, 'water');
      record.glModel.setStyle(sel, {});
      viewer.render();
      return;
    }

    if (target === 'hetatm') {
      const sel = this.selectionSpecForModel(record, 'hetatm');
      record.glModel.setStyle(sel, {});
      viewer.render();
      return;
    }

    // Re-render remaining representations cleanly when hiding one specific rep
    record.activeReps.delete(target);
    const sel = this.selectionSpecForModel(record, selection);
    record.glModel.setStyle(sel, {});
    for (const remaining of record.activeReps) {
      if (remaining !== 'surface') {
        record.glModel.setStyle(sel, this.buildStyleObject(remaining, record.lastColor), true);
      }
    }
    viewer.render();
    this.onStateChange?.();
  }

  public colorSelection(color: ColorScheme, selection = 'all'): void {
    const viewer = this.requireViewer();
    const record = this.models[this.activeModelIndex];
    if (!record) throw new Error('No molecule loaded.');

    record.lastColor = color;
    const sel = this.selectionSpecForModel(record, selection);
    const nonSurfaceReps = Array.from(record.activeReps).filter((r) => r !== 'surface');
    const repsToApply: RepresentationType[] = nonSurfaceReps.length > 0 ? nonSurfaceReps : [record.info.hasProtein ? 'cartoon' : 'ballstick'];

    const combinedStyle: Record<string, unknown> = {};
    for (const r of repsToApply) {
      Object.assign(combinedStyle, this.buildStyleObject(r, color));
    }

    record.glModel.setStyle(sel, combinedStyle as $3Dmol.AtomStyleSpec);
    viewer.render();
    this.onStateChange?.();
  }

  public defineSelection(name: string, expr: string): number {
    const record = this.models[this.activeModelIndex];
    if (!record) throw new Error('No molecule loaded.');
    const matched = filterAtoms(record.atoms, expr, this.namedSelections);
    this.namedSelections.set(name.toLowerCase(), expr);
    this.onStateChange?.();
    return matched.length;
  }

  public zoomTo(selection = 'all'): void {
    const viewer = this.viewer;
    const record = this.models[this.activeModelIndex];
    if (!viewer || !record) return;
    const sel = this.selectionSpecForModel(record, selection);
    viewer.zoomTo(sel, 400);
    viewer.render();
  }

  public centerOn(selection = 'all'): void {
    const viewer = this.viewer;
    const record = this.models[this.activeModelIndex];
    if (!viewer || !record) return;
    const sel = this.selectionSpecForModel(record, selection);
    viewer.center(sel, 350);
    viewer.render();
  }

  public measureBetweenSelections(sel1: string, sel2: string): MeasurementResult {
    const record = this.models[this.activeModelIndex];
    if (!record) throw new Error('No molecule loaded.');
    const a1 = filterAtoms(record.atoms, sel1, this.namedSelections);
    const a2 = filterAtoms(record.atoms, sel2, this.namedSelections);
    const c1 = centroid3D(a1);
    const c2 = centroid3D(a2);
    if (!c1 || !c2) {
      throw new Error('One or both selections matched 0 atoms.');
    }
    const dist = Number(distance3D(c1, c2).toFixed(2));
    this.addMeasurementShape(c1, c2, `${dist} Å`, `${sel1} ↔ ${sel2}`, dist, 'distance');
    return this.measurements[this.measurements.length - 1];
  }

  public toggleHBonds(enabled?: boolean, cutoff = 3.5): HBondResult[] {
    const viewer = this.requireViewer();
    const record = this.models[this.activeModelIndex];
    if (!record) throw new Error('No molecule loaded.');

    const next = enabled ?? !this.hbondsVisible;
    for (const shape of this.hbondShapes) {
      try {
        viewer.removeShape(shape as $3Dmol.GLShape);
      } catch {
        // ignore
      }
    }
    this.hbondShapes = [];
    this.hbondsVisible = next;

    if (!next) {
      this.hbonds = [];
      viewer.render();
      this.onStateChange?.();
      return [];
    }

    this.hbonds = detectHydrogenBonds(record.atoms, cutoff);
    for (const hb of this.hbonds) {
      const cyl = viewer.addCylinder({
        start: hb.from,
        end: hb.to,
        radius: 0.05,
        dashed: true,
        color: '#38bdf8'
      });
      this.hbondShapes.push(cyl);
    }
    viewer.render();
    this.onStateChange?.();
    return this.hbonds;
  }

  public areHBondsVisible(): boolean {
    return this.hbondsVisible;
  }

  public labelSelection(selection: string, mode: 'resi' | 'resn' | 'atom' | 'clear'): number {
    const viewer = this.requireViewer();
    const record = this.models[this.activeModelIndex];
    if (!record) throw new Error('No molecule loaded.');

    if (mode === 'clear') {
      viewer.removeAllLabels();
      viewer.render();
      return 0;
    }

    const matched = filterAtoms(record.atoms, selection, this.namedSelections);
    const seenRes = new Set<string>();
    let count = 0;

    for (const atom of matched) {
      if (mode !== 'atom') {
        const key = `${atom.chain ?? ''}:${atom.resi ?? ''}`;
        if (seenRes.has(key)) continue;
        seenRes.add(key);
      }
      const text =
        mode === 'resi'
          ? `${atom.resi ?? ''}`
          : mode === 'resn'
          ? `${atom.resn ?? ''}${atom.resi ?? ''}`
          : `${atom.atom ?? ''}`;
      viewer.addLabel(text, {
        position: { x: atom.x ?? 0, y: atom.y ?? 0, z: atom.z ?? 0 },
        backgroundColor: '#0f172a',
        backgroundOpacity: 0.78,
        fontColor: '#f8fafc',
        fontSize: 11
      });
      count++;
      if (count >= 45) break;
    }

    viewer.render();
    return count;
  }

  public alignModels(mobileName: string, targetName: string): AlignmentResult {
    const viewer = this.requireViewer();
    const findIdx = (q: string) =>
      this.models.findIndex(
        (m) => m.info.id.toLowerCase() === q.toLowerCase() || m.info.name.toLowerCase() === q.toLowerCase()
      );
    const mIdx = findIdx(mobileName);
    const tIdx = findIdx(targetName);
    if (mIdx === -1 || tIdx === -1) {
      throw new Error(`Could not find both models "${mobileName}" and "${targetName}".`);
    }

    const mobile = this.models[mIdx];
    const target = this.models[tIdx];
    const { result, transformPoint } = computeKabschAlignment(mobile.atoms, target.atoms);

    // Apply rigid-body transform directly to mobile model atoms and re-render
    for (const a of mobile.atoms) {
      const p = transformPoint({ x: a.x ?? 0, y: a.y ?? 0, z: a.z ?? 0 });
      a.x = p.x;
      a.y = p.y;
      a.z = p.z;
    }

    viewer.zoomTo({}, 400);
    viewer.render();
    return {
      mobileName: mobile.info.name,
      targetName: target.info.name,
      matchedPairs: result.matchedPairs,
      rmsd: result.rmsd
    };
  }

  public setBackgroundColor(color: string): void {
    const viewer = this.requireViewer();
    viewer.setBackgroundColor(color, 1);
    viewer.render();
  }

  public toggleSpin(force?: boolean): boolean {
    const viewer = this.requireViewer();
    this.spinning = force ?? !this.spinning;
    if (this.spinning) {
      viewer.spin('y', 0.65);
    } else {
      viewer.spin(false);
    }
    this.onStateChange?.();
    return this.spinning;
  }

  public exportPngDataUri(): string {
    const viewer = this.requireViewer();
    viewer.render();
    return viewer.pngURI();
  }

  public deleteModel(target: string): void {
    const viewer = this.requireViewer();
    if (target.toLowerCase() === 'all') {
      this.clearAll(true);
      return;
    }
    const idx = this.models.findIndex(
      (m) => m.info.id.toLowerCase() === target.toLowerCase() || m.info.name.toLowerCase() === target.toLowerCase()
    );
    if (idx === -1) {
      throw new Error(`Model "${target}" not found.`);
    }
    const [removed] = this.models.splice(idx, 1);
    viewer.removeModel(removed.glModel);
    this.activeModelIndex = this.models.length - 1;
    viewer.render();
    this.onStateChange?.();
  }

  public clearAll(notify = true): void {
    this.surfaceGeneration++;
    const viewer = this.viewer;
    if (viewer) {
      viewer.removeAllModels();
      viewer.removeAllSurfaces();
      viewer.removeAllLabels();
      viewer.removeAllShapes();
    }
    this.models = [];
    this.activeModelIndex = -1;
    this.namedSelections.clear();
    this.hbonds = [];
    this.hbondsVisible = false;
    this.hbondShapes = [];
    this.measurements = [];
    this.measureShapes = [];
    this.pickedAtoms = [];
    if (notify) {
      viewer?.render();
      this.onStateChange?.();
    }
  }
}
