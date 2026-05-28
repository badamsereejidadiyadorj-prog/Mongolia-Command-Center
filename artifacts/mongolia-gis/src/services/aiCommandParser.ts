import type { LayerId, MapViewState } from '../types';
import { AIMAG_DESTINATIONS, INITIAL_VIEW_STATE } from '../lib/constants';
import {
  miningLicenses, protectedAreas, watersheds,
  companies, riskZones, mineralReserves,
} from '../mock-data';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CommandResult {
  type: 'fly' | 'layer_show' | 'layer_hide' | 'show_overlap' | 'stats' | 'reset' | 'unknown';
  response: string;
  target?: MapViewState;
  layerId?: LayerId;
  visible?: boolean;
}

// ── Pre-computed statistics (runs once at module load) ─────────────────────────

const STATS = (() => {
  // Mining licenses
  const activeLicenses = miningLicenses.filter(m => String(m.properties.status) === 'active');
  const suspendedLicenses = miningLicenses.filter(m => String(m.properties.status) === 'suspended');
  const totalLicenseArea = miningLicenses.reduce((s, m) => s + (Number(m.properties.area_km2) || 0), 0);

  // Companies by type
  const companyByType = companies.reduce<Record<string, number>>((acc, c) => {
    const t = String(c.properties.type ?? 'other');
    acc[t] = (acc[t] ?? 0) + 1;
    return acc;
  }, {});
  const totalEmployees = companies.reduce((s, c) => s + (Number(c.properties.employees) || 0), 0);

  // Protected areas
  const totalProtectedArea = protectedAreas.reduce((s, p) => s + (Number(p.properties.area_km2) || 0), 0);
  const largestPA = [...protectedAreas].sort(
    (a, b) => (Number(b.properties.area_km2) || 0) - (Number(a.properties.area_km2) || 0)
  )[0];

  // Watersheds
  const totalWatershedArea = watersheds.reduce((s, w) => s + (Number(w.properties.area_km2) || 0), 0);

  // Risk zones
  const riskByLevel = riskZones.reduce<Record<string, number>>((acc, r) => {
    const lvl = String(r.properties.risk_level ?? 'unknown');
    acc[lvl] = (acc[lvl] ?? 0) + 1;
    return acc;
  }, {});
  const criticalRiskArea = riskZones
    .filter(r => String(r.properties.risk_level) === 'critical')
    .reduce((s, r) => s + (Number(r.properties.affected_area_km2) || 0), 0);

  // Mineral reserves
  const totalReservesMT = mineralReserves.reduce((s, r) => s + (Number(r.properties.reserve_mt) || 0), 0);
  const reservesByMineral = mineralReserves.reduce<Record<string, number>>((acc, r) => {
    const minerals = String(r.properties.mineral ?? '').split(',');
    minerals.forEach(m => {
      const key = m.trim();
      if (key) acc[key] = (acc[key] ?? 0) + (Number(r.properties.reserve_mt) || 0);
    });
    return acc;
  }, {});
  const largestReserve = [...mineralReserves].sort(
    (a, b) => (Number(b.properties.reserve_mt) || 0) - (Number(a.properties.reserve_mt) || 0)
  )[0];
  const provenReserves = mineralReserves.filter(r => String(r.properties.status) === 'proven');

  // Overlap computation (bbox intersection)
  const overlaps: Array<{ml: string; pa: string; type: string}> = [];
  miningLicenses.forEach(ml => {
    const mlC = ml.coordinates[0] as number[][];
    const mlB = { n: Math.max(...mlC.map(c => c[1])), s: Math.min(...mlC.map(c => c[1])), e: Math.max(...mlC.map(c => c[0])), w: Math.min(...mlC.map(c => c[0])) };
    protectedAreas.forEach(pa => {
      const paC = pa.coordinates[0] as number[][];
      const paB = { n: Math.max(...paC.map(c => c[1])), s: Math.min(...paC.map(c => c[1])), e: Math.max(...paC.map(c => c[0])), w: Math.min(...paC.map(c => c[0])) };
      if (Math.max(mlB.w,paB.w) < Math.min(mlB.e,paB.e) && Math.max(mlB.s,paB.s) < Math.min(mlB.n,paB.n)) {
        overlaps.push({ ml: String(ml.properties.name), pa: String(pa.properties.name), type: 'mining_protected' });
      }
    });
    watersheds.forEach(ws => {
      const wsC = ws.coordinates[0] as number[][];
      const wsB = { n: Math.max(...wsC.map(c => c[1])), s: Math.min(...wsC.map(c => c[1])), e: Math.max(...wsC.map(c => c[0])), w: Math.min(...wsC.map(c => c[0])) };
      if (Math.max(mlB.w,wsB.w) < Math.min(mlB.e,wsB.e) && Math.max(mlB.s,wsB.s) < Math.min(mlB.n,wsB.n)) {
        overlaps.push({ ml: String(ml.properties.name), pa: String(ws.properties.name), type: 'mining_watershed' });
      }
    });
  });

  return {
    license: {
      total: miningLicenses.length,
      active: activeLicenses.length,
      suspended: suspendedLicenses.length,
      totalArea: Math.round(totalLicenseArea),
    },
    company: {
      total: companies.length,
      byType: companyByType,
      totalEmployees,
    },
    protected: {
      total: protectedAreas.length,
      totalArea: Math.round(totalProtectedArea / 1000) * 1000,
      largest: {
        name: String(largestPA.properties.name ?? ''),
        area: Number(largestPA.properties.area_km2 ?? 0),
      },
    },
    watershed: {
      total: watersheds.length,
      totalArea: Math.round(totalWatershedArea),
    },
    risk: {
      total: riskZones.length,
      byLevel: riskByLevel,
      criticalArea: criticalRiskArea,
    },
    reserve: {
      total: mineralReserves.length,
      totalMT: totalReservesMT,
      byMineral: reservesByMineral,
      proven: provenReserves.length,
      largest: {
        name: String(largestReserve.properties.name ?? ''),
        mt: Number(largestReserve.properties.reserve_mt ?? 0),
        mineral: String(largestReserve.properties.mineral ?? ''),
        center: largestReserve.properties.center as [number, number],
      },
    },
    overlap: {
      total: overlaps.length,
      miningProtected: overlaps.filter(o => o.type === 'mining_protected').length,
      miningWatershed: overlaps.filter(o => o.type === 'mining_watershed').length,
      items: overlaps,
    },
  };
})();

