"use client";

/* eslint-disable @next/next/no-img-element */

import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

type Section =
  | "overview"
  | "plants"
  | "calendar"
  | "weather"
  | "check"
  | "advice"
  | "journal"
  | "settings";
type Category = "Gemüse" | "Obst" | "Kräuter" | "Zimmerpflanze" | "Zierpflanze";
type Light = "Viel Sonne" | "Hell" | "Indirekt" | "Halbschatten" | "Schatten";
type TaskType = "water" | "fertilize" | "inspect" | "light";
type Theme = "light" | "dark";
type AdviceTab = "companions" | "rain" | "insects" | "growth" | "methods";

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
};
type JournalEntry = {
  id: string;
  date: string;
  title: string;
  note: string;
  plant: string;
  plantId?: string;
  image?: string;
};
type Weather = {
  locationName: string;
  timezone: string;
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
  | "thermometer";

const DAY = 86_400_000;
const MAX_SOURCE_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_DATA_URL_LENGTH = 4_400_000;
const MAX_IMPORT_BYTES = 25 * 1024 * 1024;
const MAX_PLANTS = 200;
const MAX_TASKS = 600;
const MAX_JOURNAL_ENTRIES = 500;
const IMAGE_DATA_URL_RE =
  /^data:image\/(?:jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i;
const STORAGE_KEYS = {
  plants: "garden-companion-plants",
  tasks: "garden-companion-tasks",
  journal: "garden-companion-journal",
  notifications: "garden-companion-notifications",
  location: "garden-companion-location",
  weather: "garden-companion-weather",
  theme: "garden-companion-theme",
} as const;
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
const plantCatalog: Array<{ category: Category; names: string[] }> = [
  {
    category: "Gemüse",
    names: [
      "Tomate",
      "Paprika",
      "Chili",
      "Gurke",
      "Zucchini",
      "Kürbis",
      "Karotte",
      "Radieschen",
      "Salat",
      "Kartoffel",
      "Bohne",
      "Erbse",
      "Kohlrabi",
      "Brokkoli",
      "Blumenkohl",
      "Spinat",
      "Mangold",
      "Zwiebel",
      "Knoblauch",
    ],
  },
  {
    category: "Obst",
    names: [
      "Erdbeere",
      "Himbeere",
      "Johannisbeere",
      "Heidelbeere",
      "Apfelbaum",
      "Birnbaum",
      "Kirschbaum",
      "Pflaumenbaum",
      "Zitronenbaum",
      "Orangenbaum",
    ],
  },
  {
    category: "Kräuter",
    names: [
      "Basilikum",
      "Petersilie",
      "Schnittlauch",
      "Minze",
      "Rosmarin",
      "Thymian",
      "Oregano",
      "Salbei",
      "Koriander",
      "Dill",
      "Zitronenmelisse",
    ],
  },
  {
    category: "Zimmerpflanze",
    names: [
      "Monstera",
      "Efeutute",
      "Bogenhanf",
      "Ficus",
      "Gummibaum",
      "Calathea",
      "Philodendron",
      "Glücksfeder",
      "Friedenslilie",
      "Orchidee",
      "Aloe vera",
      "Drachenbaum",
      "Yucca",
      "Zimmerpalme",
      "Weihnachtskaktus",
      "Kaktus",
      "Sukkulente",
    ],
  },
  {
    category: "Zierpflanze",
    names: [
      "Lavendel",
      "Rose",
      "Hortensie",
      "Sonnenblume",
      "Tulpe",
      "Geranie",
      "Petunie",
      "Hibiskus",
      "Oleander",
      "Fuchsie",
      "Azalee",
      "Rhododendron",
      "Dahlie",
      "Narzisse",
      "Chrysantheme",
      "Begonie",
    ],
  },
];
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
function safeText(value: unknown, maxLength: number, fallback = "") {
  return typeof value === "string"
    ? value
        .replace(/\u0000/g, "")
        .trim()
        .slice(0, maxLength) || fallback
    : fallback;
}
function safeIso(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? value : fallback;
}
function safeImage(value: unknown) {
  if (typeof value !== "string") return undefined;
  if (/^\/assets\/[a-z0-9._/-]+$/i.test(value) && !value.includes(".."))
    return value;
  if (
    value.length <= MAX_IMAGE_DATA_URL_LENGTH &&
    IMAGE_DATA_URL_RE.test(value)
  )
    return value;
  return undefined;
}
function readStored<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15_000,
) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted)
      throw new Error("Die Anfrage dauert zu lange. Bitte erneut versuchen.");
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}
function journalFrom(raw: unknown, index: number): JournalEntry {
  const x = (raw ?? {}) as Record<string, unknown>;
  const image = safeImage(x.image);
  return {
    id: safeText(x.id, 120, `entry-${index}`),
    date: safeText(x.date, 80, todayText()),
    title: safeText(x.title, 120, "Gartenmoment"),
    note: safeText(
      x.note,
      1600,
      "Heute habe ich meinen Pflanzen Zeit geschenkt.",
    ),
    plant: safeText(x.plant, 120, "Mein Garten"),
    plantId: safeText(x.plantId, 120) || undefined,
    image,
  };
}
function weatherFrom(raw: unknown): Weather | null {
  const x = (raw ?? {}) as Record<string, unknown>;
  const current = (x.current ?? {}) as Record<string, unknown>;
  const daily = Array.isArray(x.daily) ? x.daily : [];
  const number = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) ? value : null;
  const currentValues = {
    temperature: number(current.temperature),
    humidity: number(current.humidity),
    wind: number(current.wind),
    code: number(current.code),
  };
  if (Object.values(currentValues).some((value) => value === null)) return null;
  const normalizedDaily = daily
    .map((entry) => {
      const item = (entry ?? {}) as Record<string, unknown>;
      const min = number(item.min);
      const max = number(item.max);
      const precipitation = number(item.precipitation);
      const code = number(item.code);
      const date = safeText(item.date, 20);
      return min === null ||
        max === null ||
        precipitation === null ||
        code === null ||
        !date
        ? null
        : { date, min, max, precipitation, code };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .slice(0, 7);
  if (!normalizedDaily.length) return null;
  return {
    locationName: safeText(x.locationName, 120, "Mein Standort"),
    timezone: safeText(x.timezone, 80, "Europe/Berlin"),
    current: currentValues as Weather["current"],
    daily: normalizedDaily,
  };
}
function plantFrom(raw: unknown, index = 0): Plant {
  const x = (raw ?? {}) as Record<string, unknown>;
  const c = category(x.category);
  const name = safeText(x.name, 120, `Pflanze ${index + 1}`);
  const legacy = String(x.nextWater ?? x.water ?? "Heute");
  const offset = legacy.includes("Morgen")
    ? 1
    : legacy.includes("2")
      ? 2
      : legacy.includes("3")
        ? 3
        : 0;
  return {
    id: safeText(
      x.id,
      120,
      `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index}`,
    ),
    name: safeText(name, 120, `Pflanze ${index + 1}`),
    category: c,
    place: safeText(x.place, 120, "Mein Garten"),
    light: light(x.light),
    waterInterval: Math.max(1, Number(x.waterInterval) || waterDefault(c)),
    fertilizerInterval: Math.max(
      7,
      Number(x.fertilizerInterval) || fertilizerDefault(c),
    ),
    nextWaterAt: safeIso(x.nextWaterAt, iso(offset)),
    nextFertilizeAt: safeIso(x.nextFertilizeAt, iso(fertilizerDefault(c))),
    addedAt: safeIso(x.addedAt, iso(-14)),
    notes: safeText(x.notes, 1600),
    image: safeImage(x.image) ?? "/assets/hero-monstera.png",
    tone: ["tomato", "orange", "herb", "lavender", "sage"].includes(
      String(x.tone),
    )
      ? String(x.tone)
      : tone(c),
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
function limitTasks(tasks: CareTask[]) {
  if (tasks.length <= MAX_TASKS) return tasks;
  const pending = tasks.filter((task) => !task.done).slice(0, MAX_TASKS);
  const remaining = Math.max(0, MAX_TASKS - pending.length);
  const completed = remaining
    ? tasks.filter((task) => task.done).slice(-remaining)
    : [];
  return [...pending, ...completed];
}
function taskFrom(raw: unknown, plants: Plant[], index: number): CareTask {
  const x = (raw ?? {}) as Record<string, unknown>;
  const p =
    plants.find((item) => item.id === x.plantId || item.name === x.plant) ??
    plants[0];
  const t = ["water", "fertilize", "inspect", "light"].includes(String(x.type))
    ? (String(x.type) as TaskType)
    : "inspect";
  return {
    id: safeText(x.id, 120, `task-${index}`),
    plantId: safeText(x.plantId, 120, p?.id ?? ""),
    plant: p?.name ?? safeText(x.plant, 120, "Mein Garten"),
    action: safeText(x.action, 160, taskAction(t)),
    type: t,
    dueAt: safeIso(x.dueAt, iso()),
    recurring: Boolean(x.recurring),
    done: Boolean(x.done),
    completedAt:
      typeof x.completedAt === "string"
        ? safeIso(x.completedAt, iso())
        : undefined,
  };
}
function syncTasks(plants: Plant[], tasks: CareTask[]) {
  const ids = new Set(plants.map((p) => p.id));
  const next = tasks
    .filter((t) => ids.has(t.plantId))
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
  return limitTasks(next);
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
      <img
        src={plant.image}
        alt={`${plant.name} in einem Topf`}
        loading={large ? "eager" : "lazy"}
        decoding="async"
      />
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

export default function Home() {
  const [section, setSection] = useState<Section>("overview");
  const [plants, setPlants] = useState<Plant[]>(defaultPlants);
  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([
    {
      id: "welcome",
      date: "18. Juli 2026",
      title: "Der erste Eintrag",
      note: "Meine Pflanzen fühlen sich heute besonders wohl. Die Monstera bekommt ein neues Blatt.",
      plant: "Mein Garten",
    },
    {
      id: "lavender",
      date: "14. Juli 2026",
      title: "Lavendel blüht",
      note: "Die ersten Blüten öffnen sich – ein kleiner Sommermoment auf der Terrasse.",
      plant: "Lavendel",
    },
  ]);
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
  const [adviceTab, setAdviceTab] = useState<AdviceTab>("companions");
  const [note, setNote] = useState("");
  const [journalPhoto, setJournalPhoto] = useState("");
  const [journalPlant, setJournalPlant] = useState("");
  const [calendarDate, setCalendarDate] = useState(keyOf(new Date()));
  const [syncStatus, setSyncStatus] = useState("");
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
  const journalRef = useRef<HTMLInputElement>(null);
  const plantPhotoRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const installRef = useRef<{
    prompt: () => Promise<void>;
    userChoice: Promise<unknown>;
  } | null>(null);
  const storageWarningShown = useRef(false);
  const weatherRequestRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const storedPlants = readStored<unknown[]>(STORAGE_KEYS.plants);
      const loaded =
        Array.isArray(storedPlants) && storedPlants.length
          ? storedPlants.slice(0, MAX_PLANTS).map(plantFrom)
          : defaultPlants();
      const storedTasks = readStored<unknown[]>(STORAGE_KEYS.tasks);
      const loadedTasks = Array.isArray(storedTasks)
        ? storedTasks
            .slice(0, MAX_TASKS)
            .map((x: unknown, i: number) => taskFrom(x, loaded, i))
        : loaded.flatMap((p: Plant) => [
            recurringTask(p, "water"),
            recurringTask(p, "fertilize"),
          ]);
      setPlants(loaded);
      setTasks(syncTasks(loaded, loadedTasks));
      const storedJournal = readStored<unknown[]>(STORAGE_KEYS.journal);
      if (Array.isArray(storedJournal))
        setJournal(
          storedJournal.slice(0, MAX_JOURNAL_ENTRIES).map(journalFrom),
        );
      const n = window.localStorage.getItem(STORAGE_KEYS.notifications);
      if (n !== null) setNotifications(n === "true");
      const l = window.localStorage.getItem(STORAGE_KEYS.location);
      if (l) setLocation(safeText(l, 80, "Wiesbaden"));
      const storedWeather = readStored<unknown>(STORAGE_KEYS.weather);
      const loadedWeather = weatherFrom(storedWeather);
      if (loadedWeather) setWeather(loadedWeather);
      const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.plants, JSON.stringify(plants));
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
      localStorage.setItem(STORAGE_KEYS.journal, JSON.stringify(journal));
      localStorage.setItem(STORAGE_KEYS.notifications, String(notifications));
      localStorage.setItem(
        STORAGE_KEYS.location,
        safeText(location, 80, "Wiesbaden"),
      );
      localStorage.setItem(STORAGE_KEYS.theme, theme);
      if (weather)
        localStorage.setItem(STORAGE_KEYS.weather, JSON.stringify(weather));
      else localStorage.removeItem(STORAGE_KEYS.weather);
      storageWarningShown.current = false;
    } catch {
      if (!storageWarningShown.current) {
        storageWarningShown.current = true;
        setToast(
          "Der Browserspeicher ist fast voll. Bitte exportiere deine Gartendaten als Backup.",
        );
      }
    }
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
    const handler = (event: Event) => {
      event.preventDefault();
      installRef.current = event as unknown as typeof installRef.current;
      setInstallable(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
    if (!file.type.startsWith("image/"))
      throw new Error("Bitte eine Bilddatei auswählen.");
    if (file.size > MAX_SOURCE_IMAGE_BYTES)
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
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height)
      throw new Error("Das Foto enthält keine lesbaren Bilddaten.");
    const maxDimension = 2048;
    const maxPixels = 12_000_000;
    const pixelScale = Math.sqrt(maxPixels / (width * height));
    let scale = Math.min(1, maxDimension / Math.max(width, height), pixelScale);
    const canvas = document.createElement("canvas");
    let quality = 0.84;
    let result = "";
    for (let attempt = 0; attempt < 6; attempt += 1) {
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext("2d");
      if (!context)
        throw new Error("Das Foto konnte nicht vorbereitet werden.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      try {
        result = canvas.toDataURL("image/jpeg", quality);
      } catch {
        throw new Error("Das Foto konnte nicht komprimiert werden.");
      }
      if (result.length <= MAX_IMAGE_DATA_URL_LENGTH) return result;
      if (quality > 0.58) quality -= 0.08;
      else scale *= 0.82;
    }
    if (result.length > MAX_IMAGE_DATA_URL_LENGTH)
      throw new Error("Das Foto konnte nicht klein genug komprimiert werden.");
    return result;
  }
  function toggleTask(id: string) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    if (task.done) {
      if (
        task.recurring &&
        (task.type === "water" || task.type === "fertilize")
      ) {
        const plant = plants.find((item) => item.id === task.plantId);
        if (plant) {
          const restored =
            task.type === "water"
              ? { ...plant, nextWaterAt: task.dueAt }
              : { ...plant, nextFertilizeAt: task.dueAt };
          setPlants((current) =>
            current.map((item) => (item.id === plant.id ? restored : item)),
          );
          setTasks((current) =>
            current
              .filter(
                (item) =>
                  !(
                    item.id !== task.id &&
                    item.recurring &&
                    item.plantId === task.plantId &&
                    item.type === task.type &&
                    !item.done &&
                    item.dueAt ===
                      (task.type === "water"
                        ? plant.nextWaterAt
                        : plant.nextFertilizeAt)
                  ),
              )
              .map((item) =>
                item.id === id
                  ? { ...item, done: false, completedAt: undefined }
                  : item,
              ),
          );
          return;
        }
      }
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
    let nextAt = addDays(task.dueAt, interval);
    let guard = 0;
    while (new Date(nextAt).getTime() <= new Date().getTime() && guard < 100) {
      nextAt = addDays(nextAt, interval);
      guard += 1;
    }
    const updated =
      recurringType === "water"
        ? { ...p, nextWaterAt: nextAt }
        : { ...p, nextFertilizeAt: nextAt };
    setPlants((current) => current.map((x) => (x.id === p.id ? updated : x)));
    setTasks((current) =>
      limitTasks([
        ...current.map((t) =>
          t.id === id
            ? { ...t, done: true, completedAt: new Date().toISOString() }
            : t,
        ),
        recurringTask(updated, recurringType, nextAt),
      ]),
    );
    tell(`${task.plant}: erledigt. Der nächste Termin ist eingeplant.`);
  }
  function addPlant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newPlant.name.trim()) return;
    if (plants.length >= MAX_PLANTS) {
      tell("Du hast die maximale Anzahl von 200 Pflanzen erreicht.");
      return;
    }
    const c = newPlant.category;
    const p: Plant = {
      id: `${Date.now()}`,
      name: safeText(newPlant.name, 120),
      category: c,
      place: safeText(newPlant.place, 120, "Mein Garten"),
      light: newPlant.light,
      waterInterval: Math.max(1, Number(newPlant.water) || waterDefault(c)),
      fertilizerInterval: Math.max(
        7,
        Number(newPlant.fertilizer) || fertilizerDefault(c),
      ),
      nextWaterAt: iso(),
      nextFertilizeAt: iso(14),
      addedAt: new Date().toISOString(),
      notes: safeText(newPlant.notes, 1600),
      image: "/assets/hero-monstera.png",
      tone: tone(c),
    };
    const all = [p, ...plants];
    setPlants(all);
    setTasks((current) =>
      syncTasks(all, [
        ...current,
        recurringTask(p, "water"),
        recurringTask(p, "fertilize"),
      ]),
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
    const all = plants.map((p) =>
      p.id === draft.id
        ? {
            ...draft,
            name: safeText(draft.name, 120, p.name),
            place: safeText(draft.place, 120, "Mein Garten"),
            notes: safeText(draft.notes, 1600),
            image: safeImage(draft.image) ?? "/assets/hero-monstera.png",
            waterInterval: Math.max(1, draft.waterInterval),
            fertilizerInterval: Math.max(7, draft.fertilizerInterval),
          }
        : p,
    );
    setPlants(all);
    setTasks((current) =>
      syncTasks(
        all,
        current.filter((t) => t.plantId !== draft.id || !t.recurring),
      ),
    );
    setSelected(null);
    setDraft(null);
    tell(`${draft.name} wurde aktualisiert.`);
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
      setPhoto(await readPhoto(file));
      setDiagnosis("");
      setDiagnosisError("");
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
  async function runDiagnosis() {
    if (!photo) {
      tell("Bitte zuerst ein Pflanzenfoto hinzufügen.");
      return;
    }
    setDiagnosisBusy(true);
    setDiagnosisError("");
    setDiagnosis("");
    try {
      const response = await fetchWithTimeout(
        "/api/diagnose",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json",
          },
          body: JSON.stringify({
            image: photo,
            symptoms: selectedSymptoms,
            plantName: diagnosisPlant,
          }),
        },
        45_000,
      );
      const result = (await response.json().catch(() => null)) as {
        result?: string;
        message?: string;
        error?: string;
      } | null;
      if (!response.ok)
        throw new Error(
          result?.message ||
            (result?.error === "ai_not_configured"
              ? "Die Foto-KI ist noch nicht aktiviert."
              : "Die Foto-KI konnte das Bild gerade nicht auswerten."),
        );
      setDiagnosis(
        result?.result || "Die KI hat keine Einschätzung zurückgegeben.",
      );
      tell("Die Foto-KI hat dein Pflanzenfoto ausgewertet.");
    } catch (e) {
      setDiagnosisError(
        e instanceof Error
          ? e.message
          : "Die Foto-KI ist gerade nicht erreichbar.",
      );
    } finally {
      setDiagnosisBusy(false);
    }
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
  function journalSave() {
    const p = plants.find((x) => x.id === journalPlant);
    setJournal((current) =>
      [
        {
          id: `${Date.now()}`,
          date: germanDate(new Date().toISOString()),
          title: journalPhoto ? "Neuer Pflanzenmoment" : "Kleiner Gartenmoment",
          note: safeText(
            note,
            1600,
            "Heute habe ich meinen Pflanzen etwas Zeit geschenkt.",
          ),
          plant: p?.name ?? "Mein Garten",
          plantId: p?.id,
          image: safeImage(journalPhoto),
        },
        ...current,
      ].slice(0, MAX_JOURNAL_ENTRIES),
    );
    setNote("");
    setJournalPhoto("");
    setJournalPlant("");
    tell("Dein Eintrag wurde gespeichert.");
  }
  function exportData() {
    const payload = JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        plants,
        tasks,
        journal,
        notifications,
        location,
        theme,
        weather,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: "application/json" });
    const a = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);
    a.href = objectUrl;
    a.download = `garden-companion-${today}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    tell("Deine Gartendaten wurden exportiert.");
  }
  function importData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      tell("Die Sicherungsdatei ist zu groß. Bitte maximal 25 MB importieren.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onerror = () =>
      tell("Die Sicherungsdatei konnte nicht gelesen werden.");
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as {
          plants?: unknown;
          tasks?: unknown;
          journal?: unknown;
          notifications?: boolean;
          location?: string;
          theme?: Theme;
          weather?: unknown;
        };
        const ps = Array.isArray(data.plants)
          ? data.plants.slice(0, MAX_PLANTS).map(plantFrom)
          : [];
        if (!ps.length)
          throw new Error("Keine Pflanzen in der Datei gefunden.");
        setPlants(ps);
        setTasks(
          syncTasks(
            ps,
            Array.isArray(data.tasks)
              ? data.tasks.slice(0, MAX_TASKS).map((x, i) => taskFrom(x, ps, i))
              : [],
          ),
        );
        if (Array.isArray(data.journal))
          setJournal(
            data.journal.slice(0, MAX_JOURNAL_ENTRIES).map(journalFrom),
          );
        if (typeof data.notifications === "boolean")
          setNotifications(data.notifications);
        if (data.location)
          setLocation(safeText(data.location, 80, "Wiesbaden"));
        if (data.theme === "dark" || data.theme === "light")
          setTheme(data.theme);
        if ("weather" in data) setWeather(weatherFrom(data.weather));
        tell("Gartendaten wurden importiert.");
      } catch (e) {
        tell(e instanceof Error ? e.message : "Import fehlgeschlagen.");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  }
  async function weatherLoad() {
    const place = safeText(location, 80);
    if (!place) return;
    const requestId = ++weatherRequestRef.current;
    setWeatherBusy(true);
    setWeatherError("");
    try {
      const geocodingResponse = await fetchWithTimeout(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1&language=de&format=json`,
      );
      if (!geocodingResponse.ok)
        throw new Error("Der Standortdienst ist momentan nicht erreichbar.");
      const g = (await geocodingResponse.json()) as {
        results?: Array<{
          name: string;
          country?: string;
          latitude: number;
          longitude: number;
          timezone: string;
        }>;
      };
      const found = g.results?.[0];
      if (
        !found ||
        !Number.isFinite(found.latitude) ||
        !Number.isFinite(found.longitude) ||
        !found.timezone
      )
        throw new Error(`Kein Standort für „${place}“ gefunden.`);
      const forecastResponse = await fetchWithTimeout(
        `https://api.open-meteo.com/v1/forecast?latitude=${found.latitude}&longitude=${found.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=7`,
      );
      if (!forecastResponse.ok)
        throw new Error("Die Wettervorhersage ist momentan nicht erreichbar.");
      const f = (await forecastResponse.json()) as {
        current: {
          temperature_2m: number;
          relative_humidity_2m: number;
          weather_code: number;
          wind_speed_10m: number;
        };
        daily: {
          time: string[];
          temperature_2m_min: number[];
          temperature_2m_max: number[];
          precipitation_probability_max: number[];
          weather_code: number[];
        };
      };
      if (!f.current || !f.daily?.time?.length)
        throw new Error("Der Wetterdienst hat unvollständige Daten geliefert.");
      const daily = f.daily.time
        .map((date, i) => ({
          date,
          min: f.daily.temperature_2m_min?.[i],
          max: f.daily.temperature_2m_max?.[i],
          precipitation: f.daily.precipitation_probability_max?.[i],
          code: f.daily.weather_code?.[i],
        }))
        .filter(
          (
            entry,
          ): entry is {
            date: string;
            min: number;
            max: number;
            precipitation: number;
            code: number;
          } =>
            Boolean(entry.date) &&
            [entry.min, entry.max, entry.precipitation, entry.code].every(
              (value) => typeof value === "number" && Number.isFinite(value),
            ),
        )
        .slice(0, 7);
      if (!daily.length)
        throw new Error("Der Wetterdienst hat unvollständige Daten geliefert.");
      const currentValues = [
        f.current.temperature_2m,
        f.current.relative_humidity_2m,
        f.current.wind_speed_10m,
        f.current.weather_code,
      ];
      if (!currentValues.every((value) => Number.isFinite(value)))
        throw new Error("Der Wetterdienst hat unvollständige Daten geliefert.");
      if (requestId !== weatherRequestRef.current) return;
      setWeather({
        locationName: `${found.name}${found.country ? `, ${found.country}` : ""}`,
        timezone: found.timezone,
        current: {
          temperature: f.current.temperature_2m,
          humidity: f.current.relative_humidity_2m,
          wind: f.current.wind_speed_10m,
          code: f.current.weather_code,
        },
        daily,
      });
      tell(`Wetter für ${found.name} aktualisiert.`);
    } catch (e) {
      if (requestId !== weatherRequestRef.current) return;
      setWeatherError(
        e instanceof Error ? e.message : "Wetter konnte nicht geladen werden.",
      );
    } finally {
      if (requestId === weatherRequestRef.current) setWeatherBusy(false);
    }
  }
  async function cloudSave() {
    setSyncStatus("Die Netlify-Version speichert lokal im Browser.");
    tell("Nutze den Export-Button für ein Backup deiner Gartendaten.");
  }
  async function cloudLoad() {
    setSyncStatus(
      "Die Netlify-Version lädt keine Cloud-Daten. Nutze den Datenimport.",
    );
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
        eyebrow: "ECHTE FOTO-KI",
        title: "Pflanzen-Check",
        description:
          "Foto aus Galerie oder Kamera wählen und eine vorsichtige KI-Einschätzung erhalten.",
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
                            <span className="category-label">{p.category}</span>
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
                        onChange={(e) => {
                          weatherRequestRef.current += 1;
                          setLocation(e.target.value);
                          setWeather(null);
                          setWeatherBusy(false);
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
                    <div className="inline-alert warning">
                      <Icon name="cloud" size={18} />
                      {weatherError}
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
                  <div className="check-upload">
                    {photo ? (
                      <div className="check-preview">
                        <img src={photo} alt="Deine Pflanze" />
                        <button
                          className="icon-button"
                          onClick={() => {
                            setPhoto("");
                            setDiagnosis("");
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
                  <div className="check-copy">
                    <p className="eyebrow">SCHRITT 1 · FOTO & BEOBACHTUNG</p>
                    <h2>Echte Foto-KI für deine Pflanze</h2>
                    <p>
                      Lade ein klares Foto hoch. Die KI nennt mögliche Pflanze,
                      sichtbare Auffälligkeiten, nächste Schritte und
                      Unsicherheiten – sie ersetzt keine Fachberatung.
                    </p>
                    <label className="diagnosis-plant-select">
                      Pflanze, wenn bekannt
                      <select
                        value={diagnosisPlant}
                        onChange={(e) => setDiagnosisPlant(e.target.value)}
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
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <button
                      className="button button-primary check-run"
                      onClick={() => void runDiagnosis()}
                      disabled={diagnosisBusy}
                    >
                      <Icon name="sparkle" size={19} />{" "}
                      {diagnosisBusy
                        ? "Foto wird analysiert …"
                        : "Foto-KI starten"}
                    </button>
                    {diagnosisError && (
                      <div className="inline-alert warning">
                        <Icon name="clipboard" size={18} />
                        {diagnosisError}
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
                            <strong>Was auf dem Foto auffällt</strong>
                          </div>
                        </div>
                        <div className="ai-result-text">{diagnosis}</div>
                        <small>
                          Bitte die Einschätzung mit deiner eigenen Beobachtung
                          abgleichen. Bei starkem Befall, giftigen Pflanzen oder
                          schneller Verschlechterung bitte eine Gärtnerei
                          fragen.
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
                    <p className="eyebrow">BESSERE FOTOS</p>
                    <h2>Gutes Licht, Blattunterseite und etwas Abstand.</h2>
                    <p>
                      Fotografiere möglichst ohne Gegenlicht. Bei Schädlingen
                      helfen zusätzlich Detailaufnahmen.
                    </p>
                  </div>
                  <div className="paper-card safety-note">
                    <Icon name="shield" size={23} />
                    <div>
                      <strong>Datensparsam</strong>
                      <p>
                        Das Bild wird nur für diese Analyse an das geschützte
                        Backend übertragen und nicht in deinem Journal
                        gespeichert.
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
                </div>
                <div className="journal-stream">
                  <div className="stream-title">
                    <div>
                      <p className="eyebrow">DEINE ERINNERUNGEN</p>
                      <h2>Dein Pflanzenweg</h2>
                    </div>
                    <span>{journal.length} Einträge</span>
                  </div>
                  {journal.map((j) => (
                    <article className="journal-entry" key={j.id}>
                      <div className="timeline-dot" />
                      <div className="entry-date">{j.date}</div>
                      <div className="entry-card paper-card">
                        {j.image && (
                          <img
                            src={j.image}
                            alt="Pflanzenmoment"
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                        <div className="entry-body">
                          <span className="category-label">{j.plant}</span>
                          <h3>{j.title}</h3>
                          <p>{j.note}</p>
                        </div>
                      </div>
                    </article>
                  ))}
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
                      <h2>Pflege-Erinnerungen</h2>
                      <p>Erinnere mich an Wasser, Dünger und Termine.</p>
                    </div>
                    <button
                      className={`toggle ${notifications ? "on" : ""}`}
                      onClick={() => setNotifications((x) => !x)}
                      aria-label="Erinnerungen umschalten"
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
                      <p>Für die Gartenwetter-Vorhersage.</p>
                      <input
                        value={location}
                        onChange={(e) => {
                          weatherRequestRef.current += 1;
                          setLocation(e.target.value);
                          setWeather(null);
                          setWeatherBusy(false);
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
                      <Icon name="shield" size={20} />
                    </div>
                    <div className="setting-copy">
                      <h2>Cloud-Synchronisierung</h2>
                      <p>
                        Mit ChatGPT anmelden, um den Garten geräteübergreifend
                        zu sichern.
                      </p>
                    </div>
                    <button
                      className="button button-soft small-button"
                      onClick={() =>
                        window.location.assign(
                          "/signin-with-chatgpt?return_to=%2F",
                        )
                      }
                    >
                      Anmelden
                    </button>
                  </div>
                  <div className="sync-actions">
                    <button
                      className="button button-outline"
                      onClick={() => void cloudLoad()}
                    >
                      <Icon name="download" size={17} /> Cloud laden
                    </button>
                    <button
                      className="button button-outline"
                      onClick={() => void cloudSave()}
                    >
                      <Icon name="upload" size={17} /> Cloud sichern
                    </button>
                  </div>
                  {syncStatus && <p className="sync-status">{syncStatus}</p>}
                  <div className="settings-divider" />
                  <div className="settings-section">
                    <div className="setting-icon">
                      <Icon name="download" size={20} />
                    </div>
                    <div className="setting-copy">
                      <h2>Gartendaten sichern</h2>
                      <p>
                        Exportiere oder importiere Pflanzen, Aufgaben und
                        Journal.
                      </p>
                    </div>
                    <div className="data-actions">
                      <button
                        className="icon-button"
                        onClick={exportData}
                        aria-label="Daten exportieren"
                      >
                        <Icon name="download" size={18} />
                      </button>
                      <button
                        className="icon-button"
                        onClick={() => importRef.current?.click()}
                        aria-label="Daten importieren"
                      >
                        <Icon name="upload" size={18} />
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
                    value={newPlant.name}
                    onChange={(e) =>
                      setNewPlant({ ...newPlant, name: e.target.value })
                    }
                    placeholder="z. B. Zitronenbaum"
                  />
                </label>
                <label>
                  Kategorie
                  <select
                    value={newPlant.category}
                    onChange={(e) => {
                      const c = e.target.value as Category;
                      setNewPlant({
                        ...newPlant,
                        category: c,
                        water: String(waterDefault(c)),
                        fertilizer: String(fertilizerDefault(c)),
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
              <label>
                Notiz
                <textarea
                  rows={3}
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
                <label>
                  Notizen
                  <textarea
                    rows={4}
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
