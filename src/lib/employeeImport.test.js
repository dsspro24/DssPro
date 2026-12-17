import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEmployeeImportPreview,
  getDefaultEmployeeImportPresetId,
  getEmployeePresetNameForResourcePreset,
  normalizeEmployeeImportDate,
  parseEmployeeCsv,
  suggestEmployeeImportMapping,
} from './employeeImport.js';

test('CSV parser supports BOM, semicolon separators, escaped quotes, and embedded newlines', () => {
  assert.deepEqual(parseEmployeeCsv('\uFEFFVardas;Pastaba\r\nJonas;"Sako ""taip""\nvisada"\r\n'), [
    ['Vardas', 'Pastaba'],
    ['Jonas', 'Sako "taip"\nvisada'],
  ]);
});

test('CSV parser rejects unterminated quoted cells', () => {
  assert.throws(() => parseEmployeeCsv('Vardas;El. paštas\nJonas;"jonas@example.invalid'), /neužbaigta kabutė/);
});

test('CSV parser rejects malformed quotation marks', () => {
  assert.throws(() => parseEmployeeCsv('Vardas,Pavardė\nJonas,"Jonaitis"x'), /CSV failas sugadintas/);
  assert.throws(() => parseEmployeeCsv('Vardas,Pavardė\nJonas,Jo"naitis'), /CSV failas sugadintas/);
});

test('column mapping recognizes Lithuanian headers without diacritics and English alternatives', () => {
  const mapping = suggestEmployeeImportMapping([
    'Vardas',
    'Pavarde',
    'Email address',
    'Contract No.',
    'Job title',
    'Medical certificate valid until',
    'Ruosinys',
  ]);

  assert.deepEqual(mapping, {
    firstName: '0',
    lastName: '1',
    email: '2',
    contractNumber: '3',
    position: '4',
    medicalCertificateValidUntil: '5',
    preset: '6',
  });
});

test('preview marks invalid data and repeated emails, and assigns rows only within plan capacity', () => {
  const preview = buildEmployeeImportPreview({
    rows: [
      ['Jonas', 'Jonaitis', 'jonas@example.invalid', 'A-1', 'Vairuotojas', '', ''],
      ['Jonas', 'Jonaitis', 'JONAS@example.invalid', 'A-2', '', '', ''],
      ['', 'Pavardė', 'bad-email', 'A-3', '', '', ''],
      ['Ieva', 'Ievaitė', 'ieva@example.invalid', 'A-4', '', '', ''],
    ],
    mapping: {
      firstName: '0',
      lastName: '1',
      email: '2',
      contractNumber: '3',
      position: '4',
      medicalCertificateValidUntil: '5',
      preset: '6',
    },
    employeeLimit: 2,
    employeeCount: 1,
  });

  assert.deepEqual(preview.map((row) => row.errors.length === 0), [true, false, false, false]);
  assert.match(preview[1].errors.join(' '), /Dublikatas/);
  assert.match(preview[2].errors.join(' '), /Netinkamas el. pašto/);
  assert.match(preview[3].errors.join(' '), /plano darbuotojų limitas/);
});

test('date parsing accepts Lithuanian and ISO dates and rejects invalid calendar dates', () => {
  assert.equal(normalizeEmployeeImportDate('31.12.2026'), '2026-12-31');
  assert.equal(normalizeEmployeeImportDate('12/31/2026'), '2026-12-31');
  assert.equal(normalizeEmployeeImportDate('2026-12-31'), '2026-12-31');
  assert.equal(normalizeEmployeeImportDate('31.02.2026'), null);
});

test('industry directions map to the expected employee template names', () => {
  assert.equal(getEmployeePresetNameForResourcePreset('construction'), 'Statybininkas');
  assert.equal(getEmployeePresetNameForResourcePreset('office'), 'Biuro darbuotojas');
});

test('default employee import preset follows the company direction before other saved presets', () => {
  const presets = [
    { id: 'my-preset', name: 'Mano ruošinys', resourceIds: ['doc-1'] },
    { id: 'office-preset', name: 'Biuro darbuotojas', industryPresetId: 'office', resourceIds: ['doc-2'] },
    { id: 'construction-preset', name: 'Statybininkas', industryPresetId: 'construction', resourceIds: ['doc-3'] },
  ];

  assert.equal(getDefaultEmployeeImportPresetId('construction', presets), 'construction-preset');
  assert.equal(getDefaultEmployeeImportPresetId('office', presets), 'office-preset');
  assert.equal(getDefaultEmployeeImportPresetId('trade-logistics', [{ id: 'old-default', name: 'Sandėlio darbuotojas', resourceIds: ['doc-4'] }]), 'old-default');
  assert.equal(getDefaultEmployeeImportPresetId('manufacturing', presets), '');
});

test('selected import preset is applied to every employee instead of the file column', () => {
  const preview = buildEmployeeImportPreview({
    rows: [
      ['Jonas', 'Jonaitis', 'jonas@example.invalid', 'A-1', 'Kitas'],
      ['Ieva', 'Ievaitė', 'ieva@example.invalid', 'A-2', 'Nerastas'],
    ],
    mapping: { firstName: '0', lastName: '1', email: '2', contractNumber: '3', preset: '4' },
    presets: [
      { id: 'industry-default', name: 'Statybininkas', resourceIds: ['doc-1', 'doc-2'] },
      { id: 'other', name: 'Kitas', resourceIds: ['doc-3'] },
    ],
    presetChoice: 'industry-default',
  });

  assert.deepEqual(preview.map((row) => row.presetName), ['Statybininkas', 'Statybininkas']);
  assert.deepEqual(preview.map((row) => row.resourceIds), [['doc-1', 'doc-2'], ['doc-1', 'doc-2']]);
  assert.deepEqual(preview.map((row) => row.errors), [[], []]);
});