// ── Layer keywords ────────────────────────────────────────────────────────────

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

const SHOW_WORDS = ['харуул', 'идэвхжүүл', 'асаа', 'нээ', 'show'];
const HIDE_WORDS = ['нуух', 'нуу', 'хаа', 'идэвхгүй', 'hide'];

function detectLayer(input: string): LayerId | null {
  for (const [keyword, layerId] of Object.entries(LAYER_KEYWORDS)) {
    if (input.includes(keyword)) return layerId;
  }
  return null;
}

function detectAction(input: string): 'show' | 'hide' | null {
  for (const w of HIDE_WORDS) if (input.includes(w)) return 'hide';
  for (const w of SHOW_WORDS) if (input.includes(w)) return 'show';
  return null;
}

// ── Number formatter ──────────────────────────────────────────────────────────

function fmt(n: number): string {
  return n.toLocaleString('mn-MN');
}

// ── Calculation handlers ──────────────────────────────────────────────────────

function handleLicenseStats(): CommandResult {
  const s = STATS.license;
  return {
    type: 'stats',
    response:
      `📊 Уул уурхайн лицензийн дүн шинжилгээ:\n\n` +
      `▸ Нийт лиценз: ${s.total} ширхэг\n` +
      `▸ Идэвхтэй: ${s.active} лиценз\n` +
      `▸ Түдгэлзүүлсэн: ${s.suspended} лиценз\n` +
      `▸ Нийт талбай: ${fmt(s.totalArea)} км²\n\n` +
      `Идэвхтэй лицензийн эзлэх хувь: ${Math.round((s.active/s.total)*100)}%`,
  };
}

