"use client";

/* eslint-disable @next/next/no-img-element */

import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  clearStoredImages,
  deleteStoredImage,
  hydrateSnapshot,
  MAX_IMPORT_BYTES,
  MAX_JOURNAL_ENTRIES,
  MAX_PLANTS,
  MAX_TASKS,
  prepareSnapshot,
  PREVIOUS_STORAGE_BACKUP_KEY,
  PREVIOUS_STORAGE_KEY,
  STORAGE_BACKUP_KEY,
  STORAGE_KEY,
  STORAGE_VERSION,
  type LocalSnapshot,
} from "./local-store";
import {
  curatedPlantCatalog,
  findCuratedPlantProfile,
  getPlantProfile,
  type PlantCategory,
  type PlantLight,
  type PlantProfile,
} from "./plant-profiles";

type Section =
  | "overview"
  | "plants"
  | "calendar"
  | "weather"
  | "check"
  | "advice"
  | "journal"
  | "settings";
type Category = PlantCategory;
type Light = PlantLight;
type TaskType = "water" | "fertilize" | "inspect" | "light";
type Theme = "light" | "dark";
type AdviceTab = "companions" | "rain" | "insects" | "growth" | "methods";
type JournalKind = "moment" | "diagnosis";
type JournalFilter = "all" | "diagnosis" | "moments";
type LegalView = "privacy" | "imprint" | "feedback" | null;

type Plant = {
  id: string;
  name: string;
  category: Category;
  place: string;
  light: Light;
  waterInterval: number;
  fertilizerInterval: number;
  nextWaterAt: string;
  nextFertilizeAt: string;
  addedAt: string;
  notes: string;
  image: string;
  tone: string;
};
type CareTask = {
  id: string;
  plantId: string;
  plant: string;
  action: string;
  type: TaskType;
  dueAt: string;
  recurring: boolean;
  done: boolean;
  completedAt?: string;
  sourceEntryId?: string;
};
type JournalEntry = {
  id: string;
  date: string;
  createdAt: string;
  title: string;
  note: string;
  plant: string;
  plantId?: string;
  image?: string;
  kind: JournalKind;
  symptoms?: string[];
  diagnosis?: string;
  mediaType?: "photo" | "video";
  followUpAt?: string;
};
type Weather = {
  locationName: string;
  timezone: string;
  updatedAt?: string;
  current: {
    temperature: number;
    humidity: number;
    wind: number;
    code: number;
  };
  daily: Array<{
    date: string;
    min: number;
    max: number;
    precipitation: number;
    code: number;
  }>;
};
type IconName =
  | "home"
  | "plant"
  | "journal"
  | "settings"
  | "camera"
  | "plus"
  | "water"
  | "sun"
  | "leaf"
  | "search"
  | "chevron"
  | "check"
  | "calendar"
  | "sparkle"
  | "book"
  | "bell"
  | "arrow"
  | "close"
  | "filter"
  | "more"
  | "cloud"
  | "snow"
  | "droplet"
  | "clipboard"
  | "upload"
  | "download"
  | "location"
  | "install"
  | "refresh"
  | "shield"
  | "user"
  | "thermometer"
  | "video";

const DAY = 86_400_000;
const MAX_VIDEO_SECONDS = 10;
const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
const MAX_VIDEO_FRAMES = 6;
const MAX_VIDEO_FRAME_CHARS = 720_000;
const categories: Array<"Alle" | Category> = [
  "Alle",
  "Gemüse",
  "Obst",
  "Kräuter",
  "Zimmerpflanze",
  "Zierpflanze",
];
const lights: Light[] = [
  "Viel Sonne",
  "Hell",
  "Indirekt",
  "Halbschatten",
  "Schatten",
];
const symptoms = [
  "Gelbe Blätter",
  "Hängende Blätter",
  "Trockene Spitzen",
  "Flecken",
  "Klebrige Stellen",
  "Kleine Schädlinge",
];
const plantCatalog = curatedPlantCatalog;
const nav: Array<{ id: Section; label: string; icon: IconName }> = [
  { id: "overview", label: "Übersicht", icon: "home" },
  { id: "plants", label: "Pflanzen", icon: "plant" },
  { id: "calendar", label: "Kalender", icon: "calendar" },
  { id: "weather", label: "Wetter", icon: "cloud" },
  { id: "check", label: "Foto-KI", icon: "clipboard" },
  { id: "advice", label: "Tipps", icon: "book" },
  { id: "journal", label: "Journal", icon: "journal" },
];

const companionPairs = [
  {
    plant: "Tomate",
    good: ["Basilikum", "Karotte", "Petersilie"],
    avoid: ["Fenchel", "Kartoffel"],
    benefit:
      "Basilikum lockert die Mischkultur auf und zieht viele Bestäuber an. Karotten nutzen den Raum im Boden.",
    caution:
      "Kartoffeln und Tomaten können ähnliche Krankheiten fördern. Fenchel hemmt bei vielen Pflanzen das Wachstum.",
  },
  {
    plant: "Möhre",
    good: ["Zwiebel", "Lauch", "Salat"],
    avoid: ["Dill in großer Menge"],
    benefit:
      "Zwiebelgewächse können durch ihren Geruch Möhrenfliegen irritieren; Salat nutzt die Fläche früh.",
    caution:
      "Zu dichter Dillbestand nimmt Licht und Platz. Ausreichend Abstand und lockere Erde bleiben wichtiger.",
  },
  {
    plant: "Basilikum",
    good: ["Tomate", "Paprika", "Salat"],
    avoid: ["Stark wuchernde Minze"],
    benefit:
      "Basilikum passt in warme Mischkulturen und bedeckt den Boden etwas, ohne die Tomate zu überwuchern.",
    caution:
      "Minze besser im eigenen Topf halten, da sie sich schnell ausbreitet und andere Pflanzen verdrängt.",
  },
  {
    plant: "Salat",
    good: ["Radieschen", "Erdbeere", "Gurke"],
    avoid: ["Sellerie bei wenig Platz"],
    benefit:
      "Radieschen und Salat wachsen schnell und können Lücken füllen, bevor größere Pflanzen Raum brauchen.",
    caution:
      "Bei engem Stand steigt die Feuchte im Blattwerk. Regelmäßig auslichten und morgens gießen.",
  },
];

const adviceContent: Record<
  Exclude<AdviceTab, "companions">,
  {
    eyebrow: string;
    title: string;
    intro: string;
    cards: Array<{ title: string; text: string; tag: string; icon: IconName }>;
  }
> = {
  rain: {
    eyebrow: "NACH DEM REGEN",
    title: "Regen ist Hilfe – aber kein Pflegeplan",
    intro:
      "Prüfe nach starken Schauern Erde, Topf und Blätter. So vermeidest du gleichzeitig Trockenstress und Staunässe.",
    cards: [
      {
        title: "Gießen pausieren, Erde prüfen",
        text: "Im Beet genügt meist eine Fingerprobe. Töpfe können trotz nasser Oberfläche unten trocken bleiben oder Wasser stauen.",
        tag: "Wasser",
        icon: "water",
      },
      {
        title: "Blätter abtrocknen lassen",
        text: "Gute Luftzirkulation hilft gegen Pilzdruck. Dichte Blätter vorsichtig auslichten und Pflanzen nicht direkt nach dem Regen eng zusammenstellen.",
        tag: "Luft",
        icon: "cloud",
      },
      {
        title: "Nährstoffe nicht sofort nachlegen",
        text: "Warte, bis die Erde wieder abgetrocknet ist. Bei Starkregen können Nährstoffe ausgewaschen worden sein; dünge aber nicht auf völlig nassem Boden.",
        tag: "Boden",
        icon: "leaf",
      },
      {
        title: "Topfuntersetzer leeren",
        text: "Stehendes Wasser im Untersetzer nach einigen Stunden wegschütten. Das schützt Wurzeln vor Sauerstoffmangel.",
        tag: "Zimmerpflanzen",
        icon: "droplet",
      },
    ],
  },
  insects: {
    eyebrow: "INSEKTEN & SCHÄDLINGE",
    title: "Erst beobachten, dann handeln",
    intro:
      "Nicht jedes Insekt ist ein Schädling. Kontrolliere Blattunterseiten und den Neuaustrieb, bevor du etwas behandelst.",
    cards: [
      {
        title: "Blattläuse",
        text: "Befallene Triebe abduschen, stark befallene Spitzen entfernen und Marienkäfer sowie Florfliegen schonen.",
        tag: "Sanft starten",
        icon: "leaf",
      },
      {
        title: "Trauermücken",
        text: "Weniger häufig gießen, obere Erdschicht abtrocknen lassen und gelbe Leimtafeln nur als Beobachtung nutzen.",
        tag: "Zimmerpflanzen",
        icon: "clipboard",
      },
      {
        title: "Spinnmilben",
        text: "Trockene, warme Luft vermeiden. Pflanze isolieren, Blätter abduschen und Luftfeuchte vorsichtig erhöhen.",
        tag: "Blätter",
        icon: "droplet",
      },
      {
        title: "Nützlinge schützen",
        text: "Blühende Pflanzen, kleine Wasserstellen und Rückzugsräume helfen. Breite Spritzmittel treffen oft auch Bestäuber.",
        tag: "Gartenökologie",
        icon: "shield",
      },
    ],
  },
  growth: {
    eyebrow: "WACHSTUM FÖRDERN",
    title: "Gesundes Wachstum beginnt mit Konstanz",
    intro:
      "Mehr Dünger bedeutet nicht automatisch mehr Wachstum. Entscheidend sind Licht, Wurzeln, Wasser und ein passender Rhythmus.",
    cards: [
      {
        title: "Licht passend machen",
        text: "Drehe Topfpflanzen regelmäßig. Bei langen, dünnen Trieben fehlt oft Licht – nicht zuerst Dünger.",
        tag: "Licht",
        icon: "sun",
      },
      {
        title: "Wurzeln atmen lassen",
        text: "Lockere, durchlässige Erde und ein Abflussloch sind wichtiger als ein größerer Topf auf Verdacht.",
        tag: "Wurzeln",
        icon: "plant",
      },
      {
        title: "Richtig düngen",
        text: "In der Wachstumszeit schwach und regelmäßig nach Etikett düngen. Geschwächte oder frisch umgetopfte Pflanzen erst stabilisieren.",
        tag: "Nährstoffe",
        icon: "sparkle",
      },
      {
        title: "Wachstum dokumentieren",
        text: "Ein Foto pro Woche aus ähnlicher Perspektive zeigt Veränderungen besser als tägliches Nachsehen.",
        tag: "Journal",
        icon: "camera",
      },
    ],
  },
  methods: {
    eyebrow: "NATÜRLICH ODER CHEMISCH",
    title: "Mittel bewusst und sicher einsetzen",
    intro:
      "Beginne möglichst mit Vorbeugung und mechanischen Maßnahmen. Wenn ein Mittel nötig ist, zählt immer die aktuelle Zulassung und das Etikett.",
    cards: [
      {
        title: "Natürliche Methoden",
        text: "Pro: meist schonender für Nützlinge und das Umfeld, oft günstig und gut zur Vorbeugung. Contra: wirken nicht immer sofort und brauchen Wiederholung.",
        tag: "Pro & Contra",
        icon: "leaf",
      },
      {
        title: "Chemische Mittel",
        text: "Pro: können bei starkem, eindeutigem Befall schnell helfen. Contra: Risiko für Nützlinge, Rückstände, Resistenz und Fehlanwendung – nur zugelassene Mittel exakt nach Etikett.",
        tag: "Pro & Contra",
        icon: "shield",
      },
      {
        title: "Vorher dokumentieren",
        text: "Foto, Pflanze und sichtbares Symptom notieren. Das verhindert, dass ein falsches Mittel gegen die falsche Ursache eingesetzt wird.",
        tag: "Sicherheit",
        icon: "clipboard",
      },
      {
        title: "Kinder und Haustiere",
        text: "Mittel immer sicher verschlossen lagern, Schutzhinweise beachten und behandelte Flächen erst nach der angegebenen Wartezeit nutzen.",
        tag: "Verantwortung",
        icon: "user",
      },
    ],
  },
};

