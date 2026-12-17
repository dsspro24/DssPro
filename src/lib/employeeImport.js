export const employeeImportFields = [
  {
    key: 'firstName',
    label: 'Vardas',
    aliases: ['vardas', 'first name', 'firstname', 'given name', 'forename'],
  },
  {
    key: 'lastName',
    label: 'Pavardė',
    aliases: ['pavarde', 'last name', 'lastname', 'family name', 'surname'],
  },
  {
    key: 'email',
    label: 'El. paštas',
    aliases: ['el pastas', 'el paštas', 'email', 'email address', 'e mail', 'mail'],
  },
  {
    key: 'contractNumber',
    label: 'Sutarties Nr.',
    aliases: ['sutarties nr', 'darbo sutarties nr', 'contract number', 'contract no', 'contract id'],
  },
  {
    key: 'position',
    label: 'Pareigos',
    aliases: ['pareigos', 'position', 'job title', 'job position', 'role'],
  },
  {
    key: 'medicalCertificateValidUntil',
    label: 'Med. pažymėjimas iki',
    aliases: ['med pazymėjimas iki', 'med pazymėjimas', 'sveikatos pažymėjimas iki', 'sveikatos pažymėjimo galiojimas', 'medical certificate valid until', 'medical certificate expiry', 'health certificate valid until', 'health certificate'],
  },
  {
    key: 'preset',
    label: 'Ruošinys',
    aliases: ['ruosinys', 'dokumento ruosinys', 'assignment preset', 'employee template', 'assigned template', 'template', 'preset'],
  },
];

const normalizeHeader = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('lt')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

export function suggestEmployeeImportMapping(headers) {
  const normalizedHeaders = headers.map(normalizeHeader);
  return Object.fromEntries(employeeImportFields.map(({ key, aliases }) => {
    const normalizedAliases = aliases.map(normalizeHeader).sort((left, right) => right.length - left.length);
    let index = normalizedHeaders.findIndex((header) => normalizedAliases.includes(header));
    if (index < 0) {
      index = normalizedHeaders.findIndex((header) => normalizedAliases.some((alias) => header.includes(alias)));
    }
    return [key, index < 0 ? '' : String(index)];
  }));
}

function detectCsvDelimiter(text) {
  let quoted = false;
  const counts = { ',': 0, ';': 0, '\t': 0 };
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && (character === ',' || character === ';' || character === '\t')) {
      counts[character] += 1;
    } else if (!quoted && (character === '\r' || character === '\n')) {
      break;
    }
  }
  return Object.entries(counts).sort((left, right) => right[1] - left[1])[0][0];
}

export function parseEmployeeCsv(text) {
  const source = String(text ?? '').replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(source);
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  let afterQuote = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
        afterQuote = true;
      } else {
        cell += character;
      }
    } else if (afterQuote && character === delimiter) {
      row.push(cell);
      cell = '';
      afterQuote = false;
    } else if (afterQuote && (character === '\r' || character === '\n')) {
      if (character === '\r' && source[index + 1] === '\n') index += 1;
      row.push(cell);
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
      afterQuote = false;
    } else if (afterQuote && (character === ' ' || character === '\t')) {
      continue;
    } else if (afterQuote) {
      throw new Error('CSV failas sugadintas: netaisyklingas kabučių formatas.');
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === '"') {
      throw new Error('CSV failas sugadintas: netaisyklingas kabučių formatas.');
    } else if (character === delimiter) {
      row.push(cell);
      cell = '';
    } else if (character === '\r' || character === '\n') {
      if (character === '\r' && source[index + 1] === '\n') index += 1;
      row.push(cell);
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }

  if (quoted) throw new Error('CSV failas sugadintas: neužbaigta kabutė.');
  row.push(cell);
  if (row.some((value) => value.trim() !== '')) rows.push(row);
  return rows;
}

export function normalizeEmployeeImportDate(value) {
  if (value === null || value === undefined || value === '') return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 100000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000).toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  const isoMatch = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  const localMatch = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  let localDateParts = null;
  if (localMatch) {
    const first = Number(localMatch[1]);
    const second = Number(localMatch[2]);
    localDateParts = first > 12
      ? [Number(localMatch[3]), second, first]
      : second > 12
        ? [Number(localMatch[3]), first, second]
        : [Number(localMatch[3]), second, first];
  }
  const parts = isoMatch
    ? [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])]
    : localDateParts;
  if (!parts) return null;
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const normalizeIdentity = (value) => String(value ?? '').trim().toLocaleLowerCase('lt');