function handleCompanyStats(): CommandResult {
  const s = STATS.company;
  const byType = Object.entries(s.byType)
    .map(([type, count]) => {
      const label: Record<string, string> = {
        mining: 'Уурхайлалт', processing: 'Боловсруулалт',
        office: 'Оффис', exploration: 'Хайгуул',
      };
      return `▸ ${label[type] ?? type}: ${count}`;
    })
    .join('\n');
  return {
    type: 'stats',
    response:
      `🏢 Компаниудын дүн шинжилгээ:\n\n` +
      `▸ Нийт компани: ${s.total}\n` +
      `▸ Нийт ажилтан: ${fmt(s.totalEmployees)} хүн\n\n` +
      `Төрлөөр:\n${byType}`,
  };
}

function handleProtectedStats(): CommandResult {
  const s = STATS.protected;
  return {
    type: 'stats',
    response:
      `🌿 Тусгай хамгаалалттай бүс нутгийн дүн:\n\n` +
      `▸ Нийт тоо: ${s.total} бүс\n` +
      `▸ Нийт талбай: ${fmt(s.totalArea)} км²\n` +
      `▸ Хамгийн том: ${s.largest.name}\n` +
      `  (${fmt(s.largest.area)} км²)\n\n` +
      `Монгол улсын нийт нутгийн дахь хамгаалалттай газрын хувь: ~${Math.round((s.totalArea/1565000)*100)}%`,
  };
}

function handleReserveStats(): CommandResult {
  const s = STATS.reserve;
  const topMinerals = Object.entries(s.byMineral)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([mineral, mt]) => `▸ ${mineral}: ${fmt(Math.round(mt))} сая тонн`)
    .join('\n');
  return {
    type: 'stats',
    response:
      `⛏️ Ашигт малтмалын нөөцийн дүн:\n\n` +
      `▸ Нийт ордын тоо: ${s.total}\n` +
      `▸ Нийт нөөц: ${fmt(s.totalMT)} сая тонн\n` +
      `▸ Батлагдсан нөөц: ${s.proven} орд\n\n` +
      `Эрдэс баялгаар:\n${topMinerals}`,
  };
}

function handleRiskStats(): CommandResult {
  const s = STATS.risk;
  return {
    type: 'stats',
    response:
      `⚠️ Эрсдэлийн бүс нутгийн дүн:\n\n` +
      `▸ Нийт эрсдэлийн бүс: ${s.total}\n` +
      `▸ Маш өндөр (critical): ${s.byLevel['critical'] ?? 0}\n` +
      `▸ Өндөр (high): ${s.byLevel['high'] ?? 0}\n` +
      `▸ Дунд (medium): ${s.byLevel['medium'] ?? 0}\n` +
      `▸ Бага (low): ${s.byLevel['low'] ?? 0}\n\n` +
      `Критик бүсийн нийт талбай: ${fmt(s.criticalArea)} км²`,
  };
}

function handleOverlapStats(): CommandResult {
  const s = STATS.overlap;
  const examples = s.items.slice(0, 3)
    .map(o => `▸ ${o.ml} ↔ ${o.pa}`)
    .join('\n');
  return {
    type: 'show_overlap',
    response:
      `⚡ Давхцалын дүн шинжилгээ:\n\n` +
      `▸ Нийт давхцал: ${s.total} тохиолдол\n` +
      `▸ Лиценз × Хамгаалал: ${s.miningProtected}\n` +
      `▸ Лиценз × Усны ай сав: ${s.miningWatershed}\n\n` +
      `Жишээ давхцлууд:\n${examples}\n\n` +
      `Давхцалын бүсийг газрын зурагт гэрэлтүүлж байна...`,
    layerId: 'overlap',
    visible: true,
  };
}

