import { parsePyMOLCommand, PYMOL_COMMANDS_HELP } from '../core/pymolParser.ts';
import { BUNDLED_SAMPLES, resolveBundledSample } from '../data/samples.ts';
import { ViewerController } from '../engine/viewerController.ts';
import { detectFormatFromContent, detectFormatFromFilename, fetchRemoteStructure } from '../services/fetcher.ts';
import type { ColorScheme, FetchSource, RepresentationType } from '../types/molecular.ts';

type DockTab = 'view' | 'cli' | 'fetch' | 'analyze' | 'seq';

export function mountApp(root: HTMLElement): void {
  root.innerHTML = `
    <div class="app-shell">
      <div class="viewport-wrap">
        <div id="mol-viewport"></div>

        <div class="top-hud">
          <div class="hud-pill" id="hud-model-pill">
            <span class="brand-dot"></span>
            <span class="model-title" id="hud-title">MolPocket</span>
            <span class="model-meta" id="hud-meta">Loading…</span>
          </div>
          <div class="hud-actions">
            <button class="icon-btn" id="btn-app-modal" title="Download Android / iOS / Install Web App">⬇ App</button>
            <button class="icon-btn" id="btn-spin" title="Toggle Spin">⟳</button>
            <button class="icon-btn" id="btn-zoom" title="Reset Zoom">⌖</button>
            <button class="icon-btn" id="btn-png" title="Save PNG">📷</button>
            <button class="icon-btn" id="btn-dock-toggle" title="Collapse Panel">▾</button>
          </div>
        </div>

        <div class="pick-badge" id="pick-badge"></div>
        <div class="toast" id="toast"></div>
      </div>

      <div class="modal-backdrop" id="app-modal" role="dialog" aria-modal="true" aria-labelledby="app-modal-title">
        <div class="modal-card">
          <div class="modal-head">
            <div>
              <h2 class="modal-title" id="app-modal-title">MolPocket — Mobile PyMOL</h2>
              <p class="modal-sub">Lightweight 3D molecular viewer, PyMOL CLI, and analyzer for Android, iOS &amp; Web.</p>
            </div>
            <button class="icon-btn" id="btn-modal-close" aria-label="Close">✕</button>
          </div>

          <div class="dl-grid">
            <button class="dl-card" id="btn-pwa-install" style="cursor:pointer;text-align:left;">
              <div>
                <strong>Install Web App (PWA)</strong>
                <span id="pwa-install-hint">Android Chrome: Install • iOS Safari: Share → Add to Home Screen</span>
              </div>
              <span class="dl-tag">WEB / PWA</span>
            </button>
            <a class="dl-card" href="https://github.com/subratsahu3/pymol-mobile/releases/latest/download/MolPocket-Android-debug.apk" target="_blank" rel="noopener">
              <div>
                <strong>Android APK (~3.8 MB)</strong>
                <span>Direct APK download from GitHub Releases</span>
              </div>
              <span class="dl-tag">ANDROID</span>
            </a>
            <a class="dl-card" href="https://github.com/subratsahu3/pymol-mobile/releases/latest/download/MolPocket-iOS-unsigned.ipa" target="_blank" rel="noopener">
              <div>
                <strong>iOS IPA (~0.9 MB)</strong>
                <span>Unsigned IPA for AltStore / Sideloadly / Xcode</span>
              </div>
              <span class="dl-tag">iOS</span>
            </a>
            <a class="dl-card" href="https://github.com/subratsahu3/pymol-mobile" target="_blank" rel="noopener">
              <div>
                <strong>Source Code &amp; Releases</strong>
                <span>github.com/subratsahu3/pymol-mobile</span>
              </div>
              <span class="dl-tag">GITHUB</span>
            </a>
          </div>

          <div>
            <div class="section-label">Touch &amp; CLI Quick Guide</div>
            <p class="modal-sub">
              1-finger drag rotates • Pinch zooms • 2-finger drag pans • Tap any atom to inspect or measure.
              CLI examples: <code>fetch 4HHB</code>, <code>show sticks, hetatm</code>, <code>color hydrophobic, protein</code>, <code>hbonds on</code>.
            </p>
          </div>
        </div>
      </div>

      <aside class="bottom-dock" id="bottom-dock">
        <nav class="dock-tabs">
          <button class="dock-tab active" data-tab="view">View</button>
          <button class="dock-tab" data-tab="cli">PyMOL CLI</button>
          <button class="dock-tab" data-tab="fetch">Fetch/File</button>
          <button class="dock-tab" data-tab="analyze">Analyze</button>
          <button class="dock-tab" data-tab="seq">Sequence</button>
        </nav>

        <!-- VIEW TAB -->
        <section class="dock-panel active" data-panel="view">
          <div>
            <div class="section-label">Representation</div>
            <div class="chip-row" id="rep-chips">
              <button class="chip active" data-rep="cartoon">Cartoon</button>
              <button class="chip" data-rep="ballstick">Ball+Stick</button>
              <button class="chip" data-rep="stick">Sticks</button>
              <button class="chip" data-rep="sphere">Spheres</button>
              <button class="chip" data-rep="line">Lines</button>
              <button class="chip" data-rep="surface">Surface</button>
            </div>
          </div>

          <div>
            <div class="section-label">Color Scheme</div>
            <div class="chip-row" id="color-chips">
              <button class="chip active" data-color="spectrum">Spectrum</button>
              <button class="chip" data-color="chain">By Chain</button>
              <button class="chip" data-color="ss">2° Struct</button>
              <button class="chip" data-color="element">Element (CPK)</button>
              <button class="chip" data-color="hydrophobic">Hydrophobic</button>
              <button class="chip" data-color="bfactor">B-Factor / pLDDT</button>
            </div>
          </div>

          <div>
            <div class="section-label">Quick Actions</div>
            <div class="chip-row">
              <button class="chip" id="qa-hbonds">H-Bonds</button>
              <button class="chip" id="qa-waters">Hide Waters</button>
              <button class="chip" id="qa-ligands">Focus Ligand</button>
              <button class="chip" id="qa-bg">Light/Dark BG</button>
            </div>
          </div>
        </section>

        <!-- CLI TAB -->
        <section class="dock-panel" data-panel="cli">
          <div class="cli-log" id="cli-log">
            <div class="cli-entry info">MolPocket PyMOL Console ready. Try: <code>show sticks, ligand</code> or <code>fetch 1CRN</code></div>
          </div>
          <form class="input-row" id="cli-form">
            <input
              type="text"
              class="text-input mono"
              id="cli-input"
              placeholder="e.g. color hydrophobic, protein"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
            />
            <button type="submit" class="primary-btn">Run</button>
          </form>
          <div class="chip-row">
            <button class="chip" data-cmd="show cartoon, protein">cartoon</button>
            <button class="chip" data-cmd="show sticks, hetatm">sticks het</button>
            <button class="chip" data-cmd="hbonds on">hbonds</button>
            <button class="chip" data-cmd="color ss, protein">color ss</button>
            <button class="chip" data-cmd="help">help</button>
          </div>
        </section>

        <!-- FETCH / FILE TAB -->
        <section class="dock-panel" data-panel="fetch">
          <form class="input-row" id="fetch-form">
            <select class="select-input" id="fetch-source" style="max-width: 112px;">
              <option value="auto">Auto</option>
              <option value="pdb">RCSB PDB</option>
              <option value="alphafold">AlphaFold</option>
              <option value="pubchem">PubChem</option>
            </select>
            <input
              type="text"
              class="text-input"
              id="fetch-id"
              placeholder="1CRN, P04637, aspirin…"
              autocomplete="off"
              autocapitalize="off"
            />
            <button type="submit" class="primary-btn" id="fetch-btn">Fetch</button>
          </form>

          <div>
            <div class="section-label">Offline Samples (Zero Network)</div>
            <div class="chip-row" id="sample-chips">
              <button class="chip" data-sample="peptide">Trp-Cage (1L2Y)</button>
              <button class="chip" data-sample="aspirin">Aspirin (SDF)</button>
              <button class="chip" data-sample="caffeine">Caffeine (SDF)</button>
              <button class="chip" data-sample="heme">Heme-B</button>
            </div>
          </div>

          <div>
            <div class="section-label">Online Quick Presets & Local File</div>
            <div class="chip-row">
              <button class="chip" data-preset="1CRN">1CRN (Crambin)</button>
              <button class="chip" data-preset="4HHB">4HHB (Hemoglobin)</button>
              <button class="chip" data-preset="6LU7">6LU7 (Mpro)</button>
              <button class="chip" data-preset="P04637">TP53 (AlphaFold)</button>
              <label class="chip accent" style="display:inline-flex;align-items:center;">
                Open File
                <input type="file" id="file-input" accept=".pdb,.ent,.cif,.mmcif,.sdf,.mol,.mol2,.xyz,.pqr" hidden />
              </label>
            </div>
          </div>
        </section>

        <!-- ANALYZE TAB -->
        <section class="dock-panel" data-panel="analyze">
          <div class="stats-grid" id="stats-grid">
            <div class="stat-card"><div class="stat-val" id="st-atoms">0</div><div class="stat-key">Atoms</div></div>
            <div class="stat-card"><div class="stat-val" id="st-res">0</div><div class="stat-key">Residues</div></div>
            <div class="stat-card"><div class="stat-val" id="st-hydro">0</div><div class="stat-key">Mean KD</div></div>
          </div>

          <div>
            <div class="section-label">Touch Picking & Measurements</div>
            <div class="chip-row" id="pick-mode-chips">
              <button class="chip active" data-pick="inspect">Inspect Atom</button>
              <button class="chip" data-pick="distance">Measure Dist (2 taps)</button>
              <button class="chip" data-pick="angle">Measure Angle (3 taps)</button>
              <button class="chip" id="btn-clear-meas">Clear</button>
            </div>
          </div>

          <div class="list-box" id="analysis-list"></div>
        </section>

        <!-- SEQUENCE TAB -->
        <section class="dock-panel" data-panel="seq">
          <div class="section-label">Tap residue to focus & highlight • Red=Helix, Gold=Sheet, Green=Ligand</div>
          <div class="seq-strip" id="seq-strip"></div>
        </section>
      </aside>
    </div>
  `;

  const viewportEl = root.querySelector<HTMLElement>('#mol-viewport')!;
  const hudTitle = root.querySelector<HTMLElement>('#hud-title')!;
  const hudMeta = root.querySelector<HTMLElement>('#hud-meta')!;
  const pickBadge = root.querySelector<HTMLElement>('#pick-badge')!;
  const toastEl = root.querySelector<HTMLElement>('#toast')!;
  const dockEl = root.querySelector<HTMLElement>('#bottom-dock')!;
  const cliLog = root.querySelector<HTMLElement>('#cli-log')!;
  const seqStrip = root.querySelector<HTMLElement>('#seq-strip')!;
  const analysisList = root.querySelector<HTMLElement>('#analysis-list')!;
  const stAtoms = root.querySelector<HTMLElement>('#st-atoms')!;
  const stRes = root.querySelector<HTMLElement>('#st-res')!;
  const stHydro = root.querySelector<HTMLElement>('#st-hydro')!;

  let toastTimer: number | undefined;
  let darkBg = true;
  let deferredInstallPrompt: { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> } | null = null;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredInstallPrompt = e as unknown as { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
    const hint = root.querySelector<HTMLElement>('#pwa-install-hint');
    if (hint) hint.textContent = 'Ready to install directly to your home screen';
  });

  function showToast(msg: string, tone: 'info' | 'success' | 'error' = 'info'): void {
    toastEl.textContent = msg;
    toastEl.className = `toast show ${tone}`;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.className = 'toast';
    }, 3200);
  }

  function appendCli(msg: string, kind: 'info' | 'ok' | 'err' = 'info'): void {
    const line = document.createElement('div');
    line.className = `cli-entry ${kind}`;
    line.textContent = msg;
    cliLog.appendChild(line);
    cliLog.scrollTop = cliLog.scrollHeight;
  }

  let controller: ViewerController;
  try {
    controller = new ViewerController(viewportEl, {
      onPick: (_atom, note) => {
        if (note) {
          pickBadge.textContent = note;
          pickBadge.classList.add('visible');
        }
      },
      onStateChange: () => syncUI(),
      onError: (msg) => {
        showToast(msg, 'error');
        appendCli(msg, 'err');
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '3D WebGL renderer failed to start.';
    hudTitle.textContent = 'MolPocket';
    hudMeta.textContent = 'WebGL unavailable';
    showToast(msg, 'error');
    appendCli(msg, 'err');
    return;
  }

  function syncUI(): void {
    const active = controller.getActiveModel();
    if (!active) {
      hudTitle.textContent = 'MolPocket';
      hudMeta.textContent = 'No model';
      stAtoms.textContent = '0';
      stRes.textContent = '0';
      stHydro.textContent = '0';
      seqStrip.innerHTML = '';
      analysisList.innerHTML = '';
      return;
    }

    hudTitle.textContent = active.name;
    hudMeta.textContent = `${active.atomCount} atoms • ${active.chains.join('/') || 'A'}`;

    const stats = controller.getActiveStats();
    if (stats) {
      stAtoms.textContent = String(stats.atomCount);
      stRes.textContent = String(stats.residueCount);
      stHydro.textContent = String(stats.meanHydrophobicity);
    }

    // Spin & H-Bond active states
    root.querySelector('#btn-spin')?.classList.toggle('active', controller.isSpinning());
    root.querySelector('#qa-hbonds')?.classList.toggle('active', controller.areHBondsVisible());

    // Render sequence strip
    const seq = controller.getActiveSequence();
    seqStrip.innerHTML = '';
    const maxPills = Math.min(seq.length, 400);
    for (let i = 0; i < maxPills; i++) {
      const r = seq[i];
      const btn = document.createElement('button');
      btn.className = `res-pill ${r.isHet ? 'het' : r.ss === 'h' ? 'helix' : r.ss === 's' ? 'sheet' : ''}`;
      btn.title = `${r.chain}:${r.resn}${r.resi} (KD ${r.hydrophobicity})`;
      btn.innerHTML = `<span>${r.oneLetter}</span><span class="res-num">${r.resi}</span>`;
      btn.addEventListener('click', () => {
        const sel = `chain ${r.chain} and resi ${r.resi}`;
        controller.zoomTo(sel);
        controller.showRepresentation('stick', sel, false);
        showToast(`Focused ${r.chain}:${r.resn}${r.resi}`, 'info');
      });
      seqStrip.appendChild(btn);
    }
    if (seq.length > maxPills) {
      const more = document.createElement('span');
      more.className = 'model-meta';
      more.textContent = `+${seq.length - maxPills} more residues (use CLI select)`;
      seqStrip.appendChild(more);
    }

    // Render measurements & H-bonds list
    analysisList.innerHTML = '';
    const meas = controller.getMeasurements();
    const hbonds = controller.getHBonds();
    for (const m of meas) {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `<span>${m.label}</span><strong>${m.value} ${m.unit}</strong>`;
      analysisList.appendChild(item);
    }
    if (hbonds.length > 0) {
      const head = document.createElement('div');
      head.className = 'list-item';
      head.innerHTML = `<span>Detected Hydrogen Bonds</span><strong>${hbonds.length}</strong>`;
      analysisList.appendChild(head);
      for (const hb of hbonds.slice(0, 12)) {
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `<span>${hb.donorLabel} ↔ ${hb.acceptorLabel}</span><strong>${hb.distance} Å</strong>`;
        analysisList.appendChild(item);
      }
    }
    if (meas.length === 0 && hbonds.length === 0 && stats) {
      const infoItem = document.createElement('div');
      infoItem.className = 'list-item';
      const ligText = stats.ligands.length > 0 ? stats.ligands.join(', ') : 'None';
      infoItem.innerHTML = `<span>Chains: ${stats.chains.join(', ')} • Ligands</span><strong>${ligText}</strong>`;
      analysisList.appendChild(infoItem);
    }
  }

  async function runFetch(id: string, source: FetchSource = 'auto'): Promise<void> {
    const fetchBtn = root.querySelector<HTMLButtonElement>('#fetch-btn')!;
    fetchBtn.disabled = true;
    fetchBtn.textContent = '…';
    try {
      const res = await fetchRemoteStructure(id, source);
      controller.loadStructure({
        id: res.id,
        name: res.name,
        source: res.sourceLabel,
        format: res.format,
        data: res.data,
        replace: true
      });
      showToast(`Loaded ${res.name} (${res.sourceLabel})`, 'success');
      appendCli(`Fetched ${res.name} via ${res.sourceLabel}`, 'ok');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Fetch failed.';
      showToast(msg, 'error');
      appendCli(msg, 'err');
    } finally {
      fetchBtn.disabled = false;
      fetchBtn.textContent = 'Fetch';
    }
  }

  async function executeCliCommand(raw: string): Promise<void> {
    appendCli(`PyMOL> ${raw}`, 'info');
    const parsed = parsePyMOLCommand(raw);
    try {
      switch (parsed.type) {
        case 'error':
          appendCli(parsed.message, 'err');
          showToast(parsed.message, 'error');
          return;
        case 'help':
          for (const h of PYMOL_COMMANDS_HELP) {
            appendCli(`${h.syntax} — ${h.description}`, 'info');
          }
          return;
        case 'fetch':
          await runFetch(parsed.id, parsed.source);
          return;
        case 'load': {
          const sample = resolveBundledSample(parsed.target);
          if (!sample) {
            throw new Error(`Unknown offline sample "${parsed.target}". Available: peptide, aspirin, caffeine, heme.`);
          }
          controller.loadStructure({
            id: sample.id,
            name: sample.name,
            source: 'Offline Bundle',
            format: sample.format,
            data: sample.data,
            replace: true
          });
          appendCli(`Loaded offline sample: ${sample.name}`, 'ok');
          return;
        }
        case 'show':
          controller.showRepresentation(parsed.rep, parsed.selection, false);
          appendCli(`show ${parsed.rep}, ${parsed.selection}`, 'ok');
          return;
        case 'as':
          controller.showRepresentation(parsed.rep, parsed.selection, true);
          appendCli(`as ${parsed.rep}, ${parsed.selection}`, 'ok');
          return;
        case 'hide':
          controller.hideRepresentation(parsed.rep, parsed.selection);
          appendCli(`hide ${parsed.rep}, ${parsed.selection}`, 'ok');
          return;
        case 'color':
          controller.colorSelection(parsed.color, parsed.selection);
          appendCli(`color ${parsed.color}, ${parsed.selection}`, 'ok');
          return;
        case 'select': {
          const count = controller.defineSelection(parsed.name, parsed.selection);
          appendCli(`Selector "${parsed.name}" defined (${count} atoms)`, 'ok');
          showToast(`Selected ${count} atoms as "${parsed.name}"`, 'success');
          return;
        }
        case 'zoom':
        case 'orient':
        case 'reset':
          controller.zoomTo(parsed.type === 'reset' ? 'all' : parsed.selection);
          appendCli('View zoomed', 'ok');
          return;
        case 'center':
          controller.centerOn(parsed.selection);
          appendCli('View centered', 'ok');
          return;
        case 'measure': {
          const m = controller.measureBetweenSelections(parsed.sel1, parsed.sel2);
          appendCli(`Distance = ${m.value} ${m.unit} (${m.label})`, 'ok');
          showToast(`Distance: ${m.value} Å`, 'success');
          return;
        }
        case 'hbonds': {
          const hb = controller.toggleHBonds(parsed.enabled, parsed.cutoff ?? 3.5);
          appendCli(parsed.enabled ? `Found ${hb.length} H-bonds` : 'H-bonds hidden', 'ok');
          showToast(parsed.enabled ? `${hb.length} H-bonds shown` : 'H-bonds hidden', 'info');
          return;
        }
        case 'label': {
          const n = controller.labelSelection(parsed.selection, parsed.mode);
          appendCli(parsed.mode === 'clear' ? 'Labels cleared' : `Added ${n} labels`, 'ok');
          return;
        }
        case 'bg_color':
          controller.setBackgroundColor(parsed.color);
          appendCli(`Background set to ${parsed.color}`, 'ok');
          return;
        case 'spin': {
          const state = controller.toggleSpin(parsed.enabled);
          appendCli(`Spin ${state ? 'ON' : 'OFF'}`, 'ok');
          return;
        }
        case 'png':
          triggerPngDownload();
          appendCli('Exported PNG snapshot', 'ok');
          return;
        case 'align': {
          const res = controller.alignModels(parsed.mobile, parsed.target);
          appendCli(`Aligned ${res.matchedPairs} Cα pairs • RMSD = ${res.rmsd} Å`, 'ok');
          showToast(`RMSD: ${res.rmsd} Å`, 'success');
          return;
        }
        case 'delete':
          controller.deleteModel(parsed.target);
          appendCli(`Deleted ${parsed.target}`, 'ok');
          return;
        case 'clear':
          controller.clearAll(true);
          appendCli('Scene cleared', 'ok');
          return;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Command failed.';
      appendCli(msg, 'err');
      showToast(msg, 'error');
    }
  }

  function triggerPngDownload(): void {
    try {
      const uri = controller.exportPngDataUri();
      const a = document.createElement('a');
      a.href = uri;
      a.download = `molpocket-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('Snapshot PNG saved', 'success');
    } catch {
      showToast('Failed to capture snapshot', 'error');
    }
  }

  // Tab switching
  root.querySelectorAll<HTMLButtonElement>('.dock-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab as DockTab;
      dockEl.classList.remove('dock-collapsed');
      root.querySelectorAll('.dock-tab').forEach((t) => t.classList.toggle('active', t === tab));
      root.querySelectorAll('.dock-panel').forEach((p) => p.classList.toggle('active', (p as HTMLElement).dataset.panel === target));
      window.setTimeout(() => controller.resize(), 50);
    });
  });

  // Collapse / expand dock
  const dockToggle = root.querySelector<HTMLButtonElement>('#btn-dock-toggle')!;
  dockToggle.addEventListener('click', () => {
    const collapsed = dockEl.classList.toggle('dock-collapsed');
    dockToggle.textContent = collapsed ? '▴' : '▾';
    window.setTimeout(() => controller.resize(), 60);
  });

  // Top HUD buttons & App/Releases modal
  const appModal = root.querySelector<HTMLElement>('#app-modal')!;
  root.querySelector('#btn-app-modal')?.addEventListener('click', () => appModal.classList.add('open'));
  root.querySelector('#btn-modal-close')?.addEventListener('click', () => appModal.classList.remove('open'));
  appModal.addEventListener('click', (e) => {
    if (e.target === appModal) appModal.classList.remove('open');
  });
  root.querySelector('#btn-pwa-install')?.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      deferredInstallPrompt = null;
      appModal.classList.remove('open');
    } else {
      showToast('Use browser menu → Add to Home Screen / Install App', 'info');
    }
  });

  root.querySelector('#btn-spin')?.addEventListener('click', () => controller.toggleSpin());
  root.querySelector('#btn-zoom')?.addEventListener('click', () => controller.zoomTo('all'));
  root.querySelector('#btn-png')?.addEventListener('click', triggerPngDownload);

  // Representation chips
  root.querySelectorAll<HTMLButtonElement>('#rep-chips .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rep = btn.dataset.rep as RepresentationType;
      root.querySelectorAll('#rep-chips .chip').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      try {
        controller.showRepresentation(rep, 'all', rep !== 'surface');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Style error', 'error');
      }
    });
  });

  // Color chips
  root.querySelectorAll<HTMLButtonElement>('#color-chips .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const color = btn.dataset.color as ColorScheme;
      root.querySelectorAll('#color-chips .chip').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      try {
        controller.colorSelection(color, 'all');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Color error', 'error');
      }
    });
  });

  // Quick actions
  root.querySelector('#qa-hbonds')?.addEventListener('click', () => {
    try {
      const list = controller.toggleHBonds();
      showToast(controller.areHBondsVisible() ? `${list.length} H-bonds detected` : 'H-bonds hidden', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'H-bond error', 'error');
    }
  });
  root.querySelector('#qa-waters')?.addEventListener('click', () => {
    try {
      controller.hideRepresentation('waters', 'water');
      showToast('Waters hidden', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error', 'error');
    }
  });
  root.querySelector('#qa-ligands')?.addEventListener('click', () => {
    try {
      controller.zoomTo('ligand');
      controller.showRepresentation('ballstick', 'ligand', false);
      showToast('Focused on ligand', 'info');
    } catch {
      controller.zoomTo('all');
    }
  });
  root.querySelector('#qa-bg')?.addEventListener('click', () => {
    darkBg = !darkBg;
    controller.setBackgroundColor(darkBg ? '#0b101b' : '#f8fafc');
  });

  // CLI form & shortcuts
  const cliForm = root.querySelector<HTMLFormElement>('#cli-form')!;
  const cliInput = root.querySelector<HTMLInputElement>('#cli-input')!;
  cliForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = cliInput.value.trim();
    if (!val) return;
    cliInput.value = '';
    void executeCliCommand(val);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.cmd!;
      void executeCliCommand(cmd);
    });
  });

  // Fetch form, samples & local file import
  const fetchForm = root.querySelector<HTMLFormElement>('#fetch-form')!;
  const fetchInput = root.querySelector<HTMLInputElement>('#fetch-id')!;
  const fetchSelect = root.querySelector<HTMLSelectElement>('#fetch-source')!;
  fetchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    void runFetch(fetchInput.value, fetchSelect.value as FetchSource);
  });

  root.querySelectorAll<HTMLButtonElement>('[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sample = resolveBundledSample(btn.dataset.sample!);
      if (!sample) return;
      controller.loadStructure({
        id: sample.id,
        name: sample.name,
        source: 'Offline Bundle',
        format: sample.format,
        data: sample.data,
        replace: true
      });
      showToast(`Loaded ${sample.name}`, 'success');
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.preset!;
      fetchInput.value = id;
      void runFetch(id, 'auto');
    });
  });

  const fileInput = root.querySelector<HTMLInputElement>('#file-input')!;
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const fmt = detectFormatFromContent(text, detectFormatFromFilename(file.name));
      controller.loadStructure({
        id: file.name,
        name: file.name,
        source: 'Local File',
        format: fmt,
        data: text,
        replace: true
      });
      showToast(`Opened ${file.name} (${fmt.toUpperCase()})`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load file', 'error');
    } finally {
      fileInput.value = '';
    }
  });

  // Analyze pick modes
  root.querySelectorAll<HTMLButtonElement>('#pick-mode-chips [data-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.pick as 'inspect' | 'distance' | 'angle';
      root.querySelectorAll('#pick-mode-chips [data-pick]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      controller.setPickMode(mode);
      pickBadge.classList.remove('visible');
      showToast(`Touch mode: ${mode}`, 'info');
    });
  });
  root.querySelector('#btn-clear-meas')?.addEventListener('click', () => {
    controller.clearMeasurements();
    pickBadge.classList.remove('visible');
    showToast('Measurements cleared', 'info');
  });

  window.addEventListener('resize', () => controller.resize());

  // Boot with offline Trp-Cage mini-protein so app is immediately interactive with zero network errors
  try {
    const starter = BUNDLED_SAMPLES.peptide;
    controller.loadStructure({
      id: starter.id,
      name: starter.name,
      source: 'Offline Bundle',
      format: starter.format,
      data: starter.data,
      replace: true
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load starter molecule.';
    showToast(msg, 'error');
    appendCli(msg, 'err');
  }
}
