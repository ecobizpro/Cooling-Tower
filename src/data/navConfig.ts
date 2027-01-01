import {
  Activity,
  BarChart3,
  BookA,
  BookOpen,
  Box,
  Calculator,
  ClipboardCheck,
  Compass,
  Droplets,
  FileStack,
  Flame,
  GitBranch,
  GitFork,
  GraduationCap,
  Layers,
  Repeat2,
  ShieldCheck,
  Sparkles,
  Volume2,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import type { TabId } from '../types/engineering';

export type NavGroupId = 'design' | 'analysis' | 'water' | 'process' | 'reference';

export interface SubTabItem {
  id: TabId;
  shortLabelId: string;
  shortLabelEn: string;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
  keywords: string;
  icon: LucideIcon;
}

export interface NavGroupDef {
  id: NavGroupId;
  shortLabelId: string;
  shortLabelEn: string;
  labelId: string;
  labelEn: string;
  icon: LucideIcon;
  defaultTab: TabId;
  tabs: SubTabItem[];
}

export const NAV_GROUPS: NavGroupDef[] = [
  {
    id: 'design',
    shortLabelId: 'Desain',
    shortLabelEn: 'Design',
    labelId: 'Desain & Produk',
    labelEn: 'Design & Products',
    icon: Box,
    defaultTab: 'cad',
    tabs: [
      {
        id: 'cad',
        shortLabelId: 'CAD 3D',
        shortLabelEn: '3D CAD',
        labelId: 'Perakitan CAD 3D',
        labelEn: '3D CAD Assembly',
        descId: 'Model 3D interaktif, cutaway, explode, kontur CFD/FEA/termal',
        descEn: 'Interactive 3D assembly, cutaway, explode & physics contours',
        keywords: '3d cad assembly model viewport explode section cutaway part',
        icon: Box,
      },
      {
        id: 'catalog',
        shortLabelId: 'Katalog XF',
        shortLabelEn: 'XF Catalog',
        labelId: 'Katalog Seri XF',
        labelEn: 'Series XF Catalog',
        descId: 'Spesifikasi lengkap unit, pondasi, area instalasi & makeup water',
        descEn: 'Unit catalog, foundation loads, installation footprint & makeup',
        keywords: 'katalog catalog series xf pondasi foundation model spec',
        icon: Layers,
      },
      {
        id: 'drawing',
        shortLabelId: 'Gambar 2D',
        shortLabelEn: '2D Sheets',
        labelId: 'Gambar 2D (Sheet 00–26)',
        labelEn: '2D Drawing (Sheets 00–26)',
        descId: 'General Arrangement Sheet 00 & 26 detail gambar kerja ISO A3',
        descEn: 'General Arrangement Sheet 00 & 26 ISO A3 engineering sheets',
        keywords: '2d drawing sheet blueprint ga pdf cad gambar kerja iso a3',
        icon: FileStack,
      },
    ],
  },
  {
    id: 'analysis',
    shortLabelId: 'Analisis',
    shortLabelEn: 'Analysis',
    labelId: 'Simulasi & Analisis',
    labelEn: 'Simulation & Analysis',
    icon: Activity,
    defaultTab: 'thermo',
    tabs: [
      {
        id: 'thermo',
        shortLabelId: 'Termo',
        shortLabelEn: 'Thermo',
        labelId: 'Termodinamika',
        labelEn: 'Thermodynamics',
        descId: 'Integrasi Merkel, psikrometrik, Approach, Range & bypass control',
        descEn: 'Merkel integration, psychrometrics, Approach, Range & bypass',
        keywords: 'termodinamika thermo merkel kavl psikrometrik psychrometric bypass',
        icon: Flame,
      },
      {
        id: 'cfd',
        shortLabelId: 'CFD',
        shortLabelEn: 'CFD',
        labelId: 'Analisis CFD & Fan',
        labelEn: 'CFD & Fan Analysis',
        descId: 'Streamline udara, kurva fan, pressure drop & kecepatan plenum',
        descEn: 'Airflow streamlines, fan curves, static pressure drop & velocity',
        keywords: 'cfd airflow udara fan static pressure drop streamline aerodinamika',
        icon: Wind,
      },
      {
        id: 'fea',
        shortLabelId: 'FEA',
        shortLabelEn: 'FEA',
        labelId: 'Analisis FEA Struktur',
        labelEn: 'FEA Structural Analysis',
        descId: 'Kontur tegangan Von Mises, beban angin/gempa & faktor keamanan',
        descEn: 'Von Mises stress contours, wind/seismic load & safety factors',
        keywords: 'fea structural struktur stress tegangan gempa angin buckling fos',
        icon: ShieldCheck,
      },
      {
        id: 'noise',
        shortLabelId: 'Bising',
        shortLabelEn: 'Noise',
        labelId: 'Analisis Kebisingan',
        labelEn: 'Acoustic Noise Analysis',
        descId: 'Spektrum oktaf dBA, directivitas polar & peluruhan terhadap jarak',
        descEn: 'Octave spectrum dBA, polar directivity & distance attenuation',
        keywords: 'noise bising akustik acoustic spl dba spektrum polar bpf',
        icon: Volume2,
      },
      {
        id: 'curves',
        shortLabelId: 'Kurva',
        shortLabelEn: 'Curves',
        labelId: 'Kurva Performa',
        labelEn: 'Performance Curves',
        descId: 'Kurva karakteristik, hukum afinitas VFD, sensitivitas & optimasi',
        descEn: 'Characteristic curves, VFD affinity laws, sensitivity & optimization',
        keywords: 'kurva curve performa performance vfd affinity sensitivitas',
        icon: BarChart3,
      },
    ],
  },
  {
    id: 'water',
    shortLabelId: 'Air & Rumus',
    shortLabelEn: 'Water & Math',
    labelId: 'Kualitas Air & Rumus',
    labelEn: 'Water Quality & Math',
    icon: Droplets,
    defaultTab: 'water',
    tabs: [
      {
        id: 'water',
        shortLabelId: 'Air & BMP',
        shortLabelEn: 'Water & BMP',
        labelId: 'Kualitas Air, LSI & Kimia',
        labelEn: 'Water Quality, LSI & BMP',
        descId: 'LSI/RSI, CoC, dosing anti-scale/biosida, slug & kepatuhan JEA BMP',
        descEn: 'LSI/RSI, CoC, anti-scale/biocide slug dosing & BMP compliance',
        keywords: 'water air lsi rsi coc kimia chemical biosida biocide slug scale bmp',
        icon: Droplets,
      },
      {
        id: 'formulas',
        shortLabelId: 'Rumus & Kalk',
        shortLabelEn: 'Formulas',
        labelId: 'Rumus & Kalkulator',
        labelEn: 'Formulas & Calculators',
        descId: 'Persamaan LaTeX lengkap & kalkulator teknik terintegrasi',
        descEn: 'Complete engineering equations & interactive calculators',
        keywords: 'rumus formula kalkulator calculator latex equation persamaan',
        icon: Calculator,
      },
    ],
  },
  {
    id: 'process',
    shortLabelId: 'Workflow',
    shortLabelEn: 'Workflow',
    labelId: 'Workflow & Sistem Rekursif',
    labelEn: 'Workflow & Recursive Systems',
    icon: GitFork,
    defaultTab: 'workflow',
    tabs: [
      {
        id: 'workflow',
        shortLabelId: 'BPMN 2.0',
        shortLabelEn: 'BPMN 2.0',
        labelId: 'Workflow BPMN 2.0',
        labelEn: 'BPMN 2.0 Swimlane',
        descId: 'Diagram swimlane instalasi, commissioning, CTI & O&M + checklist',
        descEn: 'Swimlane diagrams for installation, CTI testing & O&M checklists',
        keywords: 'workflow bpmn swimlane instalasi commissioning sop checklist raci',
        icon: GitFork,
      },
      {
        id: 'rps',
        shortLabelId: 'Prob. Solver',
        shortLabelEn: 'Prob. Solver',
        labelId: 'Recursive Problem Solver',
        labelEn: 'Recursive Problem Solver',
        descId: 'Pusat loop-tertutup: deteksi masalah, akar penyebab, solver & sinkron revisi',
        descEn: 'Closed-loop hub: fault diagnosis, root cause, recursive solve & rev sync',
        keywords: 'recursive problem solver rps troubleshooter root cause diagnosa optimasi otomatis',
        icon: Repeat2,
      },
      {
        id: 'auditor',
        shortLabelId: 'Auditor',
        shortLabelEn: 'Auditor',
        labelId: 'Recursive Auditor',
        labelEn: 'Recursive Auditor',
        descId: 'Audit rekursif 4-level desain, multi-fisika, air, rakit & dokumentasi',
        descEn: '4-level recursive audit across design, physics, water, assembly & docs',
        keywords: 'recursive auditor audit inspeksi compliance pass warn fail skor',
        icon: ClipboardCheck,
      },
      {
        id: 'problem',
        shortLabelId: 'Problem',
        shortLabelEn: 'Problem',
        labelId: 'Recursive Problem',
        labelEn: 'Recursive Problem',
        descId: 'Pohon akar masalah (Fault-Tree) aktif & dampak lintas disiplin',
        descEn: 'Live fault-tree root-cause decomposition across all disciplines',
        keywords: 'recursive problem fault tree masalah root cause gejala analisis',
        icon: GitBranch,
      },
      {
        id: 'solver',
        shortLabelId: 'Solver',
        shortLabelEn: 'Solver',
        labelId: 'Recursive Solver',
        labelEn: 'Recursive Solver',
        descId: 'Optimasi otomatis rekursif loop-tertutup & terapkan solusi ke 3D',
        descEn: 'Closed-loop recursive solver & 1-click patch apply to 3D CAD',
        keywords: 'recursive solver optimasi optimizer auto solve rekomendasi patch',
        icon: Sparkles,
      },
    ],
  },
  {
    id: 'reference',
    shortLabelId: 'Referensi',
    shortLabelEn: 'Reference',
    labelId: 'Referensi & Panduan',
    labelEn: 'Reference & Manual',
    icon: Compass,
    defaultTab: 'fundamentals',
    tabs: [
      {
        id: 'fundamentals',
        shortLabelId: 'Fundamental',
        shortLabelEn: 'Fundamentals',
        labelId: 'Fundamental Cooling Tower',
        labelEn: 'Cooling Tower Fundamentals',
        descId: 'Prinsip dasar perpindahan panas, resirkulasi, pompa & vibrasi',
        descEn: 'Core heat transfer, recirculation, pumping & vibration fundamentals',
        keywords: 'fundamental teori dasar hensley resirkulasi pompa vibrasi',
        icon: GraduationCap,
      },
      {
        id: 'glossary',
        shortLabelId: 'Glosarium',
        shortLabelEn: 'Glossary',
        labelId: 'Glosarium Istilah',
        labelEn: 'Engineering Glossary',
        descId: 'Kamus lengkap istilah teknik cooling tower bilingual A–Z',
        descEn: 'Complete bilingual A–Z cooling tower engineering glossary',
        keywords: 'glosarium glossary kamus istilah definisi singkatan a-z',
        icon: BookA,
      },
      {
        id: 'manual',
        shortLabelId: 'Manual',
        shortLabelEn: 'Manual',
        labelId: 'Manual Operasi',
        labelEn: 'User Manual',
        descId: 'Panduan penggunaan aplikasi, simulasi & ekspor laporan lengkap',
        descEn: 'Guide to using the workbench, simulations & report exports',
        keywords: 'manual panduan guide sop bantuan help tutorial',
        icon: BookOpen,
      },
    ],
  },
];

export const ALL_NAV_TABS: TabId[] = NAV_GROUPS.flatMap((g) => g.tabs.map((t) => t.id));

export function getGroupForTab(tabId: TabId): NavGroupDef {
  return NAV_GROUPS.find((g) => g.tabs.some((t) => t.id === tabId)) ?? NAV_GROUPS[0];
}

export function getSubTabMeta(tabId: TabId): SubTabItem {
  for (const g of NAV_GROUPS) {
    const found = g.tabs.find((t) => t.id === tabId);
    if (found) return found;
  }
  return NAV_GROUPS[0].tabs[0];
}
