import { useEffect, useMemo, useRef, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import {
  buildEmployeeImportPreview,
  employeeImportFields,
  getEmployeeImportErrorMessage,
  parseEmployeeCsv,
  suggestEmployeeImportMapping,
} from './lib/employeeImport.js';

const maximumFileBytes = 2 * 1024 * 1024;
const maximumEmployeeRows = 500;
const maximumFileColumns = 100;
const batchSize = 5;

const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
const primaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-800 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50';
const inputClass = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm';

function isBlankRow(row) {
  return !row.some((cell) => String(cell ?? '').trim() !== '');
}

function getDisplayValue(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return String(value ?? '');
}

function quoteCsvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function downloadEmployeeTemplate() {
  const rows = [
    ['Vardas', 'Pavardė', 'El. paštas', 'Sutarties Nr.', 'Pareigos', 'Med. pažymėjimas iki', 'Ruošinys'],
    ['Jonas', 'Jonaitis', 'jonas@example.invalid', 'DS-001', 'Darbuotojas', '2026-12-31', ''],
    ['Ieva', 'Ievaitė', 'ieva@example.invalid', 'DS-002', 'Biuro darbuotoja', '2027-06-30', ''],
  ];
  const content = `\uFEFF${rows.map((row) => row.map(quoteCsvCell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'dss-pro-darbuotoju-sablonas.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export default function EmployeeImport({
  onClose,
  organizationId,
  employees,
  archivedEmployees,
  presets,
  defaultPresetId = '',
  employeeLimit,
  employeeSeatCount,
  isBlocked,
  blockReason,
  onImportEmployee,
  onImportSessionStart,
  onImportSessionEnd,
}) {
  const dialogRef = useRef(null);
  const [phase, setPhase] = useState('file');
  const [fileError, setFileError] = useState('');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [presetChoice, setPresetChoice] = useState(defaultPresetId || 'from-file');
  const [outcomes, setOutcomes] = useState([]);
  const [importedEmployees, setImportedEmployees] = useState([]);
  const [processedCount, setProcessedCount] = useState(0);
  const [isImporting, setIsImporting] = useState(false);
  const onImportSessionStartRef = useRef(onImportSessionStart);
  const onImportSessionEndRef = useRef(onImportSessionEnd);

  useEffect(() => {
    const dialog = dialogRef.current;
    const endSession = onImportSessionEndRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    onImportSessionStartRef.current?.(organizationId);
    return () => endSession?.();
  }, [organizationId]);

  const currentEmployees = useMemo(() => [
    ...(employees ?? []),
    ...(archivedEmployees ?? []).map((record) => record.employee).filter(Boolean),
    ...importedEmployees.filter((employee) => !(employees ?? []).some((current) => current.id && current.id === employee.id)),
  ], [archivedEmployees, employees, importedEmployees]);

  const preview = useMemo(() => buildEmployeeImportPreview({
    rows,
    mapping,
    employees: currentEmployees,
    presets,
    presetChoice,
    employeeLimit,
    employeeCount: employeeSeatCount + importedEmployees.filter((employee) => !(employees ?? []).some((current) => current.id && current.id === employee.id)).length,
  }), [currentEmployees, employeeLimit, employeeSeatCount, employees, importedEmployees, mapping, presetChoice, presets, rows]);

  const close = () => {
    if (isImporting) return;
    if (dialogRef.current?.open) dialogRef.current.close();
    onClose?.();
  };

  const reset = () => {
    setPhase('file');
    setFileError('');
    setFileName('');
    setHeaders([]);
    setRows([]);
    setMapping({});
    setPresetChoice(defaultPresetId || 'from-file');
    setOutcomes([]);
    setProcessedCount(0);
  };

  const loadFile = async (file) => {
    setFileError('');
    if (!file) return;
    if (file.size > maximumFileBytes) {
      setFileError('Failas viršija 2 MB dydžio limitą.');
      return;
    }

    const extension = file.name.split('.').pop()?.toLocaleLowerCase('lt');
    if (!['csv', 'xlsx'].includes(extension)) {
      setFileError('Pasirinkite CSV arba XLSX failą.');
      return;
    }

    try {
      const sourceRows = extension === 'csv'
        ? parseEmployeeCsv(await file.text())
        : await readSheet(file);
      const nonEmptyRows = sourceRows.filter((row) => Array.isArray(row) && !isBlankRow(row));
      if (nonEmptyRows.length < 2) {
        throw new Error('Faile turi būti stulpelių antraštės ir bent viena darbuotojo eilutė.');
      }
      if (nonEmptyRows.length - 1 > maximumEmployeeRows) {
        throw new Error('Faile gali būti ne daugiau kaip 500 darbuotojų eilučių.');
      }

      const headerRow = nonEmptyRows[0];
      const columnCount = Math.max(headerRow.length, ...nonEmptyRows.slice(1).map((row) => row.length));
      if (columnCount > maximumFileColumns) {
        throw new Error('Faile gali būti ne daugiau kaip 100 stulpelių.');
      }
      const nextHeaders = Array.from({ length: columnCount }, (_, index) => {
        const label = getDisplayValue(headerRow[index]).trim();
        return label || `Stulpelis ${index + 1}`;
      });
      setFileName(file.name);
      setHeaders(nextHeaders);
      setRows(nonEmptyRows.slice(1).map((row) => Array.from({ length: columnCount }, (_, index) => row[index] ?? '')));
      setMapping(suggestEmployeeImportMapping(nextHeaders));
      setPhase('mapping');
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setFileError(message.startsWith('CSV failas sugadintas:') || message.startsWith('Faile turi būti')
        || message.startsWith('Faile gali būti')
        ? message
        : 'Failo nuskaityti nepavyko. Patikrinkite, ar CSV arba XLSX failas nesugadintas.');
    }
  };

  const updateMapping = (key, value) => setMapping((current) => ({ ...current, [key]: value }));

  const startImport = async () => {
    if (isBlocked) {
      setFileError(blockReason || 'Darbuotojų importas šiuo metu negalimas.');
      return;
    }
    const eligibleRows = preview.filter((row) => row.errors.length === 0);
    const initialOutcomes = preview.map((row) => ({
      ...row,
      status: row.errors.length ? 'skipped' : 'waiting',
      result: row.errors.join(' '),
    }));
    setOutcomes(initialOutcomes);
    setPhase('importing');
    setIsImporting(true);
    setProcessedCount(0);
    let processed = 0;

    for (let start = 0; start < eligibleRows.length; start += batchSize) {
      const batch = eligibleRows.slice(start, start + batchSize);
      for (const row of batch) {
        try {
          const importedEmployee = await onImportEmployee(row.employee, row.resourceIds);
          setImportedEmployees((current) => [...current, importedEmployee ?? row.employee]);
          const resultText = importedEmployee?.invitationEmailSent
            ? 'Darbuotojas sukurtas, kvietimas išsiųstas.'
            : importedEmployee?.existingAccount
              ? 'Darbuotojas sukurtas ir susietas su esama paskyra.'
              : 'Darbuotojas sukurtas.';
          setOutcomes((current) => current.map((item) => item.rowNumber === row.rowNumber
            ? { ...item, status: 'created', result: resultText }
            : item));
        } catch (error) {
          setOutcomes((current) => current.map((item) => item.rowNumber === row.rowNumber
            ? { ...item, status: 'skipped', result: getEmployeeImportErrorMessage(error) }
            : item));
        }
        processed += 1;
        setProcessedCount(processed);
      }
    }

    setIsImporting(false);
    setPhase('result');
  };

  const createdCount = outcomes.filter((row) => row.status === 'created').length;
  const skippedCount = outcomes.filter((row) => row.status === 'skipped').length;
  const readyCount = preview.filter((row) => row.errors.length === 0).length;
  const invalidCount = preview.length - readyCount;
  const sampleRows = rows.slice(0, 4);
  const selectedPreset = presets.find((preset) => preset.id === presetChoice);
  const recommendedPreset = presets.find((preset) => preset.id === defaultPresetId);
  const otherPresets = presets.filter((preset) => preset.id !== defaultPresetId);
  const documentCountLabel = (count) => {
    const lastTwoDigits = count % 100;
    const lastDigit = count % 10;
    if (lastTwoDigits >= 11 && lastTwoDigits <= 19) return `${count} dokumentų`;
    if (lastDigit === 1) return `${count} dokumentas`;
    if (lastDigit >= 2 && lastDigit <= 9) return `${count} dokumentai`;
    return `${count} dokumentų`;
  };

  return <dialog
    ref={dialogRef}
    aria-labelledby="employee-import-title"
    onCancel={(event) => {
      if (isImporting) event.preventDefault();
      else onClose?.();
    }}
    className="m-auto max-h-[92vh] w-[calc(100%-2rem)] max-w-5xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-950/60"
  >
    <div className="p-5 sm:p-7">
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Darbuotojų sąrašas</p>
          <h2 id="employee-import-title" className="mt-1 text-xl font-bold text-slate-950">Importuoti darbuotojus</h2>
          <p className="mt-1 text-sm text-slate-600">Įkelkite CSV arba XLSX failą. Importas nieko neišsiųs, kol nepatvirtinsite peržiūros.</p>
        </div>
        <button type="button" aria-label="Uždaryti importo langą" className="rounded-md p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50" onClick={close} disabled={isImporting}>×</button>
      </header>

      {phase === 'file' && <section className="space-y-4">
        <button type="button" className={buttonClass} onClick={downloadEmployeeTemplate}>Atsisiųsti šabloną</button>
        <label className="block rounded-lg border-2 border-dashed border-slate-300 p-7 text-center hover:border-emerald-700">
          <span className="block font-semibold text-slate-800">Pasirinkite CSV arba XLSX failą</span>
          <span className="mt-1 block text-sm text-slate-500">Didžiausias failas – 2 MB, iki 500 darbuotojų eilučių.</span>
          <input
            className="sr-only"
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              loadFile(file);
            }}
          />
        </label>
      </section>}

      {phase === 'mapping' && <section className="space-y-5">
        <p className="text-sm text-slate-600">Failas: <strong>{fileName}</strong>. Patikrinkite pasiūlytą susiejimą; kelių pirmųjų eilučių duomenys pateikti žemiau.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {employeeImportFields.map(({ key, label }) => <label key={key} className="text-sm font-medium">
            {label}
            <select className={inputClass} value={mapping[key] ?? ''} onChange={(event) => updateMapping(key, event.target.value)}>
              <option value="">Nesusieta</option>
              {headers.map((header, index) => <option value={String(index)} key={`${index}-${header}`}>{header}</option>)}
            </select>
          </label>)}
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-left text-xs">
            <thead className="bg-slate-50"><tr>{headers.map((header, index) => <th className="whitespace-nowrap px-3 py-2 font-semibold" key={`${index}-${header}`}>{header}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{sampleRows.map((row, rowIndex) => <tr key={rowIndex}>{headers.map((header, index) => <td className="max-w-56 truncate px-3 py-2" key={`${rowIndex}-${index}`} title={getDisplayValue(row[index])}>{getDisplayValue(row[index]) || '—'}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <button type="button" className={buttonClass} onClick={() => { reset(); setFileError(''); }}>Pasirinkti kitą failą</button>
          <button type="button" className={primaryButtonClass} onClick={() => { setFileError(''); setPhase('preview'); }}>Tęsti į peržiūrą</button>
        </div>
      </section>}

      {phase === 'preview' && <section className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3"><strong className="block text-lg text-emerald-900">{readyCount}</strong><span className="text-sm text-emerald-800">Bus importuota</span></div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3"><strong className="block text-lg text-amber-900">{invalidCount}</strong><span className="text-sm text-amber-800">Su klaidomis / bus praleista</span></div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><strong className="block text-lg text-slate-900">{rows.length}</strong><span className="text-sm text-slate-600">Eilučių faile</span></div>
        </div>
        <label className="block max-w-xl text-sm font-medium">Dokumentų ruošinys
          <select className={inputClass} value={presetChoice} onChange={(event) => setPresetChoice(event.target.value)}>
            {recommendedPreset && <option value={recommendedPreset.id}>Pagal įmonės kryptį: {recommendedPreset.name} · {documentCountLabel(recommendedPreset.resourceIds?.length ?? 0)}</option>}
            {otherPresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name} · {documentCountLabel(preset.resourceIds?.length ?? 0)}</option>)}
            <option value="from-file">Naudoti ruošinį iš Excel failo stulpelio</option>
            <option value="none">Nepriskirti dokumentų</option>
          </select>
        </label>
        <div aria-live="polite" className="max-w-xl rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
          {selectedPreset
            ? <><p className="font-semibold">Visiems darbuotojams bus priskirti šio ruošinio dokumentai</p><p className="mt-1">{selectedPreset.name} · {documentCountLabel(selectedPreset.resourceIds?.length ?? 0)}</p></>
            : presetChoice === 'from-file'
              ? <><p className="font-semibold">Ruošinys parenkamas iš Excel failo stulpelio.</p><p className="mt-1">Peržiūrėkite kiekvienam darbuotojui priskiriamą ruošinį ir dokumentų skaičių žemiau.</p></>
              : <p className="font-semibold">Dokumentai darbuotojams nebus priskirti.</p>}
        </div>
        {isBlocked && <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{blockReason || 'Darbuotojų importas šiuo metu negalimas.'}</p>}
        <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50"><tr><th className="px-3 py-2">Eil.</th><th className="px-3 py-2">Darbuotojas</th><th className="px-3 py-2">El. paštas</th><th className="px-3 py-2">Ruošinys</th><th className="px-3 py-2">Būsena</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{preview.map((row) => <tr key={row.rowNumber}>
              <td className="px-3 py-2">{row.rowNumber}</td>
              <td className="px-3 py-2">{row.employee.name || '—'}</td>
              <td className="px-3 py-2">{row.employee.email || '—'}</td>
              <td className="px-3 py-2">{row.presetName ? `${row.presetName} · ${documentCountLabel(row.resourceIds.length)}` : '—'}</td>
              <td className="min-w-60 px-3 py-2">{row.errors.length ? <span className="text-rose-700">{row.errors.join(' ')}</span> : <span className="text-emerald-800">Paruošta importuoti</span>}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <button type="button" className={buttonClass} onClick={() => setPhase('mapping')}>Grįžti į susiejimą</button>
          <button type="button" className={primaryButtonClass} disabled={!readyCount || isBlocked} onClick={startImport}>Patvirtinti ir importuoti {readyCount}</button>
        </div>
      </section>}

      {phase === 'importing' && <section className="space-y-3">
        <p role="status" className="font-semibold text-slate-800">Importuojama: apdorota {processedCount} iš {readyCount} darbuotojų.</p>
        <progress className="w-full" max={Math.max(readyCount, 1)} value={processedCount} />
        <p className="text-sm text-slate-600">Darbuotojai apdorojami grupėmis iki 5, paeiliui; vieno darbuotojo klaida kitų importo eigą nestabdo.</p>
      </section>}

      {phase === 'result' && <section className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h3 className="font-semibold text-slate-900">Importas baigtas</h3>
          <p className="mt-1 text-sm text-slate-700">Sukurta: <strong>{createdCount}</strong> · Praleista: <strong>{skippedCount}</strong>.</p>
        </div>
        <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50"><tr><th className="px-3 py-2">Eil.</th><th className="px-3 py-2">Darbuotojas</th><th className="px-3 py-2">El. paštas</th><th className="px-3 py-2">Rezultatas</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{outcomes.map((row) => <tr key={row.rowNumber}>
              <td className="px-3 py-2">{row.rowNumber}</td>
              <td className="px-3 py-2">{row.employee.name || '—'}</td>
              <td className="px-3 py-2">{row.employee.email || '—'}</td>
              <td className={`min-w-64 px-3 py-2 ${row.status === 'created' ? 'text-emerald-800' : 'text-rose-700'}`}>{row.result}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={() => { reset(); setImportedEmployees([]); }}>Importuoti kitą failą</button>
          <button type="button" className={primaryButtonClass} onClick={close}>Uždaryti</button>
        </div>
      </section>}

      {fileError && <p role="alert" className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{fileError}</p>}
    </div>
  </dialog>;
}
