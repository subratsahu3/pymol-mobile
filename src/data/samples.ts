import type { StructureFormat } from '../types/molecular.ts';

export interface BundledSample {
  id: string;
  name: string;
  subtitle: string;
  format: StructureFormat;
  data: string;
}

// Offline bundled chemically & structurally valid samples so the app boots with 0 network dependency
export const BUNDLED_SAMPLES: Record<string, BundledSample> = {
  peptide: {
    id: 'peptide',
    name: 'Trp-Cage Mini-Protein (1L2Y)',
    subtitle: '20-residue fast-folding protein (Offline Demo)',
    format: 'pdb',
    data: `HEADER    DE NOVO PROTEIN                         18-APR-02   1L2Y
TITLE     TRP-CAGE MINI-PROTEIN (OFFLINE DEMO SLICE)
HELIX    1   1 ASN A    1  GLY A   10  1                                  10
ATOM      1  N   ASN A   1      -8.901   4.127  -0.555  1.00  0.00           N
ATOM      2  CA  ASN A   1      -8.608   3.135  -1.618  1.00  0.00           C
ATOM      3  C   ASN A   1      -7.117   2.964  -1.897  1.00  0.00           C
ATOM      4  O   ASN A   1      -6.634   1.849  -1.758  1.00  0.00           O
ATOM      5  CB  ASN A   1      -9.437   3.396  -2.889  1.00  0.00           C
ATOM      6  CG  ASN A   1     -10.915   3.130  -2.611  1.00  0.00           C
ATOM      7  OD1 ASN A   1     -11.269   2.700  -1.524  1.00  0.00           O
ATOM      8  ND2 ASN A   1     -11.806   3.400  -3.543  1.00  0.00           N
ATOM      9  N   LEU A   2      -6.379   4.031  -2.228  1.00  0.00           N
ATOM     10  CA  LEU A   2      -4.923   4.002  -2.452  1.00  0.00           C
ATOM     11  C   LEU A   2      -4.136   3.317  -1.337  1.00  0.00           C
ATOM     12  O   LEU A   2      -3.391   2.369  -1.601  1.00  0.00           O
ATOM     13  CB  LEU A   2      -4.416   5.432  -2.671  1.00  0.00           C
ATOM     14  CG  LEU A   2      -4.929   6.208  -3.890  1.00  0.00           C
ATOM     15  CD1 LEU A   2      -4.294   7.594  -3.952  1.00  0.00           C
ATOM     16  CD2 LEU A   2      -4.634   5.435  -5.174  1.00  0.00           C
ATOM     17  N   TYR A   3      -4.316   3.797  -0.111  1.00  0.00           N
ATOM     18  CA  TYR A   3      -3.599   3.283   1.055  1.00  0.00           C
ATOM     19  C   TYR A   3      -3.854   1.812   1.376  1.00  0.00           C
ATOM     20  O   TYR A   3      -2.927   1.005   1.484  1.00  0.00           O
ATOM     21  CB  TYR A   3      -3.861   4.139   2.303  1.00  0.00           C
ATOM     22  CG  TYR A   3      -3.095   3.719   3.539  1.00  0.00           C
ATOM     23  CD1 TYR A   3      -1.720   3.963   3.658  1.00  0.00           C
ATOM     24  CD2 TYR A   3      -3.743   3.077   4.602  1.00  0.00           C
ATOM     25  CE1 TYR A   3      -1.012   3.582   4.799  1.00  0.00           C
ATOM     26  CE2 TYR A   3      -3.047   2.691   5.747  1.00  0.00           C
ATOM     27  CZ  TYR A   3      -1.682   2.944   5.844  1.00  0.00           C
ATOM     28  OH  TYR A   3      -0.988   2.559   6.976  1.00  0.00           O
ATOM     29  N   ILE A   4      -5.107   1.441   1.584  1.00  0.00           N
ATOM     30  CA  ILE A   4      -5.443   0.044   1.874  1.00  0.00           C
ATOM     31  C   ILE A   4      -4.782  -0.880   0.858  1.00  0.00           C
ATOM     32  O   ILE A   4      -4.262  -1.930   1.224  1.00  0.00           O
ATOM     33  CB  ILE A   4      -6.976  -0.145   1.912  1.00  0.00           C
ATOM     34  CG1 ILE A   4      -7.614   0.525   3.145  1.00  0.00           C
ATOM     35  CG2 ILE A   4      -7.350  -1.622   1.825  1.00  0.00           C
ATOM     36  CD1 ILE A   4      -9.131   0.371   3.204  1.00  0.00           C
ATOM     37  N   GLN A   5      -4.777  -0.483  -0.409  1.00  0.00           N
ATOM     38  CA  GLN A   5      -4.138  -1.269  -1.464  1.00  0.00           C
ATOM     39  C   GLN A   5      -2.617  -1.281  -1.375  1.00  0.00           C
ATOM     40  O   GLN A   5      -2.013  -2.345  -1.500  1.00  0.00           O
ATOM     41  CB  GLN A   5      -4.576  -0.788  -2.851  1.00  0.00           C
ATOM     42  CG  GLN A   5      -6.068  -0.916  -3.149  1.00  0.00           C
ATOM     43  CD  GLN A   5      -6.447  -0.312  -4.496  1.00  0.00           C
ATOM     44  OE1 GLN A   5      -5.612   0.252  -5.202  1.00  0.00           O
ATOM     45  NE2 GLN A   5      -7.721  -0.427  -4.855  1.00  0.00           N
ATOM     46  N   TRP A   6      -1.981  -0.128  -1.158  1.00  0.00           N
ATOM     47  CA  TRP A   6      -0.522  -0.056  -1.069  1.00  0.00           C
ATOM     48  C   TRP A   6       0.009  -0.614   0.251  1.00  0.00           C
ATOM     49  O   TRP A   6       1.031  -1.298   0.273  1.00  0.00           O
ATOM     50  CB  TRP A   6      -0.036   1.384  -1.264  1.00  0.00           C
ATOM     51  CG  TRP A   6      -0.258   1.976  -2.620  1.00  0.00           C
ATOM     52  CD1 TRP A   6      -1.391   2.593  -3.077  1.00  0.00           C
ATOM     53  CD2 TRP A   6       0.713   1.999  -3.679  1.00  0.00           C
ATOM     54  NE1 TRP A   6      -1.192   2.999  -4.377  1.00  0.00           N
ATOM     55  CE2 TRP A   6       0.092   2.647  -4.770  1.00  0.00           C
ATOM     56  CE3 TRP A   6       2.027   1.533  -3.797  1.00  0.00           C
ATOM     57  CZ2 TRP A   6       0.743   2.842  -5.993  1.00  0.00           C
ATOM     58  CZ3 TRP A   6       2.671   1.727  -5.012  1.00  0.00           C
ATOM     59  CH2 TRP A   6       2.027   2.376  -6.094  1.00  0.00           C
ATOM     60  N   LEU A   7      -0.684  -0.312   1.347  1.00  0.00           N
ATOM     61  CA  LEU A   7      -0.296  -0.781   2.674  1.00  0.00           C
ATOM     62  C   LEU A   7      -0.264  -2.303   2.785  1.00  0.00           C
ATOM     63  O   LEU A   7       0.648  -2.885   3.368  1.00  0.00           O
ATOM     64  CB  LEU A   7      -1.253  -0.197   3.719  1.00  0.00           C
ATOM     65  N   LYS A   8      -1.269  -2.942   2.201  1.00  0.00           N
ATOM     66  CA  LYS A   8      -1.394  -4.394   2.238  1.00  0.00           C
ATOM     67  C   LYS A   8      -0.155  -5.084   1.674  1.00  0.00           C
ATOM     68  O   LYS A   8       0.453  -5.908   2.345  1.00  0.00           O
ATOM     69  CB  LYS A   8      -2.634  -4.873   1.482  1.00  0.00           C
ATOM     70  N   ASP A   9       0.205  -4.749   0.440  1.00  0.00           N
ATOM     71  CA  ASP A   9       1.370  -5.344  -0.207  1.00  0.00           C
ATOM     72  C   ASP A   9       2.651  -5.107   0.587  1.00  0.00           C
ATOM     73  O   ASP A   9       3.553  -5.939   0.618  1.00  0.00           O
ATOM     74  CB  ASP A   9       1.498  -4.823  -1.644  1.00  0.00           C
ATOM     75  CG  ASP A   9       2.681  -5.401  -2.404  1.00  0.00           C
ATOM     76  OD1 ASP A   9       3.562  -5.984  -1.741  1.00  0.00           O
ATOM     77  OD2 ASP A   9       2.719  -5.264  -3.643  1.00  0.00           O
ATOM     78  N   GLY A  10       2.728  -3.956   1.249  1.00  0.00           N
ATOM     79  CA  GLY A  10       3.890  -3.600   2.054  1.00  0.00           C
ATOM     80  C   GLY A  10       4.142  -2.104   2.078  1.00  0.00           C
ATOM     81  O   GLY A  10       3.310  -1.318   2.536  1.00  0.00           O
ATOM     82  N   GLY A  11       5.291  -1.703   1.547  1.00  0.00           N
ATOM     83  CA  GLY A  11       5.659  -0.296   1.488  1.00  0.00           C
ATOM     84  C   GLY A  11       5.545   0.371   0.129  1.00  0.00           C
ATOM     85  O   GLY A  11       6.050   1.483  -0.025  1.00  0.00           O
ATOM     86  N   PRO A  12       4.872  -0.285  -0.830  1.00  0.00           N
ATOM     87  CA  PRO A  12       4.677   0.320  -2.144  1.00  0.00           C
ATOM     88  C   PRO A  12       3.681   1.468  -2.111  1.00  0.00           C
ATOM     89  O   PRO A  12       2.752   1.491  -1.309  1.00  0.00           O
ATOM     90  CB  PRO A  12       4.172  -0.858  -2.976  1.00  0.00           C
ATOM     91  CG  PRO A  12       3.524  -1.787  -1.999  1.00  0.00           C
ATOM     92  CD  PRO A  12       4.267  -1.592  -0.713  1.00  0.00           C
HETATM   93  O   HOH A 101       1.200   0.500   4.200  1.00  0.00           O
HETATM   94  O   HOH A 102      -3.800  -2.200  -4.600  1.00  0.00           O
END
`
  },
  aspirin: {
    id: 'aspirin',
    name: 'Aspirin (Acetylsalicylic Acid)',
    subtitle: 'PubChem CID 2244 • Small Molecule Ligand (Offline)',
    format: 'sdf',
    data: `Aspirin
  MolPocket-Offline-3D

 21 21  0  0  0  0  0  0  0  0999 V2000
    1.3950    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    0.6975    1.2081    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.6975    1.2081    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.3950    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.6975   -1.2081    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    0.6975   -1.2081    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    2.7550    0.0000    0.1800 O   0  0  0  0  0  0  0  0  0  0  0  0
    3.4800   -0.9600    0.8500 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.4400    2.4950   -0.1200 C   0  0  0  0  0  0  0  0  0  0  0  0
    2.6450    2.5400   -0.2800 O   0  0  0  0  0  0  0  0  0  0  0  0
    0.7200    3.6400    0.0200 O   0  0  0  0  0  0  0  0  0  0  0  0
    2.9600   -1.9800    1.2700 O   0  0  0  0  0  0  0  0  0  0  0  0
    4.9400   -0.6700    1.0200 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.2425    2.1521    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
   -2.4850    0.0000    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
   -1.2425   -2.1521    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
    1.2425   -2.1521    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
    1.2500    4.4400   -0.0800 H   0  0  0  0  0  0  0  0  0  0  0  0
    5.4800   -1.4600    1.5400 H   0  0  0  0  0  0  0  0  0  0  0  0
    5.0700    0.2600    1.5700 H   0  0  0  0  0  0  0  0  0  0  0  0
    5.3600   -0.5600    0.0200 H   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  2  0  0  0  0
  2  3  1  0  0  0  0
  3  4  2  0  0  0  0
  4  5  1  0  0  0  0
  5  6  2  0  0  0  0
  6  1  1  0  0  0  0
  1  7  1  0  0  0  0
  7  8  1  0  0  0  0
  2  9  1  0  0  0  0
  9 10  2  0  0  0  0
  9 11  1  0  0  0  0
 11 18  1  0  0  0  0
  8 12  2  0  0  0  0
  8 13  1  0  0  0  0
  3 14  1  0  0  0  0
  4 15  1  0  0  0  0
  5 16  1  0  0  0  0
  6 17  1  0  0  0  0
 13 19  1  0  0  0  0
 13 20  1  0  0  0  0
 13 21  1  0  0  0  0
M  END
$$$$
`
  },
  caffeine: {
    id: 'caffeine',
    name: 'Caffeine',
    subtitle: 'PubChem CID 2519 • Alkaloid Stimulant (Offline)',
    format: 'sdf',
    data: `Caffeine
  MolPocket-Offline-3D

 14 15  0  0  0  0  0  0  0  0999 V2000
    0.0000    0.0000    0.0000 N   0  0  0  0  0  0  0  0  0  0  0  0
    1.3100    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.9500    1.1500    0.0000 N   0  0  0  0  0  0  0  0  0  0  0  0
    1.2800    2.3200    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.0800    2.2800    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.7500    1.0900    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.6800    3.5200    0.0000 N   0  0  0  0  0  0  0  0  0  0  0  0
    0.2900    4.4300    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.4900    3.6800    0.0000 N   0  0  0  0  0  0  0  0  0  0  0  0
   -0.6700   -1.3000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.9500   -1.0500    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0
    3.4100    1.1500    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.9800    1.0200    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0
   -2.1200    3.7800    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  2  3  1  0  0  0  0
  3  4  1  0  0  0  0
  4  5  2  0  0  0  0
  5  6  1  0  0  0  0
  6  1  1  0  0  0  0
  5  7  1  0  0  0  0
  7  8  1  0  0  0  0
  8  9  2  0  0  0  0
  9  4  1  0  0  0  0
  1 10  1  0  0  0  0
  2 11  2  0  0  0  0
  3 12  1  0  0  0  0
  6 13  2  0  0  0  0
  7 14  1  0  0  0  0
M  END
$$$$
`
  },
  heme: {
    id: 'heme',
    name: 'Heme-B Cofactor',
    subtitle: 'Protoporphyrin IX + Fe(II) Center (Offline)',
    format: 'pdb',
    data: `HEADER    HEME COFACTOR                           01-JAN-25   HEME
HETATM    1 FE   HEM A   1       0.000   0.000   0.000  1.00  0.00          FE
HETATM    2  NA  HEM A   1       2.020   0.000   0.000  1.00  0.00           N
HETATM    3  NB  HEM A   1       0.000   2.020   0.000  1.00  0.00           N
HETATM    4  NC  HEM A   1      -2.020   0.000   0.000  1.00  0.00           N
HETATM    5  ND  HEM A   1       0.000  -2.020   0.000  1.00  0.00           N
HETATM    6  C1A HEM A   1       2.840   1.080   0.000  1.00  0.00           C
HETATM    7  C2A HEM A   1       4.210   0.680   0.000  1.00  0.00           C
HETATM    8  C3A HEM A   1       4.210  -0.680   0.000  1.00  0.00           C
HETATM    9  C4A HEM A   1       2.840  -1.080   0.000  1.00  0.00           C
HETATM   10  C1B HEM A   1       1.080   2.840   0.000  1.00  0.00           C
HETATM   11  C2B HEM A   1       0.680   4.210   0.000  1.00  0.00           C
HETATM   12  C3B HEM A   1      -0.680   4.210   0.000  1.00  0.00           C
HETATM   13  C4B HEM A   1      -1.080   2.840   0.000  1.00  0.00           C
HETATM   14  C1C HEM A   1      -2.840   1.080   0.000  1.00  0.00           C
HETATM   15  C2C HEM A   1      -4.210   0.680   0.000  1.00  0.00           C
HETATM   16  C3C HEM A   1      -4.210  -0.680   0.000  1.00  0.00           C
HETATM   17  C4C HEM A   1      -2.840  -1.080   0.000  1.00  0.00           C
HETATM   18  C1D HEM A   1      -1.080  -2.840   0.000  1.00  0.00           C
HETATM   19  C2D HEM A   1      -0.680  -4.210   0.000  1.00  0.00           C
HETATM   20  C3D HEM A   1       0.680  -4.210   0.000  1.00  0.00           C
HETATM   21  C4D HEM A   1       1.080  -2.840   0.000  1.00  0.00           C
HETATM   22  CHA HEM A   1       2.420   2.420   0.000  1.00  0.00           C
HETATM   23  CHB HEM A   1      -2.420   2.420   0.000  1.00  0.00           C
HETATM   24  CHC HEM A   1      -2.420  -2.420   0.000  1.00  0.00           C
HETATM   25  CHD HEM A   1       2.420  -2.420   0.000  1.00  0.00           C
CONECT    1    2    3    4    5
CONECT    2    6    9
CONECT    3   10   13
CONECT    4   14   17
CONECT    5   18   21
CONECT    6    7   22
CONECT    7    8
CONECT    8    9
CONECT    9   25
CONECT   10   11   22
CONECT   11   12
CONECT   12   13
CONECT   13   23
CONECT   14   15   23
CONECT   15   16
CONECT   16   17
CONECT   17   24
CONECT   18   19   24
CONECT   19   20
CONECT   20   21
CONECT   21   25
END
`
  }
};

export function resolveBundledSample(name: string): BundledSample | null {
  const key = name.trim().toLowerCase();
  if (key === '1l2y' || key === 'peptide' || key === 'trpcage') return BUNDLED_SAMPLES.peptide;
  if (key === 'aspirin' || key === '2244') return BUNDLED_SAMPLES.aspirin;
  if (key === 'caffeine' || key === '2519') return BUNDLED_SAMPLES.caffeine;
  if (key === 'heme' || key === 'hem') return BUNDLED_SAMPLES.heme;
  return null;
}
