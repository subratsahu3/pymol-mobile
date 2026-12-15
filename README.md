# MolPocket — Lightweight Mobile PyMOL (Android, iOS & PWA)

**Live Webpage:** https://subratsahu3.github.io/pymol-mobile/  
**Releases (Android APK / iOS IPA / Web Zip):** https://github.com/subratsahu3/pymol-mobile/releases/latest

A fast, lightweight (<5 MB) PyMOL-inspired molecular viewer, CLI console, and structural analysis app designed for **Android**, **iOS**, and **Mobile Web (PWA)**.

## Combined Capabilities
- **3D Biomolecular Rendering (3Dmol.js WebGL):** Cartoon/ribbon, Ball+Stick, Sticks, Spacefill Spheres, Lines, and Van der Waals Surfaces.
- **Color Schemes:** Spectrum (N→C rainbow), By Chain, Secondary Structure (`ssPyMOL`), Element (`Jmol` CPK), Kyte-Doolittle Hydrophobicity, and B-factor / AlphaFold pLDDT.
- **PyMOL-Style Command Console:** Supports `fetch`, `load`, `show`, `hide`, `as`, `color`, `select` (with `and`/`or`/`not`/`byres` + named selections), `zoom`, `center`, `orient`, `measure`, `hbonds`, `label`, `align` (Kabsch Cα RMSD superposition), `spin`, `bg_color`, `png`, `delete`, `clear`, and `help`.
- **Multi-Database Fetch + Local Files:** Fetch directly from **RCSB PDB** (`1CRN`, `4HHB`, `6LU7`), **AlphaFold DB** (`P04637`, `P00533`), or **PubChem** (`aspirin`, `caffeine`, `2244`), or open local `.pdb`, `.cif`, `.mmcif`, `.sdf`, `.mol`, `.mol2`, `.xyz`, `.pqr` files.
- **Touch Analysis & Sequence Strip:** Tap atoms to inspect, measure inter-atomic distances (Å) and angles (°), detect polar hydrogen bonds, view interactive 1-letter secondary-structure sequence strip, and export PNG snapshots.
- **Zero-Network Offline Starters:** Ships with bundled Trp-Cage (`1L2Y`), Aspirin, Caffeine, and Heme-B so it launches cleanly offline.

## Quick Start (Local & Phone Testing)

```bash
npm install
npm test
npm run build
npm run dev
```

Open the printed LAN URL (`http://<your-pc-ip>:5173`) on your Android Chrome or iOS Safari browser, then tap **Add to Home Screen** to install as a standalone app.

## Native Android & iOS Releases (Capacitor + GitHub Actions)

GitHub Actions (`.github/workflows/release.yml`) automatically builds and publishes:
1. **PWA** to GitHub Pages (works on both Android & iOS).
2. **Android `.apk`** (`MolPocket-Android-APK` workflow artifact).
3. **iOS `.ipa`** (`MolPocket-iOS-IPA` unsigned IPA workflow artifact for Sideloadly/AltStore/Xcode).

To generate native Capacitor projects locally (requires Android Studio on Windows/Linux or Xcode on macOS):

```bash
npm run build
npx cap add android
npx cap add ios
npx cap sync
```
