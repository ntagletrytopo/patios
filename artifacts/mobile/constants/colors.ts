// Minera Los Pelambres — Industrial Corporate Palette
// Primary: Deep Navy / Dark Steel
// Accent: Safety Orange (mining operations)
// Secondary: Slate Gray
// Success: Emerald Green
// Warning: Amber
// Error: Red

const palette = {
  // Brand
  navy: "#0F1A2E",
  navyMid: "#1A2B45",
  navyLight: "#243B5A",
  orange: "#E85D04",
  orangeLight: "#F97316",
  orangeMuted: "#7C3A0A",

  // Neutrals
  white: "#FFFFFF",
  offWhite: "#F8F9FA",
  gray50: "#F1F3F5",
  gray100: "#E9ECEF",
  gray200: "#DEE2E6",
  gray300: "#CED4DA",
  gray400: "#ADB5BD",
  gray500: "#868E96",
  gray600: "#495057",
  gray700: "#343A40",
  gray800: "#212529",
  gray900: "#121416",

  // Status
  green: "#2F9E44",
  greenLight: "#40C057",
  greenBg: "#EBFBEE",
  amber: "#E67700",
  amberLight: "#FFA94D",
  amberBg: "#FFF3BF",
  red: "#C92A2A",
  redLight: "#FA5252",
  redBg: "#FFE3E3",
  blue: "#1971C2",
  blueLight: "#339AF0",
  blueBg: "#DBE4FF",
  violet: "#6741D9",
  violetBg: "#E5DBFF",
};

export const Colors = {
  light: {
    // Backgrounds
    background: palette.offWhite,
    backgroundCard: palette.white,
    backgroundSecondary: palette.gray50,
    backgroundDark: palette.navy,

    // Text
    text: palette.navy,
    textSecondary: palette.gray600,
    textMuted: palette.gray400,
    textInverse: palette.white,

    // Brand
    primary: palette.navy,
    primaryMid: palette.navyMid,
    accent: palette.orange,
    accentLight: palette.orangeLight,

    // Borders
    border: palette.gray200,
    borderStrong: palette.gray300,

    // Status colors
    success: palette.green,
    successLight: palette.greenLight,
    successBg: palette.greenBg,
    warning: palette.amber,
    warningLight: palette.amberLight,
    warningBg: palette.amberBg,
    error: palette.red,
    errorLight: palette.redLight,
    errorBg: palette.redBg,
    info: palette.blue,
    infoLight: palette.blueLight,
    infoBg: palette.blueBg,

    // Additional brand refs
    navy: palette.navy,
    navyMid: palette.navyMid,
    navyLight: palette.navyLight,
    violet: palette.violet,
    violetBg: palette.violetBg,

    // Tab bar
    tint: palette.orange,
    tabIconDefault: palette.gray400,
    tabIconSelected: palette.orange,
    tabBackground: palette.white,
  },
};

// Status chip configurations
export const STATUS_PATIO = {
  planificado: { label: "Planificado", color: "#1971C2", bg: "#DBE4FF" },
  en_ejecucion: { label: "En Ejecución", color: "#E67700", bg: "#FFF3BF" },
  en_revision: { label: "En Revisión", color: "#6741D9", bg: "#E5DBFF" },
  observado: { label: "Observado", color: "#C92A2A", bg: "#FFE3E3" },
  entrega_parcial: { label: "Entrega Parcial", color: "#0C8599", bg: "#C5F6FA" },
  entregado: { label: "Entregado", color: "#2F9E44", bg: "#EBFBEE" },
  cerrado: { label: "Cerrado", color: "#495057", bg: "#F1F3F5" },
} as const;

export const STATUS_TASK = {
  pendiente: { label: "Pendiente", color: "#1971C2", bg: "#DBE4FF" },
  en_progreso: { label: "En Progreso", color: "#E67700", bg: "#FFF3BF" },
  bloqueada: { label: "Bloqueada", color: "#C92A2A", bg: "#FFE3E3" },
  completada: { label: "Completada", color: "#2F9E44", bg: "#EBFBEE" },
  en_revision: { label: "En Revisión", color: "#6741D9", bg: "#E5DBFF" },
  aprobada: { label: "Aprobada", color: "#2F9E44", bg: "#EBFBEE" },
  rechazada: { label: "Rechazada", color: "#C92A2A", bg: "#FFE3E3" },
} as const;

export const PRIORITY_TASK = {
  baja: { label: "Baja", color: "#868E96", bg: "#F1F3F5" },
  media: { label: "Media", color: "#1971C2", bg: "#DBE4FF" },
  alta: { label: "Alta", color: "#E67700", bg: "#FFF3BF" },
  critica: { label: "Crítica", color: "#C92A2A", bg: "#FFE3E3" },
} as const;

export const STATUS_CHECKLIST = {
  cumple: { label: "Cumple", color: "#2F9E44", bg: "#EBFBEE" },
  no_cumple: { label: "No Cumple", color: "#C92A2A", bg: "#FFE3E3" },
  no_aplica: { label: "No Aplica", color: "#868E96", bg: "#F1F3F5" },
  pendiente: { label: "Pendiente", color: "#1971C2", bg: "#DBE4FF" },
} as const;

export default Colors;