export function buildEmployeeImportPreview({
  rows,
  mapping,
  employees = [],
  presets = [],
  presetChoice = 'from-file',
  employeeLimit = null,
  employeeCount = 0,
}) {
  const emailSet = new Set(employees.map((employee) => normalizeIdentity(employee.email)).filter(Boolean));
  const contractSet = new Set(employees.map((employee) => normalizeIdentity(employee.contractNumber)).filter(Boolean));
  let availableSeats = Number.isFinite(employeeLimit)
    ? Math.max(0, employeeLimit - employeeCount)
    : Infinity;

  const mappedValue = (row, key) => {
    const index = Number(mapping[key]);
    return Number.isInteger(index) && index >= 0 ? row[index] : '';
  };
  const findPreset = (name) => presets.find((preset) => normalizeHeader(preset.name) === normalizeHeader(name));

  return rows.map((row, index) => {
    const firstName = String(mappedValue(row, 'firstName') ?? '').trim();
    const lastName = String(mappedValue(row, 'lastName') ?? '').trim();
    const email = String(mappedValue(row, 'email') ?? '').trim().toLocaleLowerCase('lt');
    const contractNumber = String(mappedValue(row, 'contractNumber') ?? '').trim();
    const position = String(mappedValue(row, 'position') ?? '').trim() || 'Darbuotojas';
    const rawMedicalDate = mappedValue(row, 'medicalCertificateValidUntil');
    const rawPreset = String(mappedValue(row, 'preset') ?? '').trim();
    const errors = [];
    let medicalCertificateValidUntil = '';

    if (!firstName || !lastName) errors.push('Trūksta vardo arba pavardės.');
    if (!email) errors.push('Trūksta el. pašto.');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Netinkamas el. pašto adresas.');
    if (!contractNumber) errors.push('Trūksta sutarties numerio.');

    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (emailSet.has(email)) errors.push('Dublikatas: šis el. paštas jau yra įmonėje arba importo faile.');
    }
    if (contractNumber && contractSet.has(normalizeIdentity(contractNumber))) {
      errors.push('Dublikatas: sutarties numeris jau naudojamas įmonėje arba importo faile.');
    }

    if (rawMedicalDate !== null && rawMedicalDate !== undefined && String(rawMedicalDate).trim() !== '') {
      medicalCertificateValidUntil = normalizeEmployeeImportDate(rawMedicalDate) ?? '';
      if (!medicalCertificateValidUntil) errors.push('Netinkama medicininio pažymėjimo data.');
    }

    let preset = null;
    if (presetChoice !== 'none') {
      if (presetChoice === 'from-file') {
        if (rawPreset) {
          preset = findPreset(rawPreset);
          if (!preset) errors.push(`Ruošinys „${rawPreset}“ nerastas.`);
        }
      } else {
        preset = presets.find((item) => item.id === presetChoice) ?? null;
        if (!preset) errors.push('Pasirinktas ruošinys neberastas.');
      }
    }

    if (errors.length === 0 && availableSeats <= 0) errors.push('Pasiektas plano darbuotojų limitas.');
    if (errors.length === 0) {
      emailSet.add(email);
      contractSet.add(normalizeIdentity(contractNumber));
      availableSeats -= 1;
    }

    return {
      rowNumber: index + 2,
      source: row.map((value) => String(value ?? '')),
      employee: {
        firstName,
        lastName,
        name: `${firstName} ${lastName}`.trim(),
        email,
        contractNumber,
        position,
        medicalCertificateValidUntil,
      },
      resourceIds: preset?.resourceIds ?? [],
      presetName: preset?.name ?? '',
      errors,
    };
  });
}

export function getEmployeePresetNameForResourcePreset(presetId) {
  return {
    basic: 'Darbuotojas',
    office: 'Biuro darbuotojas',
    'trade-logistics': 'Sandėlio darbuotojas',
    construction: 'Statybininkas',
    manufacturing: 'Gamybos darbuotojas',
  }[presetId] ?? 'Darbuotojas';
}

export function getDefaultEmployeeImportPresetId(resourcePresetId, presets = []) {
  const usablePresets = presets.filter((preset) => Array.isArray(preset.resourceIds) && preset.resourceIds.length > 0);
  return usablePresets.find((preset) => preset.industryPresetId === resourcePresetId)?.id
    ?? usablePresets.find((preset) => preset.name === getEmployeePresetNameForResourcePreset(resourcePresetId))?.id
    ?? '';
}

export function getEmployeeImportErrorMessage(error) {
  const message = String(error?.message ?? error ?? '').toLocaleLowerCase('lt');
  if (/already listed|already.*organization|email.*already/.test(message)) return 'Dublikatas: šis el. paštas jau yra įmonėje.';
  if (/contract number.*already assigned/.test(message)) return 'Dublikatas: sutarties numeris jau naudojamas įmonėje.';
  if (/employee.*limit|limit.*employee|seat limit/.test(message)) return 'Pasiektas plano darbuotojų limitas.';
  if (/subscription.*inactive|subscription.*not active/.test(message)) return 'Įmonės prenumerata neaktyvi.';
  if (/invalid.*email|email.*invalid/.test(message)) return 'Netinkamas el. pašto adresas.';
  if (/name and contract number are required/.test(message)) return 'Trūksta vardo arba sutarties numerio.';
  return 'Kvietimo išsiųsti nepavyko dėl laikinos klaidos.';
}
