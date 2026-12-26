/** Claves fijas de los catálogos que vienen con la app. */
export const BUILTIN_KEYS = {
  treatments: 'treatments',
  devices: 'devices',
  products: 'products',
  skinTypes: 'skinTypes',
} as const;

/** Campo extra que pueden tener los ítems de un catálogo (ej: "Marca" en líquidos). */
export interface ExtraFieldDef {
  key: string;
  label: string;
}

/** Un catálogo es una lista configurable (tratamientos, aparatología, zonas, etc.). */
export interface Catalog {
  id?: number;
  /** Identificador estable. Los predefinidos usan BUILTIN_KEYS; los personalizados "custom-…". */
  key: string;
  /** Nombre de la lista, ej: "Tratamientos". */
  name: string;
  /** Cómo se llama el campo en el formulario de sesión, ej: "Tratamientos realizados". */
  sessionLabel: string;
  description?: string;
  builtIn: boolean;
  /** ¿Se puede elegir más de un ítem en la sesión? */
  allowMultiple: boolean;
  /** ¿Cada ítem elegido puede llevar un detalle (ej: concentración, cantidad)? */
  allowDetail: boolean;
  /** ¿Se anota cuánto se cobró por cada opción elegida en la sesión? */
  allowPrice: boolean;
  /** ¿Aparece como campo en el formulario de sesión? (Tipos de piel no). */
  showInSession: boolean;
  /** Campos extra de cada ítem. */
  extraFields: ExtraFieldDef[];
  /** Emoji que identifica la lista. */
  icon: string;
  order: number;
  createdAt: string;
  sample?: boolean;
}

export interface CatalogItem {
  id?: number;
  catalogId: number;
  name: string;
  description?: string;
  extra?: Record<string, string>;
  active: boolean;
  createdAt: string;
  sample?: boolean;
}

export type YesNoValue = '' | 'si' | 'no';
export type GenderValue = '' | 'femenino' | 'masculino' | 'otro';
export type FitzpatrickValue = '' | 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

/** Análisis facial de la ficha inicial: opciones marcadas en cada grupo ("ninguno" si no hay hallazgos). */
export interface FacialAnalysis {
  capilares: string[];
  sebaceas: string[];
  pigmentacion: string[];
  lineas: string[];
}

export type CustomFieldValue = string | number | boolean;

export interface Client {
  id?: number;
  /* Datos personales */
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  /** yyyy-mm-dd */
  birthDate: string;
  gender: GenderValue;
  /** yyyy-mm-dd: último tratamiento estético que se hizo (antes de venir) */
  lastTreatmentDate: string;
  /** true si nunca se hizo un tratamiento */
  noPreviousTreatment: boolean;
  /* Historia clínica y hábitos */
  allergies: string;
  /** true si se respondió que no tiene alergias */
  noAllergies: boolean;
  /** claves de HABITS, o ["ninguno"] */
  habits: string[];
  /** claves de HOME_CARE, o ["ninguno"] */
  homeCare: string[];
  medication: string;
  exercises: YesNoValue;
  exerciseFrequency: string;
  history: string;
  /* Piel */
  skinTypeId: number | null;
  fitzpatrick: FitzpatrickValue;
  facial: FacialAnalysis;
  /** claves de CONDITIONS, o ["ninguno"] */
  conditions: string[];
  /* Otros */
  notes: string;
  customFields: Record<string, CustomFieldValue>;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export type ClientFieldType = 'text' | 'longtext' | 'yesno' | 'number' | 'date';

/** Campo personalizado de la ficha de clienta, definido por la usuaria. */
export interface ClientField {
  id?: number;
  label: string;
  type: ClientFieldType;
  order: number;
  createdAt: string;
}

export interface SessionSelection {
  itemId: number;
  detail?: string;
  /** Lo que se le cobró a esta clienta por esta opción en esta sesión (no hay precios fijos). */
  price?: number | null;
}

/** Selecciones de la sesión, agrupadas por id de catálogo (como string). */
export type Selections = Record<string, SessionSelection[]>;

export interface Session {
  id?: number;
  clientId: number;
  /** yyyy-mm-dd */
  date: string;
  /** HH:mm (opcional) */
  time: string;
  selections: Selections;
  homeRecommendations: string;
  observations: string;
  /** yyyy-mm-dd (opcional) */
  nextSessionDate: string;
  /** Total de la sesión: suma de los montos de cada opción + otros cobros. */
  price: number | null;
  /** Otro cobro que no corresponde a una opción de las listas (o el total de sesiones viejas sin detalle). */
  extraCharge: number | null;
  extraChargeNote: string;
  paid: boolean;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export type PhotoKind = 'antes' | 'despues' | 'otra';

export interface Photo {
  id?: number;
  sessionId: number;
  clientId: number;
  kind: PhotoKind;
  /** Imagen comprimida en formato data URL (JPEG). */
  dataUrl: string;
  createdAt: string;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

/* ------------------------------ Economía ------------------------------ */

/** Tipo de movimiento de dinero cargado a mano (los ingresos de las sesiones se toman solos). */
export type MoneyKind = 'ingreso' | 'gasto' | 'inversion';

/** Concepto para clasificar ingresos, gastos o inversiones (la usuaria puede agregar los suyos). */
export interface MoneyConcept {
  id?: number;
  kind: MoneyKind;
  name: string;
  active: boolean;
  order: number;
  createdAt: string;
  sample?: boolean;
}

/** Ingreso que no vino de una sesión (ej: venta de cremas) o egreso (gasto o inversión). */
export interface MoneyMovement {
  id?: number;
  kind: MoneyKind;
  /** yyyy-mm-dd */
  date: string;
  conceptId: number;
  amount: number;
  description: string;
  /** Producto vendido o comprado (de la lista «Líquidos y productos»), opcional. */
  productId: number | null;
  quantity: number | null;
  /** Clienta (para ventas), opcional. */
  clientId: number | null;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export interface AppSettings {
  businessName: string;
  inactiveDays: number;
  lastBackupAt: string | null;
  /** Cuántos días antes avisar de un cumpleaños (en el panel y en el calendario del celular). */
  birthdayDaysBefore: number;
  /** Fecha y hora en que se descargó por última vez el calendario de cumpleaños. */
  birthdayCalendarAt: string | null;
  /** Clientas incluidas en ese calendario («id:aaaa-mm-dd» separados por coma), para avisar si hay nuevas. */
  birthdayCalendarKey: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  businessName: 'Mi Cabina',
  inactiveDays: 60,
  lastBackupAt: null,
  birthdayDaysBefore: 3,
  birthdayCalendarAt: null,
  birthdayCalendarKey: '',
};
