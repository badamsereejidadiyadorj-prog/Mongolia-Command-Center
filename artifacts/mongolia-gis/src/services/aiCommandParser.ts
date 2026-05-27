import type { LayerId, MapViewState } from '../types';
import { AIMAG_DESTINATIONS, INITIAL_VIEW_STATE } from '../lib/constants';
import { mineralReserves } from '../mock-data';

export interface CommandResult {
  type: 'fly' | 'layer_show' | 'layer_hide' | 'layer_toggle' | 'show_overlap' | 'highlight' | 'reset' | 'unknown';
  response: string;
  target?: MapViewState;
  layerId?: LayerId;
  visible?: boolean;
}

type CommandRule = {
  patterns: RegExp[];
  handler: (input: string) => CommandResult | null;
};

const LAYER_KEYWORDS: Record<string, LayerId> = {
  'уул уурхайн лиценз': 'miningLicenses',
  'лиценз': 'miningLicenses',
  'уурхай': 'miningLicenses',
  'хамгаалалтт': 'protectedAreas',
  'хамгаалал': 'protectedAreas',
  'тусгай хамгаалал': 'protectedAreas',
  'усны ай сав': 'watersheds',
  'ай сав': 'watersheds',
  'гол': 'watersheds',
  'компани': 'companies',
  'объект': 'companies',
  'аймаг': 'aimagBorders',
  'аймгийн хил': 'aimagBorders',
  'сумын хил': 'aimagBorders',
  'хил': 'aimagBorders',
  'эрсдэл': 'riskZones',
  'эрсдэлийн': 'riskZones',
  'нөөц': 'mineralReserves',
  'ордын нөөц': 'mineralReserves',
  'орд': 'mineralReserves',
  'давхцал': 'overlap',
};

const SHOW_WORDS = ['харуул', 'идэвхжүүл', 'асаа', 'нээ', 'show'];
const HIDE_WORDS = ['нуух', 'нуу', 'хаа', 'идэвхгүй', 'hide'];

function detectLayer(input: string): LayerId | null {
  for (const [keyword, layerId] of Object.entries(LAYER_KEYWORDS)) {
    if (input.includes(keyword)) return layerId;
  }
  return null;
}

function detectAction(input: string): 'show' | 'hide' | null {
  for (const w of HIDE_WORDS) {
    if (input.includes(w)) return 'hide';
  }
  for (const w of SHOW_WORDS) {
    if (input.includes(w)) return 'show';
  }
  return null;
}

const LAYER_LABELS: Record<LayerId, string> = {
  miningLicenses: 'Уул уурхайн лиценз',
  protectedAreas: 'Тусгай хамгаалалттай бүс',
  watersheds: 'Усны ай сав',
  companies: 'Компани / Объект',
  aimagBorders: 'Аймаг / Сумын хил',
  riskZones: 'Эрсдэлийн бүс',
  mineralReserves: 'Ордын нөөц',
  overlap: 'Давхцалын бүс',
};

const RULES: CommandRule[] = [
  // Fly to aimag
  {
    patterns: [/руу оч/i, /руу нис/i, /харагдацыг/i],
    handler: (input) => {
      for (const [name, vs] of Object.entries(AIMAG_DESTINATIONS)) {
        if (input.includes(name)) {
          return {
            type: 'fly',
            response: `${name} аймаг руу явж байна...`,
            target: vs,
          };
        }
      }
      return null;
    },
  },
  // Largest reserve
  {
    patterns: [/хамгийн том орд/i, /том уурхай/i, /том нөөц/i],
    handler: () => {
      const largest = [...mineralReserves].sort(
        (a, b) => b.properties.reserve_mt - a.properties.reserve_mt
      )[0];
      const [lng, lat] = largest.properties.center;
      return {
        type: 'fly',
        response: `Хамгийн том орд: ${largest.properties.name} (${largest.properties.reserve_mt.toLocaleString()} сая тонн ${largest.properties.mineral})`,
        target: { longitude: lng, latitude: lat, zoom: 8, pitch: 60, bearing: -20 },
      };
    },
  },
  // Show overlap
  {
    patterns: [/давхцал/i, /огтлолц/i, /overlap/i],
    handler: (input) => {
      const action = detectAction(input);
      const visible = action !== 'hide';
      return {
        type: 'show_overlap',
        response: visible
          ? 'Давхцалын бүс нутгийг харуулж байна. Уул уурхай болон хамгаалалттай бүсийн давхцал гэрэлтэж байна.'
          : 'Давхцалын харагдацыг нуулаа.',
        layerId: 'overlap',
        visible,
      };
    },
  },
  // Layer show/hide
  {
    patterns: [/харуул/i, /нуу/i, /нуух/i, /идэвхжүүл/i, /идэвхгүй/i, /асаа/i, /хаа/i],
    handler: (input) => {
      const layerId = detectLayer(input);
      if (!layerId) return null;
      const action = detectAction(input);
      const visible = action !== 'hide';
      const label = LAYER_LABELS[layerId];
      return {
        type: visible ? 'layer_show' : 'layer_hide',
        response: visible ? `${label} давхарга харуулж байна.` : `${label} давхарга нуулаа.`,
        layerId,
        visible,
      };
    },
  },
  // Reset view
  {
    patterns: [/эхлэл/i, /буцаа/i, /reset/i, /монгол бүтэн/i, /бүтэн харагдац/i],
    handler: () => ({
      type: 'reset',
      response: 'Монголын бүтэн харагдацыг сэргээж байна.',
      target: INITIAL_VIEW_STATE,
    }),
  },
];

export function parseCommand(input: string): CommandResult {
  const lower = input.toLowerCase().trim();

  for (const rule of RULES) {
    const matches = rule.patterns.some(p => p.test(lower));
    if (matches) {
      const result = rule.handler(lower);
      if (result) return result;
    }
  }

  return {
    type: 'unknown',
    response: `Уучлаарай, "${input}" командыг ойлгосонгүй. Жишээ нь: "Өмнөговь руу оч", "Лиценз харуул", "Давхцал байгаа газар харуул" гэж оролдоно уу.`,
  };
}

export const EXAMPLE_COMMANDS = [
  'Өмнөговь руу оч',
  'Хөвсгөл руу оч',
  'Уул уурхайн лиценз харуул',
  'Хамгаалалттай бүс нуух',
  'Давхцал байгаа газар харуул',
  'Хамгийн том орд хаана байна',
  'Эрсдэлийн бүс харуул',
  'Аймгийн хил нуух',
  'Дорнод руу оч',
  'Эхлэл харагдацруу буцаа',
];