function handleMineralQuery(mineral: string): CommandResult | null {
  const mineralMap: Record<string, string> = {
    'зэс': 'Зэс', 'нүүрс': 'Нүүрс', 'алт': 'Алт',
    'мөнгө': 'Мөнгө', 'уран': 'Уран', 'молибден': 'Молибден',
    'төмөр': 'Төмөр', 'цайр': 'Цайр',
  };
  const target = mineralMap[mineral];
  if (!target) return null;

  const matching = mineralReserves.filter(r =>
    String(r.properties.mineral ?? '').toLowerCase().includes(mineral)
  );
  if (!matching.length) return null;

  const totalMT = matching.reduce((s, r) => s + (Number(r.properties.reserve_mt) || 0), 0);
  const largest = [...matching].sort(
    (a, b) => (Number(b.properties.reserve_mt) || 0) - (Number(a.properties.reserve_mt) || 0)
  )[0];
  const center = largest.properties.center as [number, number];
  const list = matching.map(r =>
    `▸ ${String(r.properties.name)}: ${fmt(Number(r.properties.reserve_mt))} с.т (${String(r.properties.status)})`
  ).join('\n');

  return {
    type: 'fly',
    response:
      `💎 ${target}н ордуудын дүн:\n\n` +
      `▸ Нийт орд: ${matching.length}\n` +
      `▸ Нийт нөөц: ${fmt(Math.round(totalMT))} сая тонн\n\n` +
      `${list}\n\n` +
      `Хамгийн том орд ${String(largest.properties.name)} руу нисч байна...`,
    target: { longitude: center[0], latitude: center[1], zoom: 7, pitch: 55, bearing: -15 },
  };
}

function handleLargestReserve(): CommandResult {
  const s = STATS.reserve.largest;
  const center = s.center;
  return {
    type: 'fly',
    response:
      `🏆 Монголын хамгийн том орд:\n\n` +
      `▸ Нэр: ${s.name}\n` +
      `▸ Эрдэс: ${s.mineral}\n` +
      `▸ Нөөц: ${fmt(s.mt)} сая тонн\n\n` +
      `Орд руу нисч байна...`,
    target: { longitude: center[0], latitude: center[1], zoom: 8, pitch: 60, bearing: -20 },
  };
}

function handleWatershedStats(): CommandResult {
  return {
    type: 'stats',
    response:
      `💧 Усны ай савын дүн шинжилгээ:\n\n` +
      `▸ Нийт ай сав: ${STATS.watershed.total}\n` +
      `▸ Нийт талбай: ${fmt(STATS.watershed.totalArea)} км²\n\n` +
      `Уурхайн лицензтэй давхцаж байгаа ай сав: ${STATS.overlap.miningWatershed} тохиолдол\n\n` +
      `⚠️ Усны бохирдлын эрсдэл өндөр байна.`,
  };
}

function handleAllStats(): CommandResult {
  const s = STATS;
  return {
    type: 'stats',
    response:
      `📊 Монгол GIS — Ерөнхий тойм:\n\n` +
      `🗂 Уурхайн лиценз: ${s.license.total} (${s.license.active} идэвхтэй)\n` +
      `🌿 Хамгаалалт: ${s.protected.total} бүс, ${fmt(s.protected.totalArea)} км²\n` +
      `💧 Усны ай сав: ${s.watershed.total}, ${fmt(s.watershed.totalArea)} км²\n` +
      `🏢 Компани: ${s.company.total} (+${fmt(s.company.totalEmployees)} ажилтан)\n` +
      `⛏️ Нөөц: ${fmt(s.reserve.totalMT)} сая тонн\n` +
      `⚠️ Эрсдэл: ${s.risk.total} бүс (${s.risk.byLevel['critical'] ?? 0} критик)\n` +
      `⚡ Давхцал: ${s.overlap.total} тохиолдол`,
  };
}