const iso = (offset = 0) => {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString();
};
const addDays = (value: string, amount: number) => {
  const d = new Date(value);
  d.setDate(d.getDate() + amount);
  return d.toISOString();
};
const keyOf = (value: string | Date) => {
  const d = typeof value === "string" ? new Date(value) : value;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const plantNameKey = (value: string) => value.trim().toLocaleLowerCase("de-DE");
const germanDate = (value: string) =>
  new Intl.DateTimeFormat("de-DE", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
const todayText = () =>
  new Intl.DateTimeFormat("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
function relative(value: string) {
  const a = new Date();
  const b = new Date(value);
  const start = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const end = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  const days = Math.round((end - start) / DAY);
  return days < 0
    ? "Überfällig"
    : days === 0
      ? "Heute"
      : days === 1
        ? "Morgen"
        : days < 7
          ? `In ${days} Tagen`
          : new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "short" })
              .format(b)
              .replace(".", "");
}
function formatVideoDuration(value: number) {
  const seconds = Math.max(0, Math.round(value));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function category(value: unknown): Category {
  return categories.slice(1).includes(value as Category)
    ? (value as Category)
    : "Zimmerpflanze";
}
function light(value: unknown): Light {
  return lights.includes(value as Light) ? (value as Light) : "Hell";
}
function tone(value: Category) {
  return value === "Gemüse"
    ? "tomato"
    : value === "Obst"
      ? "orange"
      : value === "Kräuter"
        ? "herb"
        : value === "Zierpflanze"
          ? "lavender"
          : "sage";
}
function waterDefault(value: Category) {
  return value === "Zimmerpflanze"
    ? 7
    : value === "Obst" || value === "Zierpflanze"
      ? 4
      : 2;
}
function fertilizerDefault(value: Category) {
  return value === "Zimmerpflanze" || value === "Zierpflanze"
    ? 30
    : value === "Kräuter"
      ? 21
      : 14;
}
function plantFrom(raw: unknown, index = 0): Plant {
  const x = (raw ?? {}) as Record<string, unknown>;
  const c = category(x.category);
  const name =
    typeof x.name === "string" && x.name.trim()
      ? x.name.trim()
      : `Pflanze ${index + 1}`;
  const legacy = String(x.nextWater ?? x.water ?? "Heute");
  const offset = legacy.includes("Morgen")
    ? 1
    : legacy.includes("2")
      ? 2
      : legacy.includes("3")
        ? 3
        : 0;
  return {
    id:
      typeof x.id === "string"
        ? x.id
        : `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index}`,
    name,
    category: c,
    place: typeof x.place === "string" && x.place ? x.place : "Mein Garten",
    light: light(x.light),
    waterInterval: Math.max(1, Number(x.waterInterval) || waterDefault(c)),
    fertilizerInterval: Math.max(
      7,
      Number(x.fertilizerInterval) || fertilizerDefault(c),
    ),
    nextWaterAt:
      typeof x.nextWaterAt === "string" ? x.nextWaterAt : iso(offset),
    nextFertilizeAt:
      typeof x.nextFertilizeAt === "string"
        ? x.nextFertilizeAt
        : iso(fertilizerDefault(c)),
    addedAt: typeof x.addedAt === "string" ? x.addedAt : iso(-14),
    notes: typeof x.notes === "string" ? x.notes : "",
    image:
      typeof x.image === "string" && x.image
        ? x.image
        : "/assets/hero-monstera.png",
    tone: typeof x.tone === "string" ? x.tone : tone(c),
  };
}
function taskAction(type: TaskType) {
  return type === "water"
    ? "Wasser geben"
    : type === "fertilize"
      ? "Düngen"
      : type === "light"
        ? "Zum Licht drehen"
        : "Blätter prüfen";
}
function taskIcon(type: TaskType): IconName {
  return type === "water"
    ? "water"
    : type === "fertilize"
      ? "leaf"
      : type === "light"
        ? "sun"
        : "clipboard";
}
function recurringTask(
  p: Plant,
  type: "water" | "fertilize",
  due?: string,
): CareTask {
  const date = due ?? (type === "water" ? p.nextWaterAt : p.nextFertilizeAt);
  return {
    id: `${p.id}-${type}-${date}`,
    plantId: p.id,
    plant: p.name,
    action: taskAction(type),
    type,
    dueAt: date,
    recurring: true,
    done: false,
  };
}
function taskFrom(raw: unknown, plants: Plant[], index: number): CareTask {
  const x = (raw ?? {}) as Record<string, unknown>;
  const p = plants.find(
    (item) => item.id === x.plantId || item.name === x.plant,
  );
  const t = ["water", "fertilize", "inspect", "light"].includes(String(x.type))
    ? (String(x.type) as TaskType)
    : "inspect";
  return {
    id: typeof x.id === "string" ? x.id : `task-${index}`,
    plantId: typeof x.plantId === "string" ? x.plantId : (p?.id ?? ""),
    plant: p?.name ?? (typeof x.plant === "string" ? x.plant : "Mein Garten"),
    action: typeof x.action === "string" ? x.action : taskAction(t),
    type: t,
    dueAt: typeof x.dueAt === "string" ? x.dueAt : iso(),
    recurring: Boolean(x.recurring),
    done: Boolean(x.done),
    completedAt: typeof x.completedAt === "string" ? x.completedAt : undefined,
    sourceEntryId:
      typeof x.sourceEntryId === "string"
        ? clipped(x.sourceEntryId, 120)
        : undefined,
  };
}
function syncTasks(plants: Plant[], tasks: CareTask[]) {
  const ids = new Set(plants.map((p) => p.id));
  const next = tasks
    .filter((t) => !t.plantId || ids.has(t.plantId))
    .map((t) => ({
      ...t,
      plant: plants.find((p) => p.id === t.plantId)?.name ?? t.plant,
    }));
  plants.forEach((p) =>
    (["water", "fertilize"] as const).forEach((type) => {
      if (!next.some((t) => t.plantId === p.id && t.type === type && !t.done))
        next.push(recurringTask(p, type));
    }),
  );
  return next;
}

function clipped(value: unknown, maxLength: number, fallback = "") {
  return typeof value === "string"
    ? value
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength) || fallback
    : fallback;
}

function safeImage(value: unknown, fallback = "") {
  if (typeof value !== "string" || value.length > 5_200_000) return fallback;
  return value.startsWith("/assets/") ||
    value.startsWith("idb:") ||
    value.startsWith("data:image/")
    ? value
    : fallback;
}

function sanitizePlant(value: Plant, index: number) {
  return {
    ...value,
    id: clipped(value.id, 120, `plant-${index}`),
    name: clipped(value.name, 120, `Pflanze ${index + 1}`),
    place: clipped(value.place, 120, "Mein Garten"),
    notes: clipped(value.notes, 2_000),
    image: safeImage(value.image, "/assets/hero-monstera.png"),
  };
}

function journalFrom(raw: unknown, index: number): JournalEntry {
  const x = (raw ?? {}) as Record<string, unknown>;
  const createdAt =
    typeof x.createdAt === "string" && !Number.isNaN(Date.parse(x.createdAt))
      ? x.createdAt
      : new Date().toISOString();
  const kind: JournalKind =
    x.kind === "diagnosis" || typeof x.diagnosis === "string"
      ? "diagnosis"
      : "moment";
  const selected = Array.isArray(x.symptoms)
    ? x.symptoms
        .map((value) => clipped(value, 80))
        .filter((value) => symptoms.includes(value))
        .slice(0, symptoms.length)
    : [];
  const followUpAt =
    typeof x.followUpAt === "string" && !Number.isNaN(Date.parse(x.followUpAt))
      ? x.followUpAt
      : undefined;
  return {
    id: clipped(x.id, 120, `journal-${index}`),
    date: clipped(x.date, 80, germanDate(createdAt)),
    createdAt,
    title: clipped(
      x.title,
      140,
      kind === "diagnosis" ? "Pflanzen-Check" : "Kleiner Gartenmoment",
    ),
    note: clipped(
      x.note,
      4_000,
      kind === "diagnosis"
        ? "Keine eigene Notiz ergänzt."
        : "Heute habe ich meinen Pflanzen etwas Zeit geschenkt.",
    ),
    plant: clipped(x.plant, 120, "Mein Garten"),
    plantId:
      typeof x.plantId === "string" ? clipped(x.plantId, 120) : undefined,
    image: safeImage(x.image) || undefined,
    kind,
    symptoms: selected.length ? selected : undefined,
    diagnosis:
      kind === "diagnosis" ? clipped(x.diagnosis, 12_000) || undefined : undefined,
    mediaType:
      x.mediaType === "video"
        ? "video"
        : x.mediaType === "photo"
          ? "photo"
          : undefined,
    followUpAt,
  };
}

function weatherFrom(raw: unknown): Weather | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const current = value.current;
  const daily = value.daily;
  if (
    !current ||
    typeof current !== "object" ||
    !daily ||
    typeof daily !== "object"
  )
    return null;
  const currentValue = current as Record<string, unknown>;
  const dailyValue = daily as Record<string, unknown>;
  const currentNumbers = [
    currentValue.temperature,
    currentValue.humidity,
    currentValue.wind,
    currentValue.code,
  ];
  if (
    currentNumbers.some(
      (item) => typeof item !== "number" || !Number.isFinite(item),
    )
  )
    return null;
  if (!Array.isArray(dailyValue.time)) return null;
  const min = Array.isArray(dailyValue.min)
    ? dailyValue.min
    : Array.isArray(dailyValue.temperature_2m_min)
      ? dailyValue.temperature_2m_min
      : [];
  const max = Array.isArray(dailyValue.max)
    ? dailyValue.max
    : Array.isArray(dailyValue.temperature_2m_max)
      ? dailyValue.temperature_2m_max
      : [];
  const precipitation = Array.isArray(dailyValue.precipitation)
    ? dailyValue.precipitation
    : Array.isArray(dailyValue.precipitation_probability_max)
      ? dailyValue.precipitation_probability_max
      : [];
  const codes = Array.isArray(dailyValue.code)
    ? dailyValue.code
    : Array.isArray(dailyValue.weather_code)
      ? dailyValue.weather_code
      : [];
  const entries = dailyValue.time
    .slice(0, 7)
    .map((date, index) => {
      if (typeof date !== "string" || !date || Number.isNaN(Date.parse(date)))
        return null;
      const numbers = [
        min[index],
        max[index],
        precipitation[index],
        codes[index],
      ];
      if (
        numbers.some(
          (item) => typeof item !== "number" || !Number.isFinite(item),
        )
      )
        return null;
      return {
        date,
        min: min[index] as number,
        max: max[index] as number,
        precipitation: precipitation[index] as number,
        code: codes[index] as number,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  if (!entries.length) return null;
  const updatedAt =
    typeof value.updatedAt === "string" &&
    !Number.isNaN(Date.parse(value.updatedAt))
      ? value.updatedAt
      : undefined;
  return {
    locationName: clipped(value.locationName, 120, "Unbekannter Ort"),
    timezone: clipped(value.timezone, 120, "Lokale Zeit"),
    ...(updatedAt ? { updatedAt } : {}),
    current: {
      temperature: currentValue.temperature as number,
      humidity: currentValue.humidity as number,
      wind: currentValue.wind as number,
      code: currentValue.code as number,
    },
    daily: entries,
  };
}

function snapshotFromValues(raw: Record<string, unknown>): LocalSnapshot {
  const hasPlants = Array.isArray(raw.plants);
  const rawPlants = hasPlants ? (raw.plants as unknown[]) : [];
  const plants = (hasPlants ? rawPlants : defaultPlants())
    .slice(0, MAX_PLANTS)
    .map((value, index) => sanitizePlant(plantFrom(value, index), index));
  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : [];
  const tasks = syncTasks(
    plants,
    rawTasks
      .slice(0, MAX_TASKS)
      .map((value, index) => taskFrom(value, plants, index)),
  ).slice(0, MAX_TASKS);
  const rawJournal = Array.isArray(raw.journal) ? raw.journal : [];
  const journal = rawJournal.slice(0, MAX_JOURNAL_ENTRIES).map(journalFrom);
  return {
    version: typeof raw.version === "number" ? raw.version : STORAGE_VERSION,
    savedAt:
      typeof raw.savedAt === "string" ? raw.savedAt : new Date().toISOString(),
    plants,
    tasks,
    journal,
    notifications:
      typeof raw.notifications === "boolean" ? raw.notifications : true,
    location: clipped(raw.location, 120, "Wiesbaden"),
    theme: raw.theme === "dark" ? "dark" : "light",
    weather: weatherFrom(raw.weather),
  };
}

function readStoredSnapshot() {
  const candidates = [
    localStorage.getItem(STORAGE_KEY),
    localStorage.getItem(STORAGE_BACKUP_KEY),
    localStorage.getItem(PREVIOUS_STORAGE_KEY),
    localStorage.getItem(PREVIOUS_STORAGE_BACKUP_KEY),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>;
      if (parsed && typeof parsed === "object")
        return snapshotFromValues(parsed);
    } catch {
      // Try the next snapshot or legacy store when one local copy is damaged.
    }
  }
  const legacyKeys = [
    "garden-companion-plants",
    "garden-companion-tasks",
    "garden-companion-journal",
    "garden-companion-notifications",
    "garden-companion-location",
    "garden-companion-theme",
    "garden-companion-weather",
  ];
  const hasLegacyData = legacyKeys.some(
    (key) => localStorage.getItem(key) !== null,
  );
  if (!hasLegacyData)
    return snapshotFromValues({
      version: STORAGE_VERSION,
      savedAt: new Date().toISOString(),
      plants: defaultPlants(),
      tasks: [],
      journal: defaultJournalEntries(),
      notifications: true,
      location: "Wiesbaden",
      theme: "light",
      weather: null,
    });

  const legacyRaw: Record<string, unknown> = {
    plants: safeParse(localStorage.getItem("garden-companion-plants"), []),
    tasks: safeParse(localStorage.getItem("garden-companion-tasks"), []),
    journal: safeParse(localStorage.getItem("garden-companion-journal"), []),
    notifications:
      localStorage.getItem("garden-companion-notifications") !== "false",
    location: localStorage.getItem("garden-companion-location") || "Wiesbaden",
    theme: localStorage.getItem("garden-companion-theme") || "light",
    weather: safeParse(localStorage.getItem("garden-companion-weather"), null),
  };
  return snapshotFromValues(legacyRaw);
}

function safeParse(value: string | null, fallback: unknown) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function fetchJson<T>(url: string, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error("Antwort nicht verfügbar");
    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

function Icon({
  name,
  size = 20,
  strokeWidth = 1.8,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  const s: Record<IconName, ReactNode> = {
    home: (
      <>
        <path d="m3 10 9-7 9 7M5 9.5V21h14V9.5M9 21v-6h6v6" />
      </>
    ),
    plant: (
      <>
        <path d="M12 21V9M12 13c-4.5 0-7-2.5-7-7 4.5 0 7 2.5 7 7ZM12 10c0-4.1 2.1-6.5 6.5-6.5 0 4.2-2.3 6.5-6.5 6.5ZM7 21h10" />
      </>
    ),
    journal: (
      <>
        <path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v17H7.5A2.5 2.5 0 0 0 5 21.5ZM5 4.5v17M9 7h7M9 11h7" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19 15a2 2 0 0 0 0 2l-1.5 1.5a2 2 0 0 0-2 0 2 2 0 0 0-1 1.7h-2a2 2 0 0 0-1-1.7 2 2 0 0 0-2 0L8 17a2 2 0 0 0 0-2 2 2 0 0 0-1.7-1v-2A2 2 0 0 0 8 11L9.5 9.5a2 2 0 0 0 0-2L11 6a2 2 0 0 0 2 0 2 2 0 0 0 1-1.7h2a2 2 0 0 0 1 1.7 2 2 0 0 0 2 0l1.5 1.5a2 2 0 0 0 0 2 2 2 0 0 0 1.7 1v2A2 2 0 0 0 19 15Z" />
      </>
    ),
    camera: (
      <>
        <path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    water: (
      <path d="M12 3.5S6.5 10 6.5 14a5.5 5.5 0 0 0 11 0C17.5 10 12 3.5 12 3.5Z" />
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="3.5" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>
    ),
    leaf: (
      <>
        <path d="M20.5 3.5C12 3.5 6 6.7 6 12.5c0 3.1 2.4 5 5.2 5 5.8 0 9.3-5.6 9.3-14ZM4 21c2.2-5 5.5-8.1 11-11" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 5 5" />
      </>
    ),
    chevron: <path d="m7 9 5 5 5-5" />,
    check: <path d="m5 12 4.2 4.2L19 6.5" />,
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    sparkle: (
      <>
        <path d="m12 3-1.1 4.2a4 4 0 0 1-2.8 2.8L4 11l4.1 1a4 4 0 0 1 2.8 2.8L12 19l1.1-4.2a4 4 0 0 1 2.8-2.8L20 11l-4.1-1a4 4 0 0 1-2.8-2.8Z" />
      </>
    ),
    book: (
      <>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5ZM4 5.5v16" />
      </>
    ),
    bell: (
      <>
        <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    filter: (
      <>
        <path d="M4 6h16M7 12h10M10 18h4" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" />
      </>
    ),
    cloud: (
      <>
        <path d="M7.5 18.5h9a4 4 0 0 0 .6-7.9A5.5 5.5 0 0 0 6.5 9.2a4.5 4.5 0 0 0 1 9.3Z" />
      </>
    ),
    snow: (
      <>
        <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M8 5.3l4 2.3 4-2.3M8 18.7l4-2.3 4 2.3" />
      </>
    ),
    droplet: (
      <path d="M12 3S6.5 10 6.5 14a5.5 5.5 0 0 0 11 0C17.5 10 12 3 12 3Z" />
    ),
    clipboard: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4V2h6v2M8 10h8M8 14h6" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
      </>
    ),
    download: (
      <>
        <path d="M12 4v12M7 11l5 5 5-5M5 20h14" />
      </>
    ),
    location: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    install: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 17h8M12 7v6M9 10l3 3 3-3" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 11a8 8 0 0 0-14.7-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.7 4L20 15M20 20v-5h-5" />
      </>
    ),
    shield: (
      <>
        <path d="M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z" />
        <path d="m8.5 12 2.2 2.2 4.8-5" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </>
    ),
    thermometer: (
      <>
        <path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0ZM12 12V5" />
      </>
    ),
    video: (
      <>
        <rect x="3" y="6" width="13" height="12" rx="2" />
        <path d="m16 10 5-3v10l-5-3" />
      </>
    ),
  };
  return <svg {...common}>{s[name]}</svg>;
}
function Logo() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 54 54" fill="none">
        <path
          d="M14 43c3-13 11-25 28-31"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M17 34c-7-1-10-5-11-11 7 0 12 3 13 9M24 24c-6-2-8-6-8-12 7 1 10 5 10 11M31 17c-1-6 2-10 7-13 2 6-.2 11-6 14M25 29c6-1 10 1 13 6-6 2-11-.1-14-5"
          fill="currentColor"
          opacity=".82"
        />
        <circle cx="42" cy="8" r="2.4" fill="#df8b38" />
      </svg>
    </span>
  );
}
function ImageCard({
  plant,
  large = false,
}: {
  plant: Plant;
  large?: boolean;
}) {
  return (
    <div
      className={`plant-image plant-image-${plant.tone} ${large ? "plant-image-large" : ""}`}
    >
      <img src={plant.image} alt={`${plant.name} in einem Topf`} />
      <span className="image-shine" />
    </div>
  );
}
function defaultPlants(): Plant[] {
  return [
    {
      id: "tomato",
      name: "Kirschtomate",
      category: "Gemüse",
      place: "Balkon",
      light: "Viel Sonne",
      waterInterval: 2,
      fertilizerInterval: 14,
      nextWaterAt: iso(),
      nextFertilizeAt: iso(14),
      addedAt: iso(-30),
      notes: "Die erste Blüte ist da.",
      image: "/assets/tomato.png",
      tone: "tomato",
    },
    {
      id: "monstera",
      name: "Monstera",
      category: "Zimmerpflanze",
      place: "Wohnzimmer",
      light: "Indirekt",
      waterInterval: 7,
      fertilizerInterval: 30,
      nextWaterAt: iso(2),
      nextFertilizeAt: iso(21),
      addedAt: iso(-45),
      notes: "Neues Blatt links beobachten.",
      image: "/assets/hero-monstera.png",
      tone: "sage",
    },
    {
      id: "lavender",
      name: "Lavendel",
      category: "Zierpflanze",
      place: "Terrasse",
      light: "Viel Sonne",
      waterInterval: 4,
      fertilizerInterval: 30,
      nextWaterAt: iso(3),
      nextFertilizeAt: iso(10),
      addedAt: iso(-21),
      notes: "Die ersten Blüten öffnen sich.",
      image: "/assets/lavender.png",
      tone: "lavender",
    },
    {
      id: "basil",
      name: "Basilikum",
      category: "Kräuter",
      place: "Küche",
      light: "Hell",
      waterInterval: 2,
      fertilizerInterval: 21,
      nextWaterAt: iso(1),
      nextFertilizeAt: iso(14),
      addedAt: iso(-12),
      notes: "Regelmäßig die Spitzen ernten.",
      image: "/assets/basil.png",
      tone: "herb",
    },
  ];
}

function defaultJournalEntries(): JournalEntry[] {
  return [
    {
      id: "welcome",
      date: "18. Juli 2026",
      createdAt: "2026-07-18T09:00:00.000Z",
      title: "Der erste Eintrag",
      note: "Meine Pflanzen fühlen sich heute besonders wohl. Die Monstera bekommt ein neues Blatt.",
      plant: "Mein Garten",
      kind: "moment",
    },
    {
      id: "lavender",
      date: "14. Juli 2026",
      createdAt: "2026-07-14T09:00:00.000Z",
      title: "Lavendel blüht",
      note: "Die ersten Blüten öffnen sich – ein kleiner Sommermoment auf der Terrasse.",
      plant: "Lavendel",
      plantId: "lavender",
      kind: "moment",
    },
  ];
}

export default function Home() {
  const [section, setSection] = useState<Section>("overview");
  const [plants, setPlants] = useState<Plant[]>(defaultPlants);
  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>(defaultJournalEntries);
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<Plant | null>(null);
  const [draft, setDraft] = useState<Plant | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof categories)[number]>("Alle");
  const [notifications, setNotifications] = useState(true);
  const [location, setLocation] = useState("Wiesbaden");
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherBusy, setWeatherBusy] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [theme, setTheme] = useState<Theme>("light");
  const [photo, setPhoto] = useState("");
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [checkResult, setCheckResult] = useState<string[]>([]);
  const [diagnosis, setDiagnosis] = useState("");
  const [diagnosisBusy, setDiagnosisBusy] = useState(false);
  const [diagnosisError, setDiagnosisError] = useState("");
  const [diagnosisPlant, setDiagnosisPlant] = useState("");
  const [mediaMode, setMediaMode] = useState<"photo" | "video">("photo");
  const [videoPreviewUrl, setVideoPreviewUrl] = useState("");
  const [videoDuration, setVideoDuration] = useState(0);
  const [analysisMedia, setAnalysisMedia] = useState<
    "photo" | "video" | "none"
  >("none");
  const [analysisImage, setAnalysisImage] = useState("");
  const [diagnosisNote, setDiagnosisNote] = useState("");
  const [diagnosisSavedId, setDiagnosisSavedId] = useState("");
  const [adviceTab, setAdviceTab] = useState<AdviceTab>("companions");
  const [note, setNote] = useState("");
  const [journalPhoto, setJournalPhoto] = useState("");
  const [journalPlant, setJournalPlant] = useState("");
  const [journalFilter, setJournalFilter] = useState<JournalFilter>("all");
  const [journalPlantFilter, setJournalPlantFilter] = useState("");
  const [legalView, setLegalView] = useState<LegalView>(null);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [calendarDate, setCalendarDate] = useState(keyOf(new Date()));
  const [dataStatus, setDataStatus] = useState("");
  const [storageWarning, setStorageWarning] = useState("");
  const [online, setOnline] = useState(true);
  const [installable, setInstallable] = useState(false);
  const [newPlant, setNewPlant] = useState({
    name: "",
    category: "Zimmerpflanze" as Category,
    place: "",
    light: "Hell" as Light,
    water: "7",
    fertilizer: "30",
    notes: "",
  });
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const videoGalleryRef = useRef<HTMLInputElement>(null);
  const videoCameraRef = useRef<HTMLInputElement>(null);
  const videoFileRef = useRef<File | null>(null);
  const videoObjectUrlRef = useRef("");
  const journalRef = useRef<HTMLInputElement>(null);
  const plantPhotoRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const installRef = useRef<{
    prompt: () => Promise<void>;
    userChoice: Promise<unknown>;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const stored = await hydrateSnapshot(readStoredSnapshot());
          if (cancelled) return;
          const loaded = stored.plants.map((value, index) =>
            sanitizePlant(plantFrom(value, index), index),
          );
          const loadedTasks = stored.tasks.map((value, index) =>
            taskFrom(value, loaded, index),
          );
          setPlants(loaded);
          setTasks(syncTasks(loaded, loadedTasks));
          setJournal(stored.journal.map(journalFrom));
          setNotifications(stored.notifications);
          setLocation(stored.location);
          setWeather(weatherFrom(stored.weather));
          setTheme(stored.theme);
        } catch {
          setStorageWarning(
            "Die gespeicherten Daten konnten nicht vollständig gelesen werden. Deine aktuelle Sitzung bleibt erhalten.",
          );
        } finally {
          if (!cancelled) setHydrated(true);
        }
      })();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    const snapshot: LocalSnapshot = {
      version: STORAGE_VERSION,
      savedAt: new Date().toISOString(),
      plants,
      tasks,
      journal,
      notifications,
      location,
      theme,
      weather,
    };
    void prepareSnapshot(snapshot)
      .then((prepared) => {
        if (!active) return;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(prepared));
          localStorage.removeItem(PREVIOUS_STORAGE_KEY);
          localStorage.removeItem(PREVIOUS_STORAGE_BACKUP_KEY);
          [
            "garden-companion-plants",
            "garden-companion-tasks",
            "garden-companion-journal",
            "garden-companion-notifications",
            "garden-companion-location",
            "garden-companion-theme",
            "garden-companion-weather",
          ].forEach((key) => localStorage.removeItem(key));
          setStorageWarning("");
        } catch {
          setStorageWarning(
            "Der Browser-Speicher ist fast voll. Exportiere regelmäßig ein Backup und entferne nicht mehr benötigte Fotos.",
          );
        }
      })
      .catch(() =>
        setStorageWarning(
          "Die Daten konnten gerade nicht automatisch gespeichert werden. Exportiere zur Sicherheit ein Backup.",
        ),
      );
    return () => {
      active = false;
    };
  }, [
    hydrated,
    plants,
    tasks,
    journal,
    notifications,
    location,
    weather,
    theme,
  ]);
  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine);
    const handler = (event: Event) => {
      event.preventDefault();
      installRef.current = event as unknown as typeof installRef.current;
      setInstallable(true);
    };
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    window.addEventListener("beforeinstallprompt", handler);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);
  useEffect(() => {
    if (!showAdd && !selected && !legalView) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShowAdd(false);
      setSelected(null);
      setDraft(null);
      setLegalView(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [showAdd, selected, legalView]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    return () => {
      if (videoObjectUrlRef.current)
        URL.revokeObjectURL(videoObjectUrlRef.current);
    };
  }, []);

  const today = keyOf(new Date());
  const todayTasks = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            keyOf(t.dueAt) <= today && (!t.done || keyOf(t.dueAt) === today),
        )
        .sort(
          (a, b) =>
            Number(a.done) - Number(b.done) ||
            +new Date(a.dueAt) - +new Date(b.dueAt),
        ),
    [tasks, today],
  );
  const upcoming = useMemo(
    () =>
      tasks
        .filter((t) => !t.done)
        .sort((a, b) => +new Date(a.dueAt) - +new Date(b.dueAt))
        .slice(0, 6),
    [tasks],
  );
  const filtered = useMemo(
    () =>
      plants.filter(
        (p) =>
          (!search ||
            `${p.name} ${p.category} ${p.place}`
              .toLowerCase()
              .includes(search.toLowerCase())) &&
          (filter === "Alle" || p.category === filter),
      ),
    [plants, search, filter],
  );
  const plantOptions = useMemo(() => {
    const ownNames = new Set(plants.map((p) => plantNameKey(p.name)));
    return plantCatalog
      .map((group) => ({
        ...group,
        names: group.names.filter((name) => !ownNames.has(plantNameKey(name))),
      }))
      .filter((group) => group.names.length > 0);
  }, [plants]);
  const currentDiagnosisPlant = useMemo(
    () =>
      plants.find(
        (plant) => plantNameKey(plant.name) === plantNameKey(diagnosisPlant),
      ),
    [plants, diagnosisPlant],
  );
  const newPlantProfile = useMemo(
    () => findCuratedPlantProfile(newPlant.name),
    [newPlant.name],
  );
  const draftProfile: PlantProfile | null = draft
    ? getPlantProfile(draft.name, draft.category)
    : null;
  const diagnosisEntries = useMemo(
    () => journal.filter((entry) => entry.kind === "diagnosis"),
    [journal],
  );
  const visibleJournal = useMemo(
    () =>
      journal.filter((entry) => {
        const kindMatches =
          journalFilter === "all" ||
          (journalFilter === "diagnosis" && entry.kind === "diagnosis") ||
          (journalFilter === "moments" && entry.kind === "moment");
        const plantMatches =
          !journalPlantFilter ||
          entry.plantId === journalPlantFilter ||
          (!entry.plantId &&
            plantNameKey(entry.plant) ===
              plantNameKey(
                plants.find((plant) => plant.id === journalPlantFilter)?.name ??
                  "",
              ));
        return kindMatches && plantMatches;
      }),
    [journal, journalFilter, journalPlantFilter, plants],
  );
  const month = new Date();
  month.setDate(1);
  const monthDays = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  const blanks = (month.getDay() + 6) % 7;
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: monthDays }, (_, i) => i + 1),
  ];
  const selectedTasks = tasks.filter((t) => keyOf(t.dueAt) === calendarDate);
  const frost = weather?.daily.some((d) => d.min <= 0) ?? false;
  const tell = (message: string) => setToast(message);
  async function readPhoto(file: File) {
    const maxSourceBytes = 25 * 1024 * 1024;
    const maxDataUrlLength = 4_400_000;
    if (!file.type.startsWith("image/"))
      throw new Error("Bitte eine Bilddatei auswählen.");
    if (file.size > maxSourceBytes)
      throw new Error("Bitte ein Foto unter 25 MB wählen.");
    const original = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () =>
        reject(new Error("Foto konnte nicht gelesen werden."));
      reader.readAsDataURL(file);
    });
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () =>
        reject(
          new Error(
            "Dieses Bildformat kann im Browser nicht verarbeitet werden.",
          ),
        );
      element.src = original;
    });
    const maxDimension = 2048;
    let scale = Math.min(
      1,
      maxDimension /
        Math.max(
          image.naturalWidth || image.width,
          image.naturalHeight || image.height,
        ),
    );
    const canvas = document.createElement("canvas");
    let quality = 0.84;
    let result = "";
    for (let attempt = 0; attempt < 6; attempt += 1) {
      canvas.width = Math.max(
        1,
        Math.round((image.naturalWidth || image.width) * scale),
      );
      canvas.height = Math.max(
        1,
        Math.round((image.naturalHeight || image.height) * scale),
      );
      const context = canvas.getContext("2d");
      if (!context)
        throw new Error("Das Foto konnte nicht vorbereitet werden.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      result = canvas.toDataURL("image/jpeg", quality);
      if (result.length <= maxDataUrlLength) return result;
      if (quality > 0.58) quality -= 0.08;
      else scale *= 0.82;
    }
    if (result.length > maxDataUrlLength)
      throw new Error("Das Foto konnte nicht klein genug komprimiert werden.");
    return result;
  }
  async function readVideoDuration(file: File) {
    const sourceUrl = URL.createObjectURL(file);
    try {
      return await new Promise<number>((resolve, reject) => {
        const video = document.createElement("video");
        video.preload = "metadata";
        const cleanup = () => {
          video.onloadedmetadata = null;
          video.onerror = null;
          URL.revokeObjectURL(sourceUrl);
        };
        video.onloadedmetadata = () => {
          const duration = video.duration;
          cleanup();
          if (!Number.isFinite(duration) || duration <= 0)
            reject(new Error("Die Videolänge konnte nicht gelesen werden."));
          else resolve(duration);
        };
        video.onerror = () => {
          cleanup();
          reject(
            new Error(
              "Dieses Videoformat kann im Browser nicht verarbeitet werden.",
            ),
          );
        };
        video.src = sourceUrl;
      });
    } catch (error) {
      URL.revokeObjectURL(sourceUrl);
      throw error;
    }
  }
  function clearDiagnosisResult() {
    setDiagnosis("");
    setDiagnosisError("");
    setAnalysisMedia("none");
    setAnalysisImage("");
    setDiagnosisNote("");
    setDiagnosisSavedId("");
  }
  function clearVideoSelection() {
    if (videoObjectUrlRef.current)
      URL.revokeObjectURL(videoObjectUrlRef.current);
    videoObjectUrlRef.current = "";
    videoFileRef.current = null;
    setVideoPreviewUrl("");
    setVideoDuration(0);
  }
  async function chooseVideo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const supported =
        file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);
      if (!supported)
        throw new Error("Bitte ein MP4-, WebM- oder MOV-Video auswählen.");
      if (file.size > MAX_VIDEO_BYTES)
        throw new Error("Bitte ein Kurzvideo unter 40 MB auswählen.");
      const duration = await readVideoDuration(file);
      if (duration > MAX_VIDEO_SECONDS + 0.15)
        throw new Error(
          `Bitte ein Video mit höchstens ${MAX_VIDEO_SECONDS} Sekunden auswählen.`,
        );
      if (duration < 0.2)
        throw new Error("Das Video ist zu kurz für eine sinnvolle Analyse.");
      clearVideoSelection();
      const previewUrl = URL.createObjectURL(file);
      videoObjectUrlRef.current = previewUrl;
      videoFileRef.current = file;
      setVideoPreviewUrl(previewUrl);
      setVideoDuration(duration);
      setMediaMode("video");
      setPhoto("");
      clearDiagnosisResult();
      setCheckResult([]);
      setSection("check");
      tell(
        `Kurzvideo bereit (${formatVideoDuration(duration)}). Es werden sechs Einzelbilder ausgewertet.`,
      );
    } catch (error) {
      tell(
        error instanceof Error
          ? error.message
          : "Das Video konnte nicht verarbeitet werden.",
      );
    }
  }
  async function seekVideoFrame(video: HTMLVideoElement, time: number) {
    if (Math.abs(video.currentTime - time) < 0.02) return;
    await new Promise<void>((resolve, reject) => {
      const onSeeked = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("Ein Videobild konnte nicht gelesen werden."));
      };
      const cleanup = () => {
        video.removeEventListener("seeked", onSeeked);
        video.removeEventListener("error", onError);
      };
      video.addEventListener("seeked", onSeeked, { once: true });
      video.addEventListener("error", onError, { once: true });
      video.currentTime = time;
    });
  }
  async function extractVideoFrames(file: File) {
    const sourceUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.src = sourceUrl;
    try {
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () =>
          reject(new Error("Das Video konnte nicht geöffnet werden."));
      });
      const duration = Math.min(video.duration, MAX_VIDEO_SECONDS);
      if (!Number.isFinite(duration) || duration <= 0)
        throw new Error("Die Videolänge konnte nicht gelesen werden.");
      const margin = Math.min(0.25, duration / 8);
      const frameTimes = Array.from({ length: MAX_VIDEO_FRAMES }, (_, index) =>
        duration <= margin * 2
          ? duration / 2
          : margin + ((duration - margin * 2) * index) / (MAX_VIDEO_FRAMES - 1),
      );
      const canvas = document.createElement("canvas");
      const frames: string[] = [];
      for (const time of frameTimes) {
        await seekVideoFrame(video, time);
        const sourceWidth = video.videoWidth || 1280;
        const sourceHeight = video.videoHeight || 720;
        let scale = Math.min(1, 1280 / Math.max(sourceWidth, sourceHeight));
        let quality = 0.72;
        let frame = "";
        for (let attempt = 0; attempt < 6; attempt += 1) {
          canvas.width = Math.max(1, Math.round(sourceWidth * scale));
          canvas.height = Math.max(1, Math.round(sourceHeight * scale));
          const context = canvas.getContext("2d");
          if (!context)
            throw new Error(
              "Die Videobilder konnten nicht vorbereitet werden.",
            );
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          frame = canvas.toDataURL("image/jpeg", quality);
          if (frame.length <= MAX_VIDEO_FRAME_CHARS) break;
          if (quality > 0.5) quality -= 0.08;
          else scale *= 0.82;
        }
        if (!frame || frame.length > MAX_VIDEO_FRAME_CHARS)
          throw new Error(
            "Die Videobilder konnten nicht klein genug vorbereitet werden.",
          );
        frames.push(frame);
      }
      return frames;
    } finally {
      video.pause();
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(sourceUrl);
    }
  }
  function toggleTask(id: string) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    if (task.done) {
      setTasks((current) =>
        current.map((t) =>
          t.id === id ? { ...t, done: false, completedAt: undefined } : t,
        ),
      );
      return;
    }
    if (!task.recurring) {
      setTasks((current) =>
        current.map((t) =>
          t.id === id
            ? { ...t, done: true, completedAt: new Date().toISOString() }
            : t,
        ),
      );
      return;
    }
    if (task.type !== "water" && task.type !== "fertilize") {
      setTasks((current) =>
        current.map((t) =>
          t.id === id
            ? { ...t, done: true, completedAt: new Date().toISOString() }
            : t,
        ),
      );
      return;
    }
    const recurringType: "water" | "fertilize" = task.type;
    const p = plants.find((x) => x.id === task.plantId);
    if (!p) return;
    const interval =
      recurringType === "water" ? p.waterInterval : p.fertilizerInterval;
    const nextAt = addDays(task.dueAt, interval);
    const updated =
      recurringType === "water"
        ? { ...p, nextWaterAt: nextAt }
        : { ...p, nextFertilizeAt: nextAt };
    setPlants((current) => current.map((x) => (x.id === p.id ? updated : x)));
    setTasks((current) => [
      ...current.map((t) =>
        t.id === id
          ? { ...t, done: true, completedAt: new Date().toISOString() }
          : t,
      ),
      recurringTask(updated, recurringType, nextAt),
    ]);
    tell(`${task.plant}: erledigt. Der nächste Termin ist eingeplant.`);
  }
  function addPlant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = clipped(newPlant.name, 120);
    if (!name) return;
    const c = newPlant.category;
    const p: Plant = {
      id: `${Date.now()}`,
      name,
      category: c,
      place: clipped(newPlant.place, 120, "Mein Garten"),
      light: newPlant.light,
      waterInterval: Math.max(1, Number(newPlant.water) || waterDefault(c)),
      fertilizerInterval: Math.max(
        7,
        Number(newPlant.fertilizer) || fertilizerDefault(c),
      ),
      nextWaterAt: iso(),
      nextFertilizeAt: iso(
        Math.max(7, Number(newPlant.fertilizer) || fertilizerDefault(c)),
      ),
      addedAt: new Date().toISOString(),
      notes: clipped(newPlant.notes, 2_000),
      image: "/assets/hero-monstera.png",
      tone: tone(c),
    };
    const all = [p, ...plants].slice(0, MAX_PLANTS);
    setPlants(all);
    setTasks((current) =>
      syncTasks(all, [
        ...current,
        recurringTask(p, "water"),
        recurringTask(p, "fertilize"),
      ]).slice(0, MAX_TASKS),
    );
    setNewPlant({
      name: "",
      category: "Zimmerpflanze",
      place: "",
      light: "Hell",
      water: "7",
      fertilizer: "30",
      notes: "",
    });
    setShowAdd(false);
    setSection("plants");
    tell(`${p.name} wurde hinzugefügt.`);
  }
  function savePlant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const safeDraft = sanitizePlant(
      {
        ...draft,
        name: clipped(draft.name, 120, "Pflanze"),
        place: clipped(draft.place, 120, "Mein Garten"),
        notes: clipped(draft.notes, 2_000),
      },
      0,
    );
    const all = plants.map((p) =>
      p.id === safeDraft.id
        ? {
            ...safeDraft,
            waterInterval: Math.max(1, safeDraft.waterInterval),
            fertilizerInterval: Math.max(7, safeDraft.fertilizerInterval),
          }
        : p,
    );
    setPlants(all);
    setTasks((current) =>
      syncTasks(
        all,
        current.filter((t) => t.plantId !== safeDraft.id || !t.recurring),
      ),
    );
    setSelected(null);
    setDraft(null);
    tell(`${safeDraft.name} wurde aktualisiert.`);
  }
  function deletePlant(plant: Plant) {
    if (
      !window.confirm(
        `„${plant.name}“ und die zugehörigen Pflegeaufgaben löschen?`,
      )
    )
      return;
    void deleteStoredImage(`plant:${plant.id}`);
    setPlants((current) => current.filter((item) => item.id !== plant.id));
    setTasks((current) => current.filter((task) => task.plantId !== plant.id));
    setSelected(null);
    setDraft(null);
    tell(`${plant.name} wurde gelöscht.`);
  }
  async function choosePlantPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !draft) return;
    try {
      setDraft({ ...draft, image: await readPhoto(file) });
    } catch (e) {
      tell(
        e instanceof Error
          ? e.message
          : "Foto konnte nicht verarbeitet werden.",
      );
    }
    event.target.value = "";
  }
  async function chooseJournalPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setJournalPhoto(await readPhoto(file));
      tell("Foto bereit – jetzt im Journal speichern.");
    } catch (e) {
      tell(
        e instanceof Error
          ? e.message
          : "Foto konnte nicht verarbeitet werden.",
      );
    }
    event.target.value = "";
  }
  async function chooseCheckPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      clearVideoSelection();
      setMediaMode("photo");
      setPhoto(await readPhoto(file));
      clearDiagnosisResult();
      setCheckResult([]);
      setSection("check");
      tell("Foto geöffnet. Die Foto-KI kann es jetzt auswerten.");
    } catch (e) {
      tell(
        e instanceof Error
          ? e.message
          : "Foto konnte nicht verarbeitet werden.",
      );
    }
    event.target.value = "";
  }
  async function sendDiagnosis(
    payload: { image?: string; images?: string[] },
    mode: "photo" | "video",
  ) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 32_000);
    try {
      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...payload,
          mediaType: mode,
          symptoms: selectedSymptoms,
          plantName: diagnosisPlant,
        }),
        signal: controller.signal,
      });
      const result = (await response.json()) as {
        result?: string;
        message?: string;
        error?: string;
      };
      const label = mode === "video" ? "Kurzvideo-Scan" : "Foto-KI";
      if (!response.ok)
        throw new Error(
          result.message ||
            (result.error === "ai_not_configured"
              ? `${label} ist noch nicht aktiviert.`
              : result.error === "rate_limited"
                ? "Bitte kurz warten und es erneut versuchen."
                : `${label} konnte die Aufnahme gerade nicht auswerten.`),
        );
      return result.result || "Die KI hat keine Einschätzung zurückgegeben.";
    } finally {
      window.clearTimeout(timeout);
    }
  }
  async function runDiagnosis() {
    if (!photo) {
      tell("Bitte zuerst ein Pflanzenfoto hinzufügen.");
      return;
    }
    setDiagnosisBusy(true);
    setDiagnosisError("");
    setDiagnosis("");
    setAnalysisImage("");
    setDiagnosisSavedId("");
    try {
      const result = await sendDiagnosis({ image: photo }, "photo");
      setDiagnosis(result);
      setAnalysisMedia("photo");
      setAnalysisImage(photo);
      tell("Die Foto-KI hat dein Pflanzenfoto ausgewertet.");
    } catch (e) {
      setDiagnosisError(
        e instanceof DOMException && e.name === "AbortError"
          ? "Die Analyse hat zu lange gedauert. Bitte später erneut versuchen."
          : e instanceof Error
            ? e.message
            : "Die Foto-KI ist gerade nicht erreichbar.",
      );
    } finally {
      setDiagnosisBusy(false);
    }
  }
  async function runVideoDiagnosis() {
    const file = videoFileRef.current;
    if (!file) {
      tell("Bitte zuerst ein Kurzvideo auswählen.");
      return;
    }
    setDiagnosisBusy(true);
    setDiagnosisError("");
    setDiagnosis("");
    setAnalysisImage("");
    setDiagnosisSavedId("");
    try {
      const frames = await extractVideoFrames(file);
      const result = await sendDiagnosis({ images: frames }, "video");
      setDiagnosis(result);
      setAnalysisMedia("video");
      setAnalysisImage(frames[Math.floor(frames.length / 2)] ?? frames[0] ?? "");
      tell("Der Kurzvideo-Scan hat sechs Einzelbilder ausgewertet.");
    } catch (e) {
      setDiagnosisError(
        e instanceof DOMException && e.name === "AbortError"
          ? "Die Analyse hat zu lange gedauert. Bitte später erneut versuchen."
          : e instanceof Error
            ? e.message
            : "Der Kurzvideo-Scan ist gerade nicht erreichbar.",
      );
    } finally {
      setDiagnosisBusy(false);
    }
  }
  function retryDiagnosis() {
    if (mediaMode === "video") void runVideoDiagnosis();
    else void runDiagnosis();
  }
  function runCheck() {
    const result: string[] = [];
    if (selectedSymptoms.includes("Gelbe Blätter"))
      result.push(
        "Gelbe Blätter: Erde auf Staunässe prüfen und erst gießen, wenn die Oberfläche trocken ist.",
      );
    if (selectedSymptoms.includes("Hängende Blätter"))
      result.push(
        "Hängende Blätter: Wasserstress oder Standortwechsel möglich – 24 Stunden beobachten.",
      );
    if (selectedSymptoms.includes("Trockene Spitzen"))
      result.push(
        "Trockene Spitzen: Luftfeuchtigkeit und regelmäßiges Gießen kontrollieren.",
      );
    if (selectedSymptoms.includes("Flecken"))
      result.push(
        "Flecken: Ausbreitung und Blattunterseite beobachten; betroffene Blätter dokumentieren.",
      );
    if (
      selectedSymptoms.includes("Klebrige Stellen") ||
      selectedSymptoms.includes("Kleine Schädlinge")
    )
      result.push(
        "Mögliche Schädlinge: Pflanze isolieren, Blattunterseiten prüfen und abduschen.",
      );
    setCheckResult(
      result.length
        ? result
        : [
            "Keine eindeutige Auffälligkeit ausgewählt. Beobachte Erde, Blattunterseiten und neuen Austrieb weiter.",
          ],
    );
  }
  function saveDiagnosisToJournal(scheduleFollowUp = false) {
    if (!diagnosis || analysisMedia === "none") {
      tell("Bitte zuerst eine Foto- oder Videoanalyse durchführen.");
      return;
    }
    const now = new Date();
    const entryId = diagnosisSavedId || `diagnosis-${Date.now()}`;
    const followUpAt = scheduleFollowUp ? iso(7) : undefined;
    const plantLabel =
      currentDiagnosisPlant?.name ||
      clipped(diagnosisPlant, 120, "Unbekannte Pflanze");
    const entry: JournalEntry = {
      id: entryId,
      date: germanDate(now.toISOString()),
      createdAt: now.toISOString(),
      title: `Pflanzen-Check: ${plantLabel}`,
      note: clipped(diagnosisNote, 4_000, "Keine eigene Notiz ergänzt."),
      plant: plantLabel,
      plantId: currentDiagnosisPlant?.id,
      image: analysisImage || undefined,
      kind: "diagnosis",
      symptoms: selectedSymptoms.length ? [...selectedSymptoms] : undefined,
      diagnosis: clipped(diagnosis, 12_000),
      mediaType: analysisMedia,
      followUpAt,
    };

    setJournal((current) => {
      const previous = current.find((item) => item.id === entryId);
      const nextEntry = previous
        ? {
            ...previous,
            ...entry,
            createdAt: previous.createdAt,
            date: previous.date,
            followUpAt: followUpAt ?? previous.followUpAt,
          }
        : entry;
      return [
        nextEntry,
        ...current.filter((item) => item.id !== entryId),
      ].slice(0, MAX_JOURNAL_ENTRIES);
    });
    setDiagnosisSavedId(entryId);

    if (scheduleFollowUp) {
      const taskId = `followup-${entryId}`;
      setTasks((current) => {
        const task: CareTask = {
          id: taskId,
          plantId: currentDiagnosisPlant?.id ?? "",
          plant: plantLabel,
          action: "Pflanzen-Check wiederholen",
          type: "inspect",
          dueAt: followUpAt ?? iso(7),
          recurring: false,
          done: false,
          sourceEntryId: entryId,
        };
        return [
          task,
          ...current.filter((item) => item.id !== taskId),
        ].slice(0, MAX_TASKS);
      });
      tell("Diagnose gespeichert und erneute Prüfung in 7 Tagen geplant.");
    } else {
      tell(
        diagnosisSavedId
          ? "Der Diagnose-Eintrag wurde aktualisiert."
          : "Die Diagnose wurde im Journal gespeichert.",
      );
    }
  }
  function openDiagnosisHistory() {
    setJournalFilter("diagnosis");
    setJournalPlantFilter(currentDiagnosisPlant?.id ?? "");
    setSection("journal");
  }
  function repeatDiagnosis(entry: JournalEntry) {
    clearVideoSelection();
    setPhoto("");
    setMediaMode("photo");
    clearDiagnosisResult();
    setDiagnosisPlant(entry.plantId ? entry.plant : entry.plant || "");
    setSelectedSymptoms(entry.symptoms ? [...entry.symptoms] : []);
    setCheckResult([]);
    setSection("check");
    tell("Verlauf übernommen. Füge jetzt eine neue Aufnahme für den Vergleich hinzu.");
  }
  function updateNewPlantName(value: string) {
    const match = findCuratedPlantProfile(value);
    setNewPlant((current) =>
      match
        ? {
            ...current,
            name: value,
            category: match.category,
            light: match.light,
            water: String(match.waterInterval),
            fertilizer: String(match.fertilizerInterval),
          }
        : { ...current, name: value },
    );
  }
  function applyNewPlantProfile() {
    if (!newPlantProfile) return;
    setNewPlant((current) => ({
      ...current,
      category: newPlantProfile.category,
      light: newPlantProfile.light,
      water: String(newPlantProfile.waterInterval),
      fertilizer: String(newPlantProfile.fertilizerInterval),
    }));
    tell(`Pflegeprofil für ${newPlantProfile.name} übernommen.`);
  }
  function applyDraftProfile() {
    if (!draft || !draftProfile) return;
    setDraft({
      ...draft,
      category: draftProfile.category,
      light: draftProfile.light,
      waterInterval: draftProfile.waterInterval,
      fertilizerInterval: draftProfile.fertilizerInterval,
    });
    tell(`Pflege-Startwerte für ${draftProfile.name} übernommen.`);
  }
  async function copyFeedback() {
    const message = clipped(feedbackMessage, 3_000);
    if (!message) {
      tell("Bitte zuerst dein Feedback eintragen.");
      return;
    }
    try {
      await navigator.clipboard.writeText(
        `Feedback zu Garden Companion V1.1\n\n${message}`,
      );
      tell("Feedback-Text wurde kopiert. Es wurden keine Fotos angehängt.");
    } catch {
      tell("Kopieren war nicht möglich. Markiere den Text bitte manuell.");
    }
  }
  function openFeedbackEmail() {
    const message = clipped(feedbackMessage, 3_000);
    if (!message) {
      tell("Bitte zuerst dein Feedback eintragen.");
      return;
    }
    const subject = encodeURIComponent("Feedback zu Garden Companion V1.1");
    const body = encodeURIComponent(
      `${message}\n\nHinweis: Garden Companion hat diesem Entwurf keine Pflanzenfotos oder Journal-Daten beigefügt.`,
    );
    window.location.href = `mailto:salman.marzouka@outlook.de?subject=${subject}&body=${body}`;
    tell("Ein E-Mail-Entwurf wurde vorbereitet; gesendet wird erst durch dich.");
  }
  function journalSave() {
    const p = plants.find((x) => x.id === journalPlant);
    const createdAt = new Date().toISOString();
    const entry: JournalEntry = {
      id: `${Date.now()}`,
      date: germanDate(createdAt),
      createdAt,
      title: journalPhoto ? "Neuer Pflanzenmoment" : "Kleiner Gartenmoment",
      note: clipped(
        note,
        4_000,
        "Heute habe ich meinen Pflanzen etwas Zeit geschenkt.",
      ),
      plant: p?.name ?? "Mein Garten",
      plantId: p?.id,
      image: journalPhoto || undefined,
      kind: "moment",
    };
    setJournal((current) => [entry, ...current].slice(0, MAX_JOURNAL_ENTRIES));
    setNote("");
    setJournalPhoto("");
    setJournalPlant("");
    tell("Dein Eintrag wurde gespeichert.");
  }
  function deleteJournalEntry(entry: JournalEntry) {
    if (!window.confirm(`Den Journal-Eintrag „${entry.title}“ löschen?`))
      return;
    void deleteStoredImage(`journal:${entry.id}`);
    setJournal((current) => current.filter((item) => item.id !== entry.id));
    setTasks((current) =>
      current.filter((task) => task.sourceEntryId !== entry.id),
    );
    if (diagnosisSavedId === entry.id) setDiagnosisSavedId("");
    tell("Der Journal-Eintrag und eine mögliche Folgeprüfung wurden gelöscht.");
  }
  function exportData() {
    const payload = {
      version: STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      plants,
      tasks,
      journal,
      notifications,
      location,
      theme,
      weather,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `garden-companion-${today}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setDataStatus(
      "Backup erstellt – die Datei liegt jetzt in deinen Downloads.",
    );
    tell("Deine Gartendaten wurden exportiert.");
  }
  function importData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      tell("Die Backup-Datei ist zu groß. Bitte maximal 50 MB importieren.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      void (async () => {
        try {
          const data = JSON.parse(String(reader.result)) as Record<
            string,
            unknown
          >;
          if (
            !data ||
            typeof data !== "object" ||
            !Array.isArray(data.plants) ||
            !Array.isArray(data.tasks) ||
            !Array.isArray(data.journal)
          )
            throw new Error(
              "Das Backup hat nicht das erwartete Garden-Companion-Format.",
            );
          const previous = localStorage.getItem(STORAGE_KEY);
          if (previous) localStorage.setItem(STORAGE_BACKUP_KEY, previous);
          const stored = await hydrateSnapshot(snapshotFromValues(data));
          const importedPlants = stored.plants.map((value, index) =>
            sanitizePlant(plantFrom(value, index), index),
          );
          const importedTasks = stored.tasks.map((value, index) =>
            taskFrom(value, importedPlants, index),
          );
          setPlants(importedPlants);
          setTasks(
            syncTasks(importedPlants, importedTasks).slice(0, MAX_TASKS),
          );
          setJournal(stored.journal.map(journalFrom));
          setNotifications(stored.notifications);
          setLocation(stored.location);
          setWeather(weatherFrom(stored.weather));
          setTheme(stored.theme);
          setDataStatus(
            "Backup importiert. Eine Sicherung des vorherigen Stands wurde behalten.",
          );
          tell("Gartendaten wurden importiert.");
        } catch (e) {
          tell(e instanceof Error ? e.message : "Import fehlgeschlagen.");
        }
      })();
    };
    reader.readAsText(file);
    event.target.value = "";
  }
  function resetDemoGarden() {
    if (
      !window.confirm(
        "Beispielgarten wiederherstellen? Deine aktuellen lokalen Daten werden ersetzt.",
      )
    )
      return;
    const ps = defaultPlants();
    void clearStoredImages();
    setPlants(ps);
    setTasks(syncTasks(ps, []));
    setJournal(defaultJournalEntries());
    setJournalFilter("all");
    setJournalPlantFilter("");
    clearDiagnosisResult();
    setWeather(null);
    setDataStatus("Beispielgarten wiederhergestellt.");
    tell("Der Beispielgarten ist wieder da.");
  }
  function clearAllData() {
    if (
      !window.confirm(
        "Alle Pflanzen, Aufgaben, Journal-Einträge und lokalen Fotos löschen? Dieser Schritt kann nicht automatisch rückgängig gemacht werden.",
      )
    )
      return;
    [
      STORAGE_KEY,
      STORAGE_BACKUP_KEY,
      PREVIOUS_STORAGE_KEY,
      PREVIOUS_STORAGE_BACKUP_KEY,
      "garden-companion-plants",
      "garden-companion-tasks",
      "garden-companion-journal",
      "garden-companion-notifications",
      "garden-companion-location",
      "garden-companion-theme",
      "garden-companion-weather",
    ].forEach((key) => localStorage.removeItem(key));
    void clearStoredImages();
    setPlants([]);
    setTasks([]);
    setJournal([]);
    setJournalFilter("all");
    setJournalPlantFilter("");
    clearDiagnosisResult();
    clearVideoSelection();
    setPhoto("");
    setWeather(null);
    setLocation("Wiesbaden");
    setNotifications(true);
    setTheme("light");
    setStorageWarning("");
    setDataStatus("Alle lokalen Daten wurden gelöscht.");
    tell("Deine lokalen Gartendaten wurden gelöscht.");
  }
  async function weatherLoad() {
    const place = clipped(location, 120);
    if (!place) {
      setWeatherError("Bitte einen Ort eingeben.");
      return;
    }
    setWeatherBusy(true);
    setWeatherError("");
    try {
      const g = await fetchJson<{
        results?: Array<{
          name: string;
          country?: string;
          latitude: number;
          longitude: number;
          timezone: string;
        }>;
      }>(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1&language=de&format=json`,
      );
      const found = g.results?.[0];
      if (
        !found ||
        !Number.isFinite(found.latitude) ||
        !Number.isFinite(found.longitude)
      )
        throw new Error(`Kein Standort für „${place}“ gefunden.`);
      const f = await fetchJson<{
        current?: {
          temperature_2m: number;
          relative_humidity_2m: number;
          weather_code: number;
          wind_speed_10m: number;
        };
        daily?: {
          time: string[];
          temperature_2m_min: number[];
          temperature_2m_max: number[];
          precipitation_probability_max: number[];
          weather_code: number[];
        };
      }>(
        `https://api.open-meteo.com/v1/forecast?latitude=${found.latitude}&longitude=${found.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=7`,
      );
      if (!f.current || !f.daily?.time?.length)
        throw new Error("Die Wetterdaten sind momentan unvollständig.");
      setWeather({
        locationName: `${found.name}${found.country ? `, ${found.country}` : ""}`,
        timezone: found.timezone,
        updatedAt: new Date().toISOString(),
        current: {
          temperature: f.current.temperature_2m,
          humidity: f.current.relative_humidity_2m,
          wind: f.current.wind_speed_10m,
          code: f.current.weather_code,
        },
        daily: f.daily.time.map((date, i) => ({
          date,
          min: f.daily?.temperature_2m_min[i] ?? 0,
          max: f.daily?.temperature_2m_max[i] ?? 0,
          precipitation: f.daily?.precipitation_probability_max[i] ?? 0,
          code: f.daily?.weather_code[i] ?? 0,
        })),
      });
      tell(`Wetter für ${found.name} aktualisiert.`);
    } catch (e) {
      setWeatherError(
        e instanceof DOMException && e.name === "AbortError"
          ? "Die Wetterabfrage hat zu lange gedauert. Prüfe deine Verbindung und versuche es erneut."
          : e instanceof Error
            ? e.message
            : "Wetter konnte nicht geladen werden.",
      );
    } finally {
      setWeatherBusy(false);
    }
  }
  async function install() {
    if (!installRef.current) {
      tell("Nutze im Browser-Menü „Zum Home-Bildschirm hinzufügen“.");
      return;
    }
    await installRef.current.prompt();
    await installRef.current.userChoice;
    installRef.current = null;
    setInstallable(false);
  }
  function title() {
    const x: Record<
      Section,
      { eyebrow: string; title: string; description: string }
    > = {
      overview: { eyebrow: "", title: "", description: "" },
      plants: {
        eyebrow: "DEIN GRÜNES ZUHAUSE",
        title: "Meine Pflanzen",
        description: "Alle kleinen Begleiter mit ihrem eigenen Pflegeplan.",
      },
      calendar: {
        eyebrow: "DEIN PFLEGEPLAN",
        title: "Gartenkalender",
        description:
          "Sieh auf einen Blick, was heute und in den nächsten Tagen ansteht.",
      },
      weather: {
        eyebrow: "HIMMEL ÜBER DEINEM GARTEN",
        title: "Gartenwetter",
        description: "Frost, Regen und Sonne passend zu deinem Standort.",
      },
      check: {
        eyebrow: "ECHTE FOTO- & VIDEO-KI",
        title: "Pflanzen-Check",
        description:
          "Foto oder kurzes Video wählen und eine vorsichtige KI-Einschätzung erhalten.",
      },
      advice: {
        eyebrow: "WISSEN FÜR DEINEN GARTEN",
        title: "Pflanzen-Tipps",
        description:
          "Mischkultur, Regen, Insekten, Wachstum und Mittel verständlich erklärt.",
      },
      journal: {
        eyebrow: "DEINE GESCHICHTE",
        title: "Pflanzen-Journal",
        description: "Halte fest, was wächst, blüht und dich freut.",
      },
      settings: {
        eyebrow: "DEIN GARTEN, DEINE REGELN",
        title: "Einstellungen",
        description:
          "Darstellung, Daten, Standort und Garden Companion verwalten.",
      },
    };
    return x[section];
  }
  const weatherLabel = (code: number) =>
    code === 0
      ? "Klarer Himmel"
      : code <= 3
        ? "Heiter bis bewölkt"
        : code <= 48
          ? "Nebel"
          : code <= 67
            ? "Regen"
            : code <= 77
              ? "Schnee"
              : code <= 82
                ? "Regenschauer"
                : "Gewitter";
  const weatherIcon = (code: number): IconName =>
    code <= 3 ? "sun" : code >= 71 && code <= 77 ? "snow" : "cloud";
  const appClass = `garden-app ${theme === "dark" ? "theme-dark" : ""}`;

  return (
    <div className={appClass}>
      <header className="app-header">
        <button
          className="brand"
          onClick={() => setSection("overview")}
          aria-label="Zur Übersicht"
        >
          <Logo />
          <span>Garden Companion</span>
        </button>
        <nav className="main-nav" aria-label="Hauptnavigation">
          {nav.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${section === item.id ? "active" : ""}`}
              onClick={() => setSection(item.id)}
            >
              <Icon name={item.icon} size={16} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <button
          className={`settings-pill ${section === "settings" ? "active" : ""}`}
          onClick={() => setSection("settings")}
        >
          <span className="avatar-leaf">
            <Icon name="leaf" size={18} />
          </span>
          <span className="settings-label">Einstellungen</span>
          <Icon name="chevron" size={16} />
        </button>
      </header>
      <main className="page-shell">
        {!online && (
          <div className="offline-banner" role="status">
            <Icon name="cloud" size={17} />
            <span>
              Du bist gerade offline. Lokale Daten bleiben verfügbar; Wetter und
              Foto-KI warten auf die Verbindung.
            </span>
          </div>
        )}
        {storageWarning && (
          <div className="inline-alert warning page-alert" role="status">
            <Icon name="shield" size={17} />
            {storageWarning}
          </div>
        )}
        {section === "overview" ? (
          <>
            <section className="hero-card">
              <div className="hero-copy">
                <p className="eyebrow">DEIN PFLANZEN-JOURNAL</p>
                <h1>
                  Deine Pflanzen <span>im Blick</span>
                </h1>
                <p className="hero-text">
                  Deine Pflanzen wachsen mit dir – wir behalten gemeinsam den
                  Überblick.
                </p>
                <div className="hero-actions">
                  <button
                    className="button button-primary"
                    onClick={() => cameraRef.current?.click()}
                  >
                    <Icon name="camera" size={22} /> Pflanze fotografieren
                  </button>
                  <button
                    className="button button-soft"
                    onClick={() => setShowAdd(true)}
                  >
                    <Icon name="plus" size={19} /> Pflanze hinzufügen
                  </button>
                </div>
                <input
                  ref={cameraRef}
                  className="visually-hidden"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={chooseCheckPhoto}
                />
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="sun-doodle">
                  <span />
                  <i />
                  <b />
                </div>
                <div className="hero-wash" />
                <img src="/assets/hero-monstera.png" alt="" />
                <div className="hero-scribble" />
              </div>
            </section>
            <div className="dashboard-grid">
              <section className="care-card paper-card">
                <div className="section-heading-row">
                  <div className="heading-with-icon">
                    <span className="heading-icon sage-icon">
                      <Icon name="leaf" size={21} />
                    </span>
                    <div>
                      <p className="eyebrow">{todayText()}</p>
                      <h2>Heute pflegen</h2>
                    </div>
                  </div>
                  <span className="progress-count">
                    {todayTasks.filter((t) => t.done).length}/
                    {todayTasks.length}
                  </span>
                </div>
                <div className="progress-track">
                  <span
                    style={{
                      width: `${todayTasks.length ? (todayTasks.filter((t) => t.done).length / todayTasks.length) * 100 : 0}%`,
                    }}
                  />
                </div>
                <div className="task-list">
                  {todayTasks.slice(0, 5).map((t) => (
                    <button
                      className={`task-row ${t.done ? "done" : ""}`}
                      key={t.id}
                      onClick={() => toggleTask(t.id)}
                    >
                      <span className={`task-icon task-${taskIcon(t.type)}`}>
                        <Icon name={taskIcon(t.type)} size={19} />
                      </span>
                      <span className="task-copy">
                        <strong>
                          {t.plant} · {t.action}
                        </strong>
                        <small>
                          {t.done
                            ? "Erledigt · nächster Termin ist geplant"
                            : relative(t.dueAt)}
                        </small>
                      </span>
                      <span className="task-status">
                        {t.done ? (
                          <span className="check-dot">
                            <Icon name="check" size={13} />
                          </span>
                        ) : (
                          <span className="empty-check" />
                        )}
                      </span>
                    </button>
                  ))}
                  {!todayTasks.length && (
                    <div className="mini-empty">
                      <Icon name="sparkle" size={23} /> Heute ist alles ruhig.
                      Genieße deinen Garten.
                    </div>
                  )}
                </div>
                <button
                  className="text-link"
                  onClick={() => setSection("calendar")}
                >
                  Pflegeplan öffnen <Icon name="arrow" size={16} />
                </button>
              </section>
              <section className="plants-card paper-card">
                <div className="section-heading-row">
                  <div className="heading-with-icon">
                    <span className="heading-icon leaf-icon">
                      <Icon name="plant" size={22} />
                    </span>
                    <div>
                      <p className="eyebrow">DEIN GARTEN</p>
                      <h2>Deine Pflanzen</h2>
                    </div>
                  </div>
                  <button
                    className="round-button"
                    onClick={() => setShowAdd(true)}
                    aria-label="Pflanze hinzufügen"
                  >
                    <Icon name="plus" size={19} />
                  </button>
                </div>
                <div className="plant-shelf">
                  {plants.slice(0, 3).map((p) => (
                    <button
                      className="plant-card plant-card-button"
                      key={p.id}
                      onClick={() => {
                        setSelected(p);
                        setDraft({ ...p });
                      }}
                    >
                      <ImageCard plant={p} />
                      <span className="plant-card-content">
                        <strong>{p.name}</strong>
                        <span className="plant-facts">
                          <span>
                            <Icon name="water" size={15} />
                            {relative(p.nextWaterAt)}
                          </span>
                          <span>
                            <Icon name="sun" size={15} />
                            {p.light}
                          </span>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="wood-shelf" />
              </section>
            </div>
            <section className="lower-grid overview-lower">
              <article className="next-card paper-card">
                <div className="section-heading-row">
                  <div>
                    <p className="eyebrow">DAS KOMMT ALS NÄCHSTES</p>
                    <h2>Deine nächsten Termine</h2>
                  </div>
                  <Icon name="calendar" size={22} />
                </div>
                <div className="upcoming-list">
                  {upcoming.slice(0, 3).map((t) => (
                    <button
                      className="upcoming-item upcoming-button"
                      key={t.id}
                      onClick={() => setSection("calendar")}
                    >
                      <span
                        className={`date-badge ${t.type === "fertilize" ? "orange" : ""}`}
                      >
                        <strong>{new Date(t.dueAt).getDate()}</strong>
                        <small>
                          {new Intl.DateTimeFormat("de-DE", { month: "short" })
                            .format(new Date(t.dueAt))
                            .replace(".", "")
                            .toUpperCase()}
                        </small>
                      </span>
                      <span>
                        <strong>
                          {t.plant} · {t.action}
                        </strong>
                        <small>{relative(t.dueAt)}</small>
                      </span>
                      <Icon name="chevron" size={17} />
                    </button>
                  ))}
                </div>
                <button
                  className="text-link"
                  onClick={() => setSection("calendar")}
                >
                  Alle Termine ansehen <Icon name="arrow" size={16} />
                </button>
              </article>
              <article className="weather-teaser paper-card">
                <div className="weather-teaser-icon">
                  <Icon
                    name={weather ? weatherIcon(weather.current.code) : "cloud"}
                    size={53}
                    strokeWidth={1.2}
                  />
                </div>
                <div>
                  <p className="eyebrow">
                    GARTENWETTER · {weather?.locationName ?? location}
                  </p>
                  <h2>
                    {weather
                      ? `${Math.round(weather.current.temperature)}°C · ${weatherLabel(weather.current.code)}`
                      : "Wetter im Blick behalten"}
                  </h2>
                  <p>
                    {frost
                      ? "Frost in der Vorhersage – empfindliche Pflanzen schützen."
                      : "Lade die Vorhersage für deinen Standort und erkenne Frosttage frühzeitig."}
                  </p>
                  <button
                    className="button button-outline"
                    onClick={() => setSection("weather")}
                  >
                    Wetter öffnen <Icon name="arrow" size={16} />
                  </button>
                </div>
              </article>
            </section>
          </>
        ) : (
          <>
            <section className="subpage-header">
              <div>
                <p className="eyebrow">{title().eyebrow}</p>
                <h1>{title().title}</h1>
                <p>{title().description}</p>
              </div>
              {section === "plants" && (
                <button
                  className="button button-primary"
                  onClick={() => setShowAdd(true)}
                >
                  <Icon name="plus" size={20} /> Pflanze hinzufügen
                </button>
              )}
              {section === "journal" && (
                <button
                  className="button button-primary"
                  onClick={() => journalRef.current?.click()}
                >
                  <Icon name="camera" size={20} /> Moment festhalten
                </button>
              )}
              <input
                ref={journalRef}
                className="visually-hidden"
                type="file"
                accept="image/*"
                onChange={chooseJournalPhoto}
              />
            </section>
            {section === "plants" && (
              <section className="library-section">
                <div className="library-toolbar">
                  <label className="search-box">
                    <Icon name="search" size={19} />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Pflanzen durchsuchen …"
                      aria-label="Pflanzen durchsuchen"
                    />
                  </label>
                  <button className="filter-button">
                    <Icon name="filter" size={18} /> {plants.length} Pflanzen{" "}
                    <span>{filtered.length}</span>
                  </button>
                </div>
                <div className="category-row">
                  {categories.map((c) => (
                    <button
                      key={c}
                      className={`category-chip ${filter === c ? "active" : ""}`}
                      onClick={() => setFilter(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="plant-library-grid">
                  {filtered.map((p) => (
                    <article
                      className="library-plant-card paper-card library-clickable"
                      key={p.id}
                      onClick={() => {
                        setSelected(p);
                        setDraft({ ...p });
                      }}
                    >
                      <ImageCard plant={p} large />
                      <div className="library-card-body">
                        <div className="library-card-title">
                          <div>
                            <div className="library-label-row">
                              <span className="category-label">{p.category}</span>
                              {findCuratedPlantProfile(p.name) && (
                                <span className="profile-mini-badge">Pflegeprofil</span>
                              )}
                            </div>
                            <h2>{p.name}</h2>
                          </div>
                          <button
                            className="icon-button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(p);
                              setDraft({ ...p });
                            }}
                            aria-label={`${p.name} Details`}
                          >
                            <Icon name="more" size={20} />
                          </button>
                        </div>
                        <p className="plant-place">
                          <Icon name="location" size={15} />
                          {p.place}
                        </p>
                        <div className="detail-strip">
                          <span>
                            <Icon name="water" size={17} />
                            <small>Wasser</small>
                            <strong>{relative(p.nextWaterAt)}</strong>
                          </span>
                          <span>
                            <Icon name="sun" size={17} />
                            <small>Licht</small>
                            <strong>{p.light}</strong>
                          </span>
                        </div>
                        <div className="plant-card-footer">
                          <span>alle {p.waterInterval} Tage</span>
                          <span>
                            {
                              tasks.filter((t) => t.plantId === p.id && !t.done)
                                .length
                            }{" "}
                            offen
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                {!filtered.length && (
                  <div className="empty-state">
                    <span>
                      <Icon name="search" size={28} />
                    </span>
                    <h2>Keine Pflanze gefunden</h2>
                    <p>
                      Versuche einen anderen Suchbegriff oder lege eine neue
                      Pflanze an.
                    </p>
                    <button
                      className="button button-soft"
                      onClick={() => setShowAdd(true)}
                    >
                      <Icon name="plus" size={18} /> Pflanze hinzufügen
                    </button>
                  </div>
                )}
              </section>
            )}
            {section === "calendar" && (
              <section className="calendar-layout">
                <div className="calendar-card paper-card">
                  <div className="calendar-card-header">
                    <div>
                      <p className="eyebrow">DEIN MONAT</p>
                      <h2>
                        {new Intl.DateTimeFormat("de-DE", {
                          month: "long",
                          year: "numeric",
                        }).format(month)}
                      </h2>
                    </div>
                    <button
                      className="button button-soft"
                      onClick={() => setCalendarDate(today)}
                    >
                      Heute
                    </button>
                  </div>
                  <div className="weekday-row">
                    {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </div>
                  <div className="calendar-grid">
                    {calendarCells.map((day, i) => {
                      const k = day
                        ? keyOf(
                            new Date(
                              month.getFullYear(),
                              month.getMonth(),
                              day,
                            ),
                          )
                        : `blank-${i}`;
                      const count = day
                        ? tasks.filter((t) => keyOf(t.dueAt) === k).length
                        : 0;
                      return (
                        <button
                          disabled={!day}
                          key={k}
                          className={`calendar-day ${k === today ? "today" : ""} ${k === calendarDate ? "selected" : ""}`}
                          onClick={() => day && setCalendarDate(k)}
                        >
                          <span>{day ?? ""}</span>
                          {count > 0 && <i>{count}</i>}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <aside className="calendar-side">
                  <div className="paper-card selected-day-card">
                    <p className="eyebrow">AUSGEWÄHLTER TAG</p>
                    <h2>
                      {calendarDate === today
                        ? "Heute"
                        : new Intl.DateTimeFormat("de-DE", {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                          }).format(new Date(`${calendarDate}T12:00:00`))}
                    </h2>
                    <div className="selected-task-list">
                      {selectedTasks.map((t) => (
                        <button
                          className={`selected-task ${t.done ? "done" : ""}`}
                          key={t.id}
                          onClick={() => toggleTask(t.id)}
                        >
                          <span
                            className={`task-icon task-${taskIcon(t.type)}`}
                          >
                            <Icon name={taskIcon(t.type)} size={18} />
                          </span>
                          <span>
                            <strong>{t.plant}</strong>
                            <small>
                              {t.action} ·{" "}
                              {t.done ? "erledigt" : relative(t.dueAt)}
                            </small>
                          </span>
                          <span
                            className={t.done ? "check-dot" : "empty-check"}
                          >
                            {t.done && <Icon name="check" size={12} />}
                          </span>
                        </button>
                      ))}
                      {!selectedTasks.length && (
                        <div className="mini-empty">
                          <Icon name="sparkle" size={22} /> Für diesen Tag ist
                          noch nichts eingetragen.
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="paper-card calendar-tip">
                    <span className="heading-icon orange-icon">
                      <Icon name="sparkle" size={20} />
                    </span>
                    <div>
                      <p className="eyebrow">KLEINER RHYTHMUS</p>
                      <h3>Erledigt heißt nicht vergessen</h3>
                      <p>
                        Nach jedem Haken wird der nächste Wasser- oder
                        Düngetermin geplant.
                      </p>
                    </div>
                  </div>
                </aside>
              </section>
            )}
            {section === "weather" && (
              <section className="weather-layout">
                <div className="weather-main paper-card">
                  <form
                    className="weather-search"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void weatherLoad();
                    }}
                  >
                    <label className="search-box">
                      <Icon name="location" size={19} />
                      <input
                        value={location}
                        maxLength={120}
                        onChange={(e) => {
                          setLocation(e.target.value);
                          setWeather(null);
                        }}
                        aria-label="Standort für Wetter"
                      />
                    </label>
                    <button
                      className="button button-primary"
                      disabled={weatherBusy}
                    >
                      <Icon
                        name={weatherBusy ? "refresh" : "cloud"}
                        size={18}
                      />
                      {weatherBusy ? "Lädt …" : "Wetter laden"}
                    </button>
                  </form>
                  {weatherError && (
                    <div className="inline-alert warning" role="alert">
                      <Icon name="cloud" size={18} />
                      <span>{weatherError}</span>
                      <button
                        className="inline-retry"
                        onClick={() => void weatherLoad()}
                      >
                        Erneut versuchen
                      </button>
                    </div>
                  )}
                  {weather ? (
                    <>
                      <div className="weather-current">
                        <div>
                          <p className="eyebrow">{weather.locationName}</p>
                          <div className="temperature">
                            <Icon
                              name={weatherIcon(weather.current.code)}
                              size={44}
                            />
                            <strong>
                              {Math.round(weather.current.temperature)}°
                            </strong>
                            <span>C</span>
                          </div>
                          <p className="weather-description">
                            {weatherLabel(weather.current.code)} ·{" "}
                            {weather.timezone}
                          </p>
                          {weather.updatedAt && (
                            <small className="weather-updated">
                              Zuletzt aktualisiert:{" "}
                              {new Intl.DateTimeFormat("de-DE", {
                                hour: "2-digit",
                                minute: "2-digit",
                              }).format(new Date(weather.updatedAt))}{" "}
                              Uhr
                            </small>
                          )}
                        </div>
                        <div className="weather-facts">
                          <span>
                            <Icon name="droplet" size={18} />
                            {Math.round(weather.current.humidity)}% Luftfeuchte
                          </span>
                          <span>
                            <Icon name="cloud" size={18} />
                            {Math.round(weather.current.wind)} km/h Wind
                          </span>
                        </div>
                      </div>
                      <div className="forecast-grid">
                        {weather.daily.map((d) => (
                          <div
                            className={`forecast-day ${d.min <= 0 ? "frost-day" : ""}`}
                            key={d.date}
                          >
                            <strong>
                              {new Intl.DateTimeFormat("de-DE", {
                                weekday: "short",
                              }).format(new Date(`${d.date}T12:00:00`))}
                            </strong>
                            <Icon name={weatherIcon(d.code)} size={24} />
                            <span>
                              <b>{Math.round(d.max)}°</b>{" "}
                              <small>{Math.round(d.min)}°</small>
                            </span>
                            <small>{d.precipitation}% Regen</small>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="weather-empty">
                      <span className="weather-empty-icon">
                        <Icon name="cloud" size={52} />
                      </span>
                      <h2>Dein Gartenwetter ist bereit</h2>
                      <p>
                        Trage deinen Ort ein. Die Vorhersage kommt ohne Konto
                        direkt von Open-Meteo.
                      </p>
                      <button type="submit" className="button button-soft">
                        <Icon name="refresh" size={18} /> Vorhersage laden
                      </button>
                    </div>
                  )}
                </div>
                <aside className="weather-side">
                  <div
                    className={`frost-card paper-card ${frost ? "active" : ""}`}
                  >
                    <span className="heading-icon">
                      <Icon name="snow" size={24} />
                    </span>
                    <p className="eyebrow">FROSTWACHE</p>
                    <h2>
                      {frost ? "Frost möglich" : "Keine Frostnacht erkannt"}
                    </h2>
                    <p>
                      {frost
                        ? "Empfindliche Pflanzen wie Basilikum oder Tomaten nachts schützen."
                        : "In den nächsten sieben Tagen liegt die Tiefsttemperatur über 0 °C."}
                    </p>
                  </div>
                  <div className="paper-card weather-tips">
                    <p className="eyebrow">WETTER-TIPP</p>
                    <h3>Gießen nach Gefühl</h3>
                    <p>
                      Bei Regen pausiert der Wasserplan nicht automatisch. Prüfe
                      die Erde deiner Topfpflanzen kurz und öffne danach die
                      Tipps.
                    </p>
                    <button
                      className="text-link"
                      onClick={() => {
                        setAdviceTab("rain");
                        setSection("advice");
                      }}
                    >
                      Regen-Tipps öffnen <Icon name="arrow" size={16} />
                    </button>
                  </div>
                </aside>
              </section>
            )}
            {section === "check" && (
              <section className="check-layout">
                <div className="check-main paper-card">
                  <div
                    className="media-mode-toggle"
                    role="tablist"
                    aria-label="Analyseart"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mediaMode === "photo"}
                      className={mediaMode === "photo" ? "active" : ""}
                      onClick={() => {
                        setMediaMode("photo");
                        clearDiagnosisResult();
                      }}
                    >
                      <Icon name="camera" size={17} /> Fotoanalyse
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mediaMode === "video"}
                      className={mediaMode === "video" ? "active" : ""}
                      onClick={() => {
                        setMediaMode("video");
                        clearDiagnosisResult();
                      }}
                    >
                      <Icon name="video" size={17} /> Kurzvideo-Scan
                    </button>
                  </div>
                  {mediaMode === "video" ? (
                    <div className="video-upload">
                      {videoPreviewUrl ? (
                        <div className="video-preview">
                          <video
                            src={videoPreviewUrl}
                            controls
                            muted
                            playsInline
                            preload="metadata"
                            aria-label="Ausgewähltes Kurzvideo"
                          />
                          <button
                            className="icon-button"
                            onClick={clearVideoSelection}
                            aria-label="Kurzvideo entfernen"
                          >
                            <Icon name="close" size={19} />
                          </button>
                          <span className="video-duration">
                            <Icon name="video" size={15} />{" "}
                            {formatVideoDuration(videoDuration)}
                          </span>
                        </div>
                      ) : (
                        <button
                          className="photo-dropzone video-dropzone"
                          onClick={() => videoGalleryRef.current?.click()}
                        >
                          <span>
                            <Icon name="video" size={28} />
                          </span>
                          <strong>Kurzvideo auswählen</strong>
                          <small>
                            Zeige deine Pflanze kurz von mehreren Seiten
                          </small>
                        </button>
                      )}
                      <div className="photo-source-actions">
                        <button
                          className="button button-soft"
                          onClick={() => videoGalleryRef.current?.click()}
                        >
                          <Icon name="upload" size={17} /> Video auswählen
                        </button>
                        <button
                          className="button button-outline"
                          onClick={() => videoCameraRef.current?.click()}
                        >
                          <Icon name="video" size={17} /> Kamera
                        </button>
                      </div>
                      <input
                        ref={videoGalleryRef}
                        className="visually-hidden"
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                        onChange={chooseVideo}
                      />
                      <input
                        ref={videoCameraRef}
                        className="visually-hidden"
                        type="file"
                        accept="video/mp4,video/quicktime,.mp4,.mov"
                        capture="environment"
                        onChange={chooseVideo}
                      />
                      <div className="video-limit-note">
                        <Icon name="shield" size={16} /> Maximal 10 Sekunden ·
                        sechs Einzelbilder · Original bleibt im Browser
                      </div>
                    </div>
                  ) : (
                    <div className="check-upload">
                      {photo ? (
                        <div className="check-preview">
                          <img src={photo} alt="Deine Pflanze" />
                          <button
                            className="icon-button"
                            onClick={() => {
                              setPhoto("");
                              clearDiagnosisResult();
                            }}
                            aria-label="Foto entfernen"
                          >
                            <Icon name="close" size={19} />
                          </button>
                        </div>
                      ) : (
                        <button
                          className="photo-dropzone"
                          onClick={() => galleryRef.current?.click()}
                        >
                          <span>
                            <Icon name="camera" size={28} />
                          </span>
                          <strong>Foto aus Galerie hinzufügen</strong>
                          <small>
                            Ein Blatt, eine Blüte oder die ganze Pflanze
                          </small>
                        </button>
                      )}
                      <div className="photo-source-actions">
                        <button
                          className="button button-soft"
                          onClick={() => galleryRef.current?.click()}
                        >
                          <Icon name="upload" size={17} /> Galerie
                        </button>
                        <button
                          className="button button-outline"
                          onClick={() => cameraRef.current?.click()}
                        >
                          <Icon name="camera" size={17} /> Kamera
                        </button>
                      </div>
                      <input
                        ref={galleryRef}
                        className="visually-hidden"
                        type="file"
                        accept="image/*"
                        onChange={chooseCheckPhoto}
                      />
                    </div>
                  )}
                  <div className="check-copy">
                    <p className="eyebrow">
                      {mediaMode === "video"
                        ? "SCHRITT 1 · VIDEO & BEOBACHTUNG"
                        : "SCHRITT 1 · FOTO & BEOBACHTUNG"}
                    </p>
                    <h2>
                      {mediaMode === "video"
                        ? "Kurzvideo-Scan für deine Pflanze"
                        : "Echte Foto-KI für deine Pflanze"}
                    </h2>
                    <p>
                      {mediaMode === "video"
                        ? "Zeige die Pflanze bis zu zehn Sekunden aus mehreren Blickwinkeln. Die App erstellt lokal sechs Einzelbilder und lässt sie gemeinsam auswerten – das Originalvideo wird nicht übertragen."
                        : "Lade ein klares Foto hoch. Die KI nennt mögliche Pflanze, sichtbare Auffälligkeiten, nächste Schritte und Unsicherheiten – sie ersetzt keine Fachberatung."}
                    </p>
                    <label className="diagnosis-plant-select">
                      Pflanze, wenn bekannt
                      <select
                        value={diagnosisPlant}
                        onChange={(e) => {
                          setDiagnosisPlant(e.target.value);
                          clearDiagnosisResult();
                        }}
                      >
                        <option value="">Nicht ausgewählt</option>
                        {plants.length > 0 && (
                          <optgroup label="Meine Pflanzen">
                            {plants.map((p) => (
                              <option key={`own-${p.id}`} value={p.name}>
                                {p.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {plantOptions.map((group) => (
                          <optgroup key={group.category} label={group.category}>
                            {group.names.map((name) => (
                              <option
                                key={`${group.category}-${name}`}
                                value={name}
                              >
                                {name}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      <small className="diagnosis-select-note">
                        Eigene Pflanzen und häufige Garten-, Kräuter-, Zimmer-
                        und Zierpflanzen
                      </small>
                    </label>
                    <div className="symptom-grid">
                      {symptoms.map((s) => (
                        <button
                          type="button"
                          key={s}
                          className={`symptom-chip ${selectedSymptoms.includes(s) ? "active" : ""}`}
                          onClick={() => {
                            setSelectedSymptoms((x) =>
                              x.includes(s)
                                ? x.filter((y) => y !== s)
                                : [...x, s],
                            );
                            setCheckResult([]);
                            clearDiagnosisResult();
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <button
                      className="button button-primary check-run"
                      onClick={() =>
                        void (mediaMode === "video"
                          ? runVideoDiagnosis()
                          : runDiagnosis())
                      }
                      disabled={diagnosisBusy}
                    >
                      <Icon name="sparkle" size={19} />{" "}
                      {diagnosisBusy
                        ? mediaMode === "video"
                          ? "Video wird vorbereitet …"
                          : "Foto wird analysiert …"
                        : mediaMode === "video"
                          ? "Kurzvideo analysieren"
                          : "Foto-KI starten"}
                    </button>
                    {diagnosisError && (
                      <div className="inline-alert warning" role="alert">
                        <Icon name="clipboard" size={18} />
                        <span>{diagnosisError}</span>
                        <button
                          className="inline-retry"
                          onClick={retryDiagnosis}
                        >
                          Erneut versuchen
                        </button>
                      </div>
                    )}
                    {diagnosis && (
                      <div className="ai-result">
                        <div className="ai-result-heading">
                          <span className="heading-icon sage-icon">
                            <Icon name="sparkle" size={18} />
                          </span>
                          <div>
                            <p className="eyebrow">KI-EINSCHÄTZUNG</p>
                            <strong>
                              {analysisMedia === "video"
                                ? "Was in den Aufnahmen auffällt"
                                : "Was auf dem Foto auffällt"}
                            </strong>
                          </div>
                        </div>
                        <div className="ai-result-text">{diagnosis}</div>
                        <label className="diagnosis-note-field">
                          Eigene Beobachtung <span className="optional">optional</span>
                          <textarea
                            rows={3}
                            maxLength={4000}
                            value={diagnosisNote}
                            onChange={(e) => setDiagnosisNote(e.target.value)}
                            placeholder="Zum Beispiel: Pflanze umgestellt, weniger gegossen oder Schädlinge entfernt …"
                          />
                        </label>
                        <div className="diagnosis-result-actions">
                          <button
                            type="button"
                            className="button button-primary"
                            onClick={() => saveDiagnosisToJournal(false)}
                          >
                            <Icon name="journal" size={17} />
                            {diagnosisSavedId ? "Journal aktualisieren" : "Im Journal speichern"}
                          </button>
                          <button
                            type="button"
                            className="button button-outline"
                            onClick={() => saveDiagnosisToJournal(true)}
                          >
                            <Icon name="calendar" size={17} /> In 7 Tagen erneut prüfen
                          </button>
                          {diagnosisSavedId && (
                            <button
                              type="button"
                              className="text-link diagnosis-history-link"
                              onClick={openDiagnosisHistory}
                            >
                              Verlauf ansehen <Icon name="arrow" size={16} />
                            </button>
                          )}
                        </div>
                        {diagnosisSavedId && (
                          <p className="saved-diagnosis-note" role="status">
                            <Icon name="check" size={15} /> Diese Einschätzung ist im lokalen Journal gespeichert.
                          </p>
                        )}
                        <small>
                          Die KI liefert nur eine vorsichtige Orientierung. Bitte
                          gleiche sie mit deiner Beobachtung ab. Bei starkem Befall,
                          giftigen Pflanzen oder schneller Verschlechterung hilft
                          eine Gärtnerei oder fachkundige Beratung.
                        </small>
                      </div>
                    )}
                    <button
                      className="button button-outline check-run secondary-check"
                      onClick={runCheck}
                    >
                      <Icon name="clipboard" size={18} /> Schnellcheck anhand
                      der Symptome
                    </button>
                    {checkResult.length > 0 && (
                      <div className="result-inline">
                        <strong>Erste Orientierung</strong>
                        {checkResult.map((r) => (
                          <p key={r}>
                            <Icon name="check" size={15} />
                            {r}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <aside className="check-side">
                  <div className="paper-card check-intro">
                    <div className="note-illustration">
                      <Icon name="leaf" size={62} />
                    </div>
                    <p className="eyebrow">
                      {mediaMode === "video"
                        ? "BESSERE AUFNAHMEN"
                        : "BESSERE FOTOS"}
                    </p>
                    <h2>
                      {mediaMode === "video"
                        ? "Langsam schwenken, nah an die Blätter und gutes Licht."
                        : "Gutes Licht, Blattunterseite und etwas Abstand."}
                    </h2>
                    <p>
                      {mediaMode === "video"
                        ? "Bewege die Kamera ruhig und zeige Blattoberseite, Blattunterseite und den Standort. Kleine Detailfotos bleiben bei einzelnen Flecken genauer."
                        : "Fotografiere möglichst ohne Gegenlicht. Bei Schädlingen helfen zusätzlich Detailaufnahmen."}
                    </p>
                  </div>
                  <div className="paper-card safety-note">
                    <Icon name="shield" size={23} />
                    <div>
                      <strong>Datensparsam</strong>
                      <p>
                        {mediaMode === "video"
                          ? "Das Originalvideo bleibt im Browser. Für die Analyse werden sechs verkleinerte Einzelbilder übertragen. Erst wenn du „Im Journal speichern“ auswählst, bleibt ein repräsentatives Einzelbild lokal im Browser erhalten."
                          : "Das verkleinerte Bild wird erst beim Start der Analyse übertragen. Im Journal bleibt es nur dann lokal erhalten, wenn du das Speichern ausdrücklich auswählst."}
                      </p>
                    </div>
                  </div>
                </aside>
              </section>
            )}
            {section === "advice" && (
              <section className="advice-layout">
                <div
                  className="advice-tabs"
                  role="tablist"
                  aria-label="Pflanzen-Tipps"
                >
                  {(
                    [
                      ["companions", "Mischkultur"],
                      ["rain", "Regen"],
                      ["insects", "Insekten"],
                      ["growth", "Wachstum"],
                      ["methods", "Mittel"],
                    ] as Array<[AdviceTab, string]>
                  ).map(([id, label]) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={adviceTab === id}
                      key={id}
                      className={`advice-tab ${adviceTab === id ? "active" : ""}`}
                      onClick={() => setAdviceTab(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {adviceTab === "companions" ? (
                  <>
                    <div className="advice-feature paper-card">
                      <div>
                        <p className="eyebrow">
                          GUTE NACHBARN, WENIGER KONKURRENZ
                        </p>
                        <h2>Welche Pflanzen profitieren voneinander?</h2>
                        <p>
                          Die Empfehlungen sind ein Startpunkt. Licht, Boden,
                          Abstand und Pflege entscheiden immer mit.
                        </p>
                      </div>
                      <span className="advice-feature-icon">
                        <Icon name="plant" size={48} />
                      </span>
                    </div>
                    <div className="companion-grid">
                      {companionPairs.map((pair) => (
                        <article
                          className="companion-card paper-card"
                          key={pair.plant}
                        >
                          <div className="companion-card-head">
                            <span className="heading-icon leaf-icon">
                              <Icon name="plant" size={21} />
                            </span>
                            <div>
                              <p className="eyebrow">{pair.plant}</p>
                              <h3>Passt gut dazu</h3>
                            </div>
                          </div>
                          <div className="tag-list good-tags">
                            {pair.good.map((item) => (
                              <span key={item}>+ {item}</span>
                            ))}
                          </div>
                          <p className="advice-copy">
                            <strong>Vorteil:</strong> {pair.benefit}
                          </p>
                          <div className="companion-divider" />
                          <p className="eyebrow disadvantage-label">
                            ABSTAND HALTEN
                          </p>
                          <div className="tag-list avoid-tags">
                            {pair.avoid.map((item) => (
                              <span key={item}>− {item}</span>
                            ))}
                          </div>
                          <p className="advice-copy">
                            <strong>Nachteil:</strong> {pair.caution}
                          </p>
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="advice-feature paper-card">
                      <div>
                        <p className="eyebrow">
                          {adviceContent[adviceTab].eyebrow}
                        </p>
                        <h2>{adviceContent[adviceTab].title}</h2>
                        <p>{adviceContent[adviceTab].intro}</p>
                      </div>
                      <span className="advice-feature-icon">
                        <Icon
                          name={
                            adviceTab === "rain"
                              ? "cloud"
                              : adviceTab === "insects"
                                ? "leaf"
                                : adviceTab === "growth"
                                  ? "sparkle"
                                  : "shield"
                          }
                          size={48}
                        />
                      </span>
                    </div>
                    <div className="tip-card-grid">
                      {adviceContent[adviceTab].cards.map((card) => (
                        <article
                          className="tip-card paper-card"
                          key={card.title}
                        >
                          <span className="heading-icon sage-icon">
                            <Icon name={card.icon} size={22} />
                          </span>
                          <p className="eyebrow">{card.tag}</p>
                          <h3>{card.title}</h3>
                          <p>{card.text}</p>
                        </article>
                      ))}
                    </div>
                    {adviceTab === "methods" && (
                      <p className="advice-source-note">
                        <Icon name="shield" size={16} /> Bei
                        Pflanzenschutzmitteln in Deutschland immer aktuelle
                        Zulassung, Etikett, Wartezeit und Schutzmaßnahmen
                        prüfen.
                      </p>
                    )}
                  </>
                )}
              </section>
            )}
            {section === "journal" && (
              <section className="journal-layout">
                <div className="journal-compose paper-card">
                  <div className="compose-top">
                    <span className="heading-icon orange-icon">
                      <Icon name="sparkle" size={21} />
                    </span>
                    <div>
                      <p className="eyebrow">EIN MOMENT FÜR DICH</p>
                      <h2>Was möchtest du festhalten?</h2>
                    </div>
                  </div>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Zum Beispiel: Die erste Tomate ist heute rot geworden …"
                    rows={4}
                    maxLength={4000}
                  />
                  {journalPhoto && (
                    <div className="journal-photo-preview">
                      <img src={journalPhoto} alt="Vorschau" />
                      <button
                        className="icon-button"
                        onClick={() => setJournalPhoto("")}
                        aria-label="Foto entfernen"
                      >
                        <Icon name="close" size={17} />
                      </button>
                    </div>
                  )}
                  <label className="journal-plant-select">
                    Pflanze zuordnen
                    <select
                      value={journalPlant}
                      onChange={(e) => setJournalPlant(e.target.value)}
                    >
                      <option value="">Mein Garten</option>
                      {plants.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="compose-actions">
                    <button
                      className="button button-outline"
                      onClick={() => journalRef.current?.click()}
                    >
                      <Icon name="camera" size={18} /> Foto hinzufügen
                    </button>
                    <button
                      className="button button-primary"
                      onClick={journalSave}
                    >
                      Im Journal speichern <Icon name="arrow" size={17} />
                    </button>
                  </div>
                  <div className="diagnosis-compose-hint">
                    <Icon name="sparkle" size={17} />
                    <span>
                      KI-Einschätzungen speicherst du nach der Analyse direkt im
                      Pflanzen-Check – inklusive Verlauf und optionaler
                      Nachprüfung.
                    </span>
                    <button type="button" onClick={() => setSection("check")}>
                      Check öffnen
                    </button>
                  </div>
                </div>
                <div className="journal-stream">
                  <div className="stream-title">
                    <div>
                      <p className="eyebrow">DEINE ERINNERUNGEN & VERLÄUFE</p>
                      <h2>Dein Pflanzenweg</h2>
                    </div>
                    <span>
                      {visibleJournal.length} von {journal.length} Einträgen
                    </span>
                  </div>
                  <div className="diagnosis-summary-card paper-card">
                    <span className="heading-icon sage-icon">
                      <Icon name="clipboard" size={20} />
                    </span>
                    <div>
                      <strong>{diagnosisEntries.length} Diagnose-Verläufe</strong>
                      <p>
                        Beobachtung, KI-Einschätzung und Folgeprüfung bleiben
                        gemeinsam nachvollziehbar.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="button button-soft small-button"
                      onClick={() => setJournalFilter("diagnosis")}
                    >
                      Nur Diagnosen
                    </button>
                  </div>
                  <div className="journal-filter-bar" aria-label="Journal filtern">
                    <div className="journal-filter-tabs" role="tablist">
                      {(
                        [
                          ["all", "Alle"],
                          ["diagnosis", "Diagnosen"],
                          ["moments", "Momente"],
                        ] as Array<[JournalFilter, string]>
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={journalFilter === id}
                          className={journalFilter === id ? "active" : ""}
                          onClick={() => setJournalFilter(id)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <label>
                      <Icon name="plant" size={16} />
                      <select
                        value={journalPlantFilter}
                        onChange={(e) => setJournalPlantFilter(e.target.value)}
                        aria-label="Nach Pflanze filtern"
                      >
                        <option value="">Alle Pflanzen</option>
                        {plants.map((plant) => (
                          <option key={`journal-filter-${plant.id}`} value={plant.id}>
                            {plant.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {visibleJournal.map((j) => (
                    <article
                      className={`journal-entry ${j.kind === "diagnosis" ? "diagnosis-entry" : ""}`}
                      key={j.id}
                    >
                      <div className="timeline-dot" />
                      <div className="entry-date">{j.date}</div>
                      <div className="entry-card paper-card">
                        {j.image && (
                          <img
                            src={j.image}
                            alt={
                              j.kind === "diagnosis"
                                ? `Aufnahme zur Einschätzung von ${j.plant}`
                                : "Pflanzenmoment"
                            }
                          />
                        )}
                        <div className="entry-body">
                          <div className="entry-heading">
                            <div>
                              <div className="entry-label-row">
                                <span className="category-label">{j.plant}</span>
                                {j.kind === "diagnosis" && (
                                  <span className="diagnosis-badge">
                                    <Icon
                                      name={j.mediaType === "video" ? "video" : "camera"}
                                      size={13}
                                    />
                                    {j.mediaType === "video"
                                      ? "Videoanalyse"
                                      : "Fotoanalyse"}
                                  </span>
                                )}
                              </div>
                              <h3>{j.title}</h3>
                            </div>
                            <button
                              className="icon-button"
                              onClick={() => deleteJournalEntry(j)}
                              aria-label={`${j.title} löschen`}
                            >
                              <Icon name="close" size={17} />
                            </button>
                          </div>
                          {j.kind === "diagnosis" ? (
                            <>
                              {j.symptoms && j.symptoms.length > 0 && (
                                <div className="entry-symptoms" aria-label="Ausgewählte Symptome">
                                  {j.symptoms.map((symptom) => (
                                    <span key={`${j.id}-${symptom}`}>{symptom}</span>
                                  ))}
                                </div>
                              )}
                              <div className="entry-diagnosis-text">
                                <strong>KI-Einschätzung</strong>
                                <p>{j.diagnosis}</p>
                              </div>
                              <div className="entry-own-note">
                                <strong>Eigene Beobachtung</strong>
                                <p>{j.note}</p>
                              </div>
                              {j.followUpAt && (
                                <div className="follow-up-note">
                                  <Icon name="calendar" size={16} />
                                  <span>
                                    Nachprüfung: <strong>{relative(j.followUpAt)}</strong>
                                  </span>
                                </div>
                              )}
                              <div className="entry-actions">
                                <button
                                  type="button"
                                  className="button button-soft small-button"
                                  onClick={() => repeatDiagnosis(j)}
                                >
                                  <Icon name="refresh" size={16} /> Erneut prüfen
                                </button>
                                {j.plantId &&
                                  plants.some((plant) => plant.id === j.plantId) && (
                                    <button
                                      type="button"
                                      className="button button-outline small-button"
                                      onClick={() => {
                                        const plant = plants.find(
                                          (item) => item.id === j.plantId,
                                        );
                                        if (!plant) return;
                                        setSelected(plant);
                                        setDraft({ ...plant });
                                      }}
                                    >
                                      <Icon name="plant" size={16} /> Pflanzenakte
                                    </button>
                                  )}
                              </div>
                            </>
                          ) : (
                            <p>{j.note}</p>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                  {!visibleJournal.length && (
                    <div className="empty-state journal-empty">
                      <span>
                        <Icon name="journal" size={28} />
                      </span>
                      <h2>Für diesen Filter gibt es noch keinen Eintrag.</h2>
                      <p>
                        Halte einen Pflanzenmoment fest oder speichere die nächste
                        Foto- oder Videoanalyse im Journal.
                      </p>
                      <button
                        type="button"
                        className="button button-outline"
                        onClick={() => {
                          setJournalFilter("all");
                          setJournalPlantFilter("");
                        }}
                      >
                        Filter zurücksetzen
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}

            {section === "settings" && (
              <section className="settings-layout">
                <div className="settings-card paper-card">
                  <div className="settings-section">
                    <div className="setting-icon">
                      <Icon name="bell" size={20} />
                    </div>
                    <div className="setting-copy">
                      <h2>Pflegehinweise beim Öffnen</h2>
                      <p>
                        Zeige fällige Wasser-, Dünge- und Beobachtungstermine in
                        der Übersicht.
                      </p>
                    </div>
                    <button
                      className={`toggle ${notifications ? "on" : ""}`}
                      onClick={() => setNotifications((x) => !x)}
                      aria-label="Pflegehinweise umschalten"
                      aria-pressed={notifications}
                    >
                      <span />
                    </button>
                  </div>
                  <div className="settings-divider" />
                  <div className="settings-section">
                    <div className="setting-icon">
                      <Icon
                        name={theme === "dark" ? "sun" : "cloud"}
                        size={20}
                      />
                    </div>
                    <div className="setting-copy">
                      <h2>Darstellung</h2>
                      <p>
                        {theme === "dark"
                          ? "Dunkler Modus ist aktiv."
                          : "Heller Modus mit warmer Journal-Optik."}
                      </p>
                    </div>
                    <button
                      className="button button-soft small-button"
                      onClick={() =>
                        setTheme((x) => (x === "dark" ? "light" : "dark"))
                      }
                    >
                      {theme === "dark" ? "Hell" : "Dunkel"}
                    </button>
                  </div>
                  <div className="settings-divider" />
                  <div className="settings-section settings-location">
                    <div className="setting-icon">
                      <Icon name="location" size={20} />
                    </div>
                    <div className="setting-copy">
                      <h2>Mein Standort</h2>
                      <p>Nur für die Wetterabfrage bei Open-Meteo.</p>
                      <input
                        value={location}
                        maxLength={120}
                        onChange={(e) => {
                          setLocation(e.target.value);
                          setWeather(null);
                        }}
                        aria-label="Mein Standort"
                      />
                    </div>
                    <button
                      className="setting-arrow"
                      onClick={() => setSection("weather")}
                      aria-label="Wetter öffnen"
                    >
                      <Icon name="arrow" size={19} />
                    </button>
                  </div>
                  <div className="settings-divider" />
                  <div className="settings-section">
                    <div className="setting-icon">
                      <Icon name="install" size={20} />
                    </div>
                    <div className="setting-copy">
                      <h2>Als App installieren</h2>
                      <p>
                        {installable
                          ? "Installation ist für dieses Gerät verfügbar."
                          : "Nutze das Browser-Menü, falls kein Button erscheint."}
                      </p>
                    </div>
                    {installable ? (
                      <button
                        className="button button-soft small-button"
                        onClick={() => void install()}
                      >
                        Installieren
                      </button>
                    ) : (
                      <span className="setting-value">PWA bereit</span>
                    )}
                  </div>
                  <div className="settings-divider" />
                  <div className="settings-section">
                    <div className="setting-icon">
                      <Icon name="download" size={20} />
                    </div>
                    <div className="setting-copy">
                      <h2>Backup & Gerätewechsel</h2>
                      <p>
                        Die Netlify-Version speichert deine Daten lokal in
                        diesem Browser. Für ein anderes Gerät exportieren und
                        dort wieder importieren.
                      </p>
                    </div>
                    <div className="data-actions">
                      <button
                        className="button button-outline small-button"
                        onClick={exportData}
                      >
                        <Icon name="download" size={16} /> Exportieren
                      </button>
                      <button
                        className="button button-soft small-button"
                        onClick={() => importRef.current?.click()}
                      >
                        <Icon name="upload" size={16} /> Importieren
                      </button>
                    </div>
                    <input
                      ref={importRef}
                      className="visually-hidden"
                      type="file"
                      accept="application/json,.json"
                      onChange={importData}
                    />
                  </div>
                  {dataStatus && (
                    <p className="data-status" role="status">
                      {dataStatus}
                    </p>
                  )}
                  <div className="settings-divider" />
                  <div className="settings-section settings-danger">
                    <div className="setting-icon">
                      <Icon name="refresh" size={20} />
                    </div>
                    <div className="setting-copy">
                      <h2>Beispielgarten</h2>
                      <p>
                        Setzt die lokalen Inhalte auf einen kleinen
                        Beispielgarten zurück.
                      </p>
                    </div>
                    <button
                      className="button button-outline small-button"
                      onClick={resetDemoGarden}
                    >
                      Zurücksetzen
                    </button>
                  </div>
                  <div className="settings-section settings-danger">
                    <div className="setting-icon">
                      <Icon name="close" size={20} />
                    </div>
                    <div className="setting-copy">
                      <h2>Lokale Daten löschen</h2>
                      <p>
                        Löscht Pflanzen, Aufgaben, Journal und gespeicherte
                        Fotos aus diesem Browser.
                      </p>
                    </div>
                    <button
                      className="button button-danger small-button"
                      onClick={clearAllData}
                    >
                      Alles löschen
                    </button>
                  </div>
                  <div className="settings-divider" />
                  <div className="legal-settings-block">
                    <div className="privacy-heading">
                      <span className="heading-icon sage-icon">
                        <Icon name="book" size={18} />
                      </span>
                      <div>
                        <p className="eyebrow">TRANSPARENT & ERREICHBAR</p>
                        <h2>Rechtliches und Feedback</h2>
                      </div>
                    </div>
                    <div className="legal-link-grid">
                      <button type="button" onClick={() => setLegalView("privacy")}>
                        <Icon name="shield" size={18} />
                        <span>
                          <strong>Datenschutz</strong>
                          <small>Lokale Daten, KI und Wetter</small>
                        </span>
                        <Icon name="chevron" size={16} />
                      </button>
                      <button type="button" onClick={() => setLegalView("imprint")}>
                        <Icon name="user" size={18} />
                        <span>
                          <strong>Impressum</strong>
                          <small>Anbieter und Kontakt</small>
                        </span>
                        <Icon name="chevron" size={16} />
                      </button>
                      <button type="button" onClick={() => setLegalView("feedback")}>
                        <Icon name="journal" size={18} />
                        <span>
                          <strong>Feedback geben</strong>
                          <small>Ohne automatische Fotoübertragung</small>
                        </span>
                        <Icon name="chevron" size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="privacy-panel">
                    <div className="privacy-heading">
                      <span className="heading-icon sage-icon">
                        <Icon name="shield" size={18} />
                      </span>
                      <div>
                        <p className="eyebrow">DATENSCHUTZ AUF EINEN BLICK</p>
                        <h2>Was Garden Companion speichert</h2>
                      </div>
                    </div>
                    <ul>
                      <li>
                        Pflanzen, Pflegeplan, Journal und Einstellungen bleiben
                        grundsätzlich lokal in deinem Browser.
                      </li>
                      <li>
                        Fotos beziehungsweise sechs verkleinerte Videobilder
                        werden nur nach deinem ausdrücklichen Start über das
                        Garden-Backend an OpenAI übertragen. Das Originalvideo
                        bleibt im Browser.
                      </li>
                      <li>
                        Ein Analysebild bleibt nur dann lokal im Journal, wenn du
                        „Im Journal speichern“ auswählst. Für Wetterdaten wird der
                        eingegebene Ort an Open-Meteo gesendet; GPS wird nicht
                        verwendet.
                      </li>
                      <li>
                        Export, Import und „Alles löschen“ geben dir die
                        Kontrolle über deine lokalen Daten.
                      </li>
                    </ul>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setLegalView("privacy")}
                    >
                      Ausführliche Datenschutzhinweise <Icon name="arrow" size={16} />
                    </button>
                  </div>
                </div>
                <aside className="settings-note">
                  <div className="note-illustration">
                    <Icon name="plant" size={74} />
                  </div>
                  <p className="eyebrow">KLEINER TIPP</p>
                  <h2>Dein Garten muss nicht perfekt sein.</h2>
                  <p>
                    Garden Companion hilft dir, aufmerksam zu bleiben – Schritt
                    für Schritt und Pflanze für Pflanze.
                  </p>
                </aside>
              </section>
            )}
          </>
        )}
      </main>
      <footer className="app-footer">
        <span>Garden Companion V1.1 · lokale Netlify-Version</span>
        <nav aria-label="Rechtliche Hinweise">
          <button type="button" onClick={() => setLegalView("privacy")}>
            Datenschutz
          </button>
          <button type="button" onClick={() => setLegalView("imprint")}>
            Impressum
          </button>
          <button type="button" onClick={() => setLegalView("feedback")}>
            Feedback
          </button>
        </nav>
      </footer>
      <nav className="mobile-nav" aria-label="Mobile Navigation">
        {nav.map((item) => (
          <button
            key={item.id}
            className={section === item.id ? "active" : ""}
            onClick={() => setSection(item.id)}
          >
            <Icon name={item.icon} size={19} />
            <span>{item.label}</span>
          </button>
        ))}
        <button
          className={section === "settings" ? "active" : ""}
          onClick={() => setSection("settings")}
        >
          <Icon name="settings" size={19} />
          <span>Mehr</span>
        </button>
      </nav>
      {showAdd && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setShowAdd(false)}
        >
          <section
            className="add-modal wide-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-title"
          >
            <div className="modal-header">
              <div>
                <p className="eyebrow">DEIN GARTEN</p>
                <h2 id="add-title">Pflanze hinzufügen</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setShowAdd(false)}
                aria-label="Schließen"
              >
                <Icon name="close" size={21} />
              </button>
            </div>
            <form onSubmit={addPlant}>
              <div className="form-two-col">
                <label>
                  Pflanzenname
                  <input
                    autoFocus
                    required
                    maxLength={120}
                    value={newPlant.name}
                    list="garden-plant-names"
                    onChange={(e) => updateNewPlantName(e.target.value)}
                    placeholder="z. B. Zitronenbaum"
                  />
                  <datalist id="garden-plant-names">
                    {plantCatalog.flatMap((group) =>
                      group.names.map((name) => (
                        <option key={`plant-name-${name}`} value={name} />
                      )),
                    )}
                  </datalist>
                </label>
                <label>
                  Kategorie
                  <select
                    value={newPlant.category}
                    onChange={(e) => {
                      const c = e.target.value as Category;
                      const profile = getPlantProfile("", c);
                      setNewPlant({
                        ...newPlant,
                        category: c,
                        light: profile.light,
                        water: String(profile.waterInterval),
                        fertilizer: String(profile.fertilizerInterval),
                      });
                    }}
                  >
                    {categories.slice(1).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Standort
                  <input
                    maxLength={120}
                    value={newPlant.place}
                    onChange={(e) =>
                      setNewPlant({ ...newPlant, place: e.target.value })
                    }
                    placeholder="z. B. Wohnzimmer"
                  />
                </label>
                <label>
                  Licht
                  <select
                    value={newPlant.light}
                    onChange={(e) =>
                      setNewPlant({
                        ...newPlant,
                        light: e.target.value as Light,
                      })
                    }
                  >
                    {lights.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Wasser-Intervall <span className="optional">Tage</span>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={newPlant.water}
                    onChange={(e) =>
                      setNewPlant({ ...newPlant, water: e.target.value })
                    }
                  />
                </label>
                <label>
                  Dünge-Intervall <span className="optional">Tage</span>
                  <input
                    type="number"
                    min="7"
                    max="120"
                    value={newPlant.fertilizer}
                    onChange={(e) =>
                      setNewPlant({ ...newPlant, fertilizer: e.target.value })
                    }
                  />
                </label>
              </div>
              {newPlantProfile && (
                <div className="profile-preview" role="status">
                  <div className="profile-preview-heading">
                    <span className="heading-icon sage-icon">
                      <Icon name="leaf" size={18} />
                    </span>
                    <div>
                      <p className="eyebrow">PFLEGEPROFIL ERKANNT</p>
                      <strong>{newPlantProfile.name}</strong>
                    </div>
                    <button
                      type="button"
                      className="button button-soft small-button"
                      onClick={applyNewPlantProfile}
                    >
                      Startwerte übernehmen
                    </button>
                  </div>
                  <div className="profile-facts">
                    <span>
                      <Icon name="sun" size={16} /> {newPlantProfile.light}
                    </span>
                    <span>
                      <Icon name="water" size={16} /> Gießen etwa alle {newPlantProfile.waterInterval} Tage
                    </span>
                    <span>
                      <Icon name="leaf" size={16} /> Düngen etwa alle {newPlantProfile.fertilizerInterval} Tage
                    </span>
                  </div>
                  <p>
                    <strong>Geeigneter Platz:</strong> {newPlantProfile.place}
                  </p>
                  <p className="profile-adjust-note">
                    Startwerte sind keine starren Regeln: Jahreszeit, Topfgröße,
                    Erde und Raumklima können den tatsächlichen Bedarf verändern.
                  </p>
                </div>
              )}
              <label>
                Notiz
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={newPlant.notes}
                  onChange={(e) =>
                    setNewPlant({ ...newPlant, notes: e.target.value })
                  }
                  placeholder="Was möchtest du dir merken?"
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => setShowAdd(false)}
                >
                  Abbrechen
                </button>
                <button className="button button-primary" type="submit">
                  <Icon name="plus" size={18} /> Hinzufügen
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {selected && draft && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelected(null);
              setDraft(null);
            }
          }}
        >
          <section
            className="add-modal wide-modal detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-title"
          >
            <div className="modal-header">
              <div>
                <p className="eyebrow">PFLANZENAKTE</p>
                <h2 id="detail-title">{draft.name}</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => {
                  setSelected(null);
                  setDraft(null);
                }}
                aria-label="Schließen"
              >
                <Icon name="close" size={21} />
              </button>
            </div>
            <div className="detail-modal-grid">
              <div>
                <ImageCard plant={draft} large />
                <button
                  className="button button-soft photo-change-button"
                  onClick={() => plantPhotoRef.current?.click()}
                >
                  <Icon name="camera" size={17} /> Foto ändern
                </button>
                <input
                  ref={plantPhotoRef}
                  className="visually-hidden"
                  type="file"
                  accept="image/*"
                  onChange={choosePlantPhoto}
                />
              </div>
              <form onSubmit={savePlant}>
                <label>
                  Standort
                  <input
                    value={draft.place}
                    maxLength={120}
                    onChange={(e) =>
                      setDraft({ ...draft, place: e.target.value })
                    }
                  />
                </label>
                <label>
                  Licht
                  <select
                    value={draft.light}
                    onChange={(e) =>
                      setDraft({ ...draft, light: e.target.value as Light })
                    }
                  >
                    {lights.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                </label>
                <div className="form-two-col">
                  <label>
                    Gießen alle Tage
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={draft.waterInterval}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          waterInterval: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    Düngen alle Tage
                    <input
                      type="number"
                      min="7"
                      max="120"
                      value={draft.fertilizerInterval}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          fertilizerInterval: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
                {draftProfile && (
                  <div className="profile-detail-card">
                    <div className="profile-detail-heading">
                      <div>
                        <p className="eyebrow">
                          {draftProfile.source === "curated"
                            ? "PFLANZENSPEZIFISCHES PROFIL"
                            : "KATEGORIE-STARTPROFIL"}
                        </p>
                        <h3>Pflegewissen für {draftProfile.name}</h3>
                      </div>
                      <button
                        type="button"
                        className="button button-soft small-button"
                        onClick={applyDraftProfile}
                      >
                        Startwerte übernehmen
                      </button>
                    </div>
                    <div className="profile-facts compact">
                      <span>
                        <Icon name="sun" size={15} /> {draftProfile.light}
                      </span>
                      <span>
                        <Icon name="water" size={15} /> alle {draftProfile.waterInterval} Tage
                      </span>
                      <span>
                        <Icon name="leaf" size={15} /> Dünger alle {draftProfile.fertilizerInterval} Tage
                      </span>
                    </div>
                    <dl className="profile-knowledge">
                      <div>
                        <dt>Standort</dt>
                        <dd>{draftProfile.place}</dd>
                      </div>
                      <div>
                        <dt>Winter</dt>
                        <dd>{draftProfile.winter}</dd>
                      </div>
                      <div>
                        <dt>Typische Probleme</dt>
                        <dd>{draftProfile.problems.join(" · ")}</dd>
                      </div>
                      <div>
                        <dt>Pflegehinweise</dt>
                        <dd>{draftProfile.tips.join(" ")}</dd>
                      </div>
                    </dl>
                  </div>
                )}
                <label>
                  Notizen
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={draft.notes}
                    onChange={(e) =>
                      setDraft({ ...draft, notes: e.target.value })
                    }
                  />
                </label>
                <p className="next-date-note">
                  <Icon name="calendar" size={17} /> Nächster Termin:{" "}
                  {relative(draft.nextWaterAt)}
                </p>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="button button-danger small-button"
                    onClick={() => deletePlant(draft)}
                  >
                    Pflanze löschen
                  </button>
                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => {
                      setSelected(null);
                      setDraft(null);
                    }}
                  >
                    Abbrechen
                  </button>
                  <button className="button button-primary" type="submit">
                    Änderungen speichern
                  </button>
                </div>
              </form>
            </div>
          </section>
        </div>
      )}
      {legalView && (
        <div
          className="modal-backdrop legal-backdrop"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setLegalView(null)}
        >
          <section
            className="add-modal wide-modal legal-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-title"
          >
            <div className="modal-header legal-modal-header">
              <div>
                <p className="eyebrow">GARDEN COMPANION V1.1</p>
                <h2 id="legal-title">
                  {legalView === "privacy"
                    ? "Datenschutzhinweise"
                    : legalView === "imprint"
                      ? "Impressum"
                      : "Feedback geben"}
                </h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setLegalView(null)}
                aria-label="Schließen"
              >
                <Icon name="close" size={21} />
              </button>
            </div>
            {legalView === "privacy" && (
              <div className="legal-content">
                <p className="legal-intro">
                  Garden Companion ist bewusst lokal aufgebaut: Pflanzen,
                  Pflegeplan, Journal, Diagnoseverlauf und Bilder bleiben
                  grundsätzlich in diesem Browser. Externe Übertragungen erfolgen
                  nur für ausdrücklich gestartete Online-Funktionen.
                </p>
                <div className="legal-callout">
                  <Icon name="shield" size={21} />
                  <div>
                    <strong>Keine automatische Cloud-Synchronisierung</strong>
                    <p>
                      Ohne Export existiert keine geräteübergreifende Kopie deiner
                      Gartendaten. Löschen im Browser entfernt deshalb auch deinen
                      einzigen lokalen Stand.
                    </p>
                  </div>
                </div>
                <div className="legal-section-grid">
                  <section>
                    <h3>1. Verantwortlicher</h3>
                    <p>
                      Salman Marzouka, Frankfurt am Main, Deutschland<br />
                      E-Mail: salman.marzouka@outlook.de<br />
                      Telefon: 0174 7777226
                    </p>
                  </section>
                  <section>
                    <h3>2. Lokaler Browser-Speicher</h3>
                    <p>
                      Pflanzendaten, Aufgaben, Einstellungen und Textinhalte
                      werden in Local Storage gespeichert. Lokale Fotos liegen
                      nach Möglichkeit in IndexedDB. Export und Import erfolgen
                      ausschließlich auf deine Aktion.
                    </p>
                  </section>
                  <section>
                    <h3>3. Hosting durch Netlify</h3>
                    <p>
                      Beim Abruf der Website können für Auslieferung, Sicherheit
                      und Fehleranalyse technische Zugriffsdaten wie IP-Adresse,
                      Zeitpunkt, Browser- und Geräteinformationen bei Netlify
                      verarbeitet werden.
                    </p>
                  </section>
                  <section>
                    <h3>4. Foto- und Videoanalyse mit OpenAI</h3>
                    <p>
                      Erst wenn du „Foto-KI starten“ oder „Kurzvideo analysieren“
                      auswählst, sendet das Garden-Backend das verkleinerte Foto
                      beziehungsweise sechs verkleinerte Einzelbilder, den
                      gewählten Pflanzennamen und Symptome an OpenAI. Das
                      Originalvideo wird nicht übertragen.
                    </p>
                    <p>
                      Eine Analyse wird nicht automatisch im Journal gespeichert.
                      Nach ausdrücklichem Speichern bleibt bei Videos nur ein
                      repräsentatives Einzelbild lokal erhalten. Vor einem
                      öffentlichen Betrieb müssen API-Vertrag,
                      Datenverarbeitungsbedingungen und gewünschte
                      Aufbewahrungseinstellungen geprüft werden.
                    </p>
                  </section>
                  <section>
                    <h3>5. Wetterdaten mit Open-Meteo</h3>
                    <p>
                      Für eine Wetterabfrage wird der von dir eingetragene Ort an
                      die Geocoding- und Wetter-Schnittstellen von Open-Meteo
                      übermittelt. Garden Companion fragt keinen GPS-Standort ab.
                      Für eine gewerbliche Veröffentlichung muss die passende
                      Open-Meteo-Lizenz beziehungsweise Kundenanbindung geprüft
                      und eingerichtet werden.
                    </p>
                  </section>
                  <section>
                    <h3>6. Kein Werbe-Tracking</h3>
                    <p>
                      Garden Companion enthält in diesem Projektstand keine
                      Werbeprofile, keine Social-Media-Pixel und keine eigene
                      Nutzeranalyse. Technisch notwendige Browser-Speicher dienen
                      der App-Funktion.
                    </p>
                  </section>
                  <section>
                    <h3>7. Speicherdauer und Löschen</h3>
                    <p>
                      Lokale Daten bleiben erhalten, bis du sie in den
                      Einstellungen löschst, den Browser-Speicher entfernst oder
                      die Website-Daten durch den Browser gelöscht werden. Ein
                      vorheriger Export kann unabhängig davon weiterbestehen.
                    </p>
                  </section>
                  <section>
                    <h3>8. Kontakt und Rechte</h3>
                    <p>
                      Fragen zu extern verarbeiteten Daten kannst du an die oben
                      genannte E-Mail-Adresse richten. Lokale App-Daten kann der
                      Betreiber nicht aus der Ferne einsehen, berichtigen oder
                      löschen, weil sie nicht auf einem Garden-Konto gespeichert
                      werden.
                    </p>
                  </section>
                </div>
                <div className="legal-links">
                  <a
                    href="https://www.forgecode.de/datenschutz.html"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Zentrale ForgeCode-Datenschutzerklärung
                  </a>
                  <a
                    href="https://openai.com/policies/privacy-policy/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Datenschutz bei OpenAI
                  </a>
                  <a
                    href="https://open-meteo.com/en/terms"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Bedingungen von Open-Meteo
                  </a>
                  <a
                    href="https://www.netlify.com/privacy/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Datenschutz bei Netlify
                  </a>
                </div>
                <p className="legal-version-note">
                  Stand: 27. Juli 2026. Vor einer breiten gewerblichen
                  Veröffentlichung sollte die konkrete Einbindung der Anbieter
                  und der vollständige Rechtstext juristisch geprüft werden.
                </p>
              </div>
            )}
            {legalView === "imprint" && (
              <div className="legal-content imprint-content">
                <p className="legal-intro">
                  Anbieterkennzeichnung für Garden Companion als Angebot im
                  ForgeCode-Portfolio.
                </p>
                <div className="imprint-card">
                  <p className="eyebrow">ANBIETER</p>
                  <h3>Salman Marzouka</h3>
                  <p>Frankfurt am Main, Deutschland</p>
                  <p>
                    E-Mail: <a href="mailto:salman.marzouka@outlook.de">salman.marzouka@outlook.de</a><br />
                    Telefon: <a href="tel:+491747777226">0174 7777226</a>
                  </p>
                  <p>
                    Die vollständige ladungsfähige Anschrift wird auf berechtigte
                    Anfrage mitgeteilt.
                  </p>
                </div>
                <section>
                  <h3>Verantwortlich für Inhalte</h3>
                  <p>
                    Verantwortlich gemäß § 18 Abs. 2 MStV: Salman Marzouka,
                    Frankfurt am Main.
                  </p>
                </section>
                <section>
                  <h3>Haftungshinweis</h3>
                  <p>
                    Die Pflegeprofile und KI-Einschätzungen dienen der
                    Orientierung. Sie ersetzen keine sichere botanische,
                    gärtnerische, medizinische oder toxikologische Fachberatung.
                    Externe Links führen zu Angeboten, auf deren Inhalte der
                    Betreiber keinen fortlaufenden Einfluss hat.
                  </p>
                </section>
                <section>
                  <h3>Verbraucherstreitbeilegung</h3>
                  <p>
                    Der Anbieter ist nicht bereit oder verpflichtet, an einem
                    Streitbeilegungsverfahren vor einer
                    Verbraucherschlichtungsstelle teilzunehmen.
                  </p>
                </section>
                <div className="legal-links">
                  <a
                    href="https://www.forgecode.de/impressum.html"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Zentrales ForgeCode-Impressum öffnen
                  </a>
                </div>
                <p className="legal-version-note">Stand: 27. Juli 2026.</p>
              </div>
            )}
            {legalView === "feedback" && (
              <div className="legal-content feedback-content">
                <p className="legal-intro">
                  Beschreibe kurz, was funktioniert, was dich stört oder welches
                  Alltagsproblem Garden Companion als Nächstes lösen soll.
                </p>
                <label>
                  Dein Feedback
                  <textarea
                    autoFocus
                    rows={8}
                    maxLength={3000}
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    placeholder="Zum Beispiel: Beim Diagnoseverlauf würde mir ein direkter Vorher-Nachher-Vergleich helfen …"
                  />
                  <small>{feedbackMessage.length}/3000 Zeichen</small>
                </label>
                <div className="legal-callout feedback-safety">
                  <Icon name="shield" size={21} />
                  <div>
                    <strong>Keine Pflanzenfotos im Feedback</strong>
                    <p>
                      Garden Companion überträgt hier nichts automatisch. Der
                      E-Mail-Button öffnet nur einen Textentwurf in deinem
                      E-Mail-Programm; Journal, Standort und Bilder werden nicht
                      angehängt.
                    </p>
                  </div>
                </div>
                <div className="modal-actions feedback-actions">
                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => void copyFeedback()}
                  >
                    <Icon name="clipboard" size={17} /> Text kopieren
                  </button>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={openFeedbackEmail}
                  >
                    <Icon name="arrow" size={17} /> E-Mail-Entwurf öffnen
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <span className="toast-check">
            <Icon name="check" size={14} />
          </span>
          {toast}
        </div>
      )}
    </div>
  );
}