// ── Main parser ───────────────────────────────────────────────────────────────

export function parseCommand(input: string): CommandResult {
  const lower = input.toLowerCase().trim();

  // ── Navigation: fly to aimag ────────────────────────────────────────────
  if (/руу оч|руу нис|харагдацыг/.test(lower)) {
    for (const [name, vs] of Object.entries(AIMAG_DESTINATIONS)) {
      if (lower.includes(name.toLowerCase())) {
        return {
          type: 'fly',
          response: `✈️ ${name} аймаг руу нисч байна...`,
          target: vs,
        };
      }
    }
    // Fly to named company
    const company = companies.find(c =>
      lower.includes(String(c.properties.name ?? '').toLowerCase())
    );
    if (company) {
      return {
        type: 'fly',
        response: `🏢 ${String(company.properties.name)} руу нисч байна...`,
        target: {
          longitude: Number(company.properties.lng),
          latitude: Number(company.properties.lat),
          zoom: 9, pitch: 50, bearing: 0,
        },
      };
    }
  }

  // ── Calculations: total / general stats ─────────────────────────────────
  if (/нийт статистик|ерөнхий|бүгдийг|тойм/.test(lower)) {
    return handleAllStats();
  }

  // ── License statistics ──────────────────────────────────────────────────
  if (/лиценз.*(тоо|хэд|хэдэн|статистик|дүн)|нийт лиценз|хэдэн лиценз/.test(lower)) {
    return handleLicenseStats();
  }

  // ── Company statistics ──────────────────────────────────────────────────
  if (/компани.*(тоо|хэд|хэдэн|дүн)|нийт компани|хэдэн компани/.test(lower)) {
    return handleCompanyStats();
  }

  // ── Protected area statistics ───────────────────────────────────────────
  if (/хамгаалал.*(тоо|хэд|талбай|дүн)|хэдэн хамгаалалтт|нийт хамгаалал/.test(lower)) {
    return handleProtectedStats();
  }

  // ── Largest protected area ──────────────────────────────────────────────
  if (/хамгийн том.*(хамгаалал|байгал|дархан)|том хамгаалалттай/.test(lower)) {
    const s = STATS.protected.largest;
    return {
      type: 'stats',
      response: `🌿 Хамгийн том хамгаалалттай бүс:\n\n▸ ${s.name}\n▸ Талбай: ${fmt(s.area)} км²`,
    };
  }

  // ── Reserve / mineral statistics ────────────────────────────────────────
  if (/нийт нөөц|нөөц.*(хэд|тоо|дүн)|нийт орд|хэдэн орд/.test(lower)) {
    return handleReserveStats();
  }

  // ── Largest reserve ─────────────────────────────────────────────────────
  if (/хамгийн том орд|том уурхай|том нөөц/.test(lower)) {
    return handleLargestReserve();
  }

  // ── Specific mineral queries ────────────────────────────────────────────
  for (const mineral of ['зэс','нүүрс','алт','мөнгө','уран','молибден','төмөр']) {
    if (lower.includes(mineral) && /орд|нөөц|хаана|хаан|хайх/.test(lower)) {
      const result = handleMineralQuery(mineral);
      if (result) return result;
    }
  }

  // ── Watershed statistics ────────────────────────────────────────────────
  if (/(ай сав|гол).*(тоо|хэд|дүн|статистик)|нийт.*гол|усны дүн/.test(lower)) {
    return handleWatershedStats();
  }

  // ── Risk zone statistics ────────────────────────────────────────────────
  if (/эрсдэл.*(тоо|хэд|дүн|статистик)|нийт эрсдэл|критик/.test(lower)) {
    return handleRiskStats();
  }

  // ── Overlap analysis ────────────────────────────────────────────────────
  if (/давхцал|огтлолц|overlap/.test(lower)) {
    const action = detectAction(lower);
    if (action === 'hide') {
      return {
        type: 'show_overlap',
        response: '✅ Давхцалын харагдацыг нуулаа.',
        layerId: 'overlap', visible: false,
      };
    }
    if (/тоо|хэд|дүн|статистик|шинжилгээ|хэдэн/.test(lower) && action !== 'show') {
      return handleOverlapStats();
    }
    return {
      type: 'show_overlap',
      response:
        `⚡ Давхцалын бүс нутгийг харуулж байна.\n\n` +
        `Нийт ${STATS.overlap.total} давхцал илэрлээ:\n` +
        `▸ Лиценз × Хамгаалал: ${STATS.overlap.miningProtected}\n` +
        `▸ Лиценз × Ай сав: ${STATS.overlap.miningWatershed}`,
      layerId: 'overlap', visible: true,
    };
  }

  // ── Layer show / hide ───────────────────────────────────────────────────
  if (/харуул|нуу|нуух|идэвхжүүл|идэвхгүй|асаа|хаа/.test(lower)) {
    const layerId = detectLayer(lower);
    if (layerId) {
      const action = detectAction(lower);
      const visible = action !== 'hide';
      return {
        type: visible ? 'layer_show' : 'layer_hide',
        response: visible
          ? `✅ ${LAYER_LABELS[layerId]} давхарга харуулж байна.`
          : `🔲 ${LAYER_LABELS[layerId]} давхарга нуулаа.`,
        layerId, visible,
      };
    }
  }

  // ── Reset view ──────────────────────────────────────────────────────────
  if (/эхлэл|буцаа|reset|монгол бүтэн|бүтэн харагдац/.test(lower)) {
    return {
      type: 'reset',
      response: '🔄 Монголын бүтэн харагдацыг сэргээж байна.',
      target: INITIAL_VIEW_STATE,
    };
  }

  // ── Help / what can you do ──────────────────────────────────────────────
  if (/юу хийх|чадвар|тусалж|туслана|help/.test(lower)) {
    return {
      type: 'stats',
      response:
        `🤖 Би дараах командуудыг ойлгоно:\n\n` +
        `✈️ Навигаци: "Өмнөговь руу оч"\n` +
        `📊 Тооцоолол: "Нийт лицензийн тоо хэд вэ"\n` +
        `💎 Эрдэс: "Зэсийн орд хаана байна"\n` +
        `🌿 Хамгаалал: "Нийт хамгаалалттай бүс хэд вэ"\n` +
        `⚡ Давхцал: "Давхцалын дүн шинжилгээ"\n` +
        `⚠️ Эрсдэл: "Критик эрсдэлийн бүс хэд байна"\n` +
        `👁️ Давхарга: "Эрсдэлийн бүс харуул"`,
    };
  }

  // ── Fallback ────────────────────────────────────────────────────────────
  return {
    type: 'unknown',
    response:
      `Уучлаарай, "${input}" командыг ойлгосонгүй.\n\n` +
      `Туршаад үзнэ үү:\n` +
      `▸ "Өмнөговь руу оч"\n` +
      `▸ "Нийт лицензийн тоо хэд вэ"\n` +
      `▸ "Зэсийн орд хаана байна"\n` +
      `▸ "Давхцалын дүн шинжилгээ"\n` +
      `▸ "Юу хийх чадвартай вэ"`,
  };
}

export const EXAMPLE_COMMANDS = [
  'Өмнөговь руу оч',
  'Нийт лицензийн тоо хэд вэ',
  'Зэсийн орд хаана байна',
  'Нийт нөөцийн дүн шинжилгээ',
  'Давхцалын дүн шинжилгээ',
  'Хамгийн том орд хаана байна',
  'Нийт компаниудын статистик',
  'Критик эрсдэлийн бүс хэд байна',
  'Нийт хамгаалалттай бүс хэд вэ',
  'Нүүрсний орд хаана байна',
  'Эрсдэлийн бүс харуул',
  'Эхлэл харагдацруу буцаа',
];
