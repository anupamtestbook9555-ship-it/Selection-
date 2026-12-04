import { ScLedgerEntry, SyllabusTopic, VocabWord } from '../types/game';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export interface SheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetTitles: string[];
}

export async function createStudySpreadsheet(
  accessToken: string,
  title = 'Horney4Selection Study Ledger'
): Promise<SheetMetadata> {
  const res = await fetch(SHEETS_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: 'Vocab' } },
        { properties: { title: 'Syllabus' } },
        { properties: { title: 'SC_Ledger' } },
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Google Sheets API error (${res.status})`);
  }

  const data = await res.json();
  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || title,
    spreadsheetUrl: data.spreadsheetUrl,
    sheetTitles: (data.sheets || []).map((s: { properties?: { title?: string } }) => s.properties?.title || ''),
  };
}

export async function fetchSpreadsheetMeta(accessToken: string, spreadsheetId: string): Promise<SheetMetadata> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const res = await fetch(`${SHEETS_BASE}/${encodeURIComponent(cleanId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Unable to read spreadsheet (${res.status})`);
  }

  const data = await res.json();
  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}`,
    sheetTitles: (data.sheets || [])
      .map((s: { properties?: { title?: string } }) => s.properties?.title || '')
      .filter(Boolean),
  };
}

export async function exportDataToSheetTab(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  rows: (string | number)[][]
): Promise<void> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const meta = await fetchSpreadsheetMeta(accessToken, cleanId);

  if (!meta.sheetTitles.includes(tabName)) {
    const addRes = await fetch(`${SHEETS_BASE}/${encodeURIComponent(cleanId)}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: tabName } } }],
      }),
    });
    if (!addRes.ok) {
      const err = await addRes.json().catch(() => ({}));
      throw new Error(err?.error?.message || 'Failed to create sheet tab');
    }
  }

  const clearRes = await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(cleanId)}/values/${encodeURIComponent(`${tabName}!A:Z`)}:clear`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!clearRes.ok) {
    const err = await clearRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to clear target range');
  }

  const updateRes = await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(cleanId)}/values/${encodeURIComponent(`${tabName}!A1`)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows }),
    }
  );

  if (!updateRes.ok) {
    const err = await updateRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to write rows to Google Sheets');
  }
}

export async function readSheetTabValues(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<string[][]> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const res = await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(cleanId)}/values/${encodeURIComponent(`${tabName}!A1:K500`)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to read tab "${tabName}"`);
  }
  const data = await res.json();
  return Array.isArray(data.values) ? data.values : [];
}

export function buildVocabSheetRows(vocab: VocabWord[]): (string | number)[][] {
  return [
    ['Word', 'Phonetic', 'Hindi_Meaning', 'English_Meaning', 'Part_of_Speech', 'Synonyms', 'Antonyms', 'Mnemonic_Notes', 'Exam_Tag', 'SRS_Stage', 'Next_Review'],
    ...vocab
      .filter((w) => !w.isDeleted)
      .map((w) => [
        w.word,
        w.phonetic,
        w.hindi,
        w.english,
        w.pos,
        w.synonyms,
        w.antonyms,
        w.mnemonic,
        w.examTag,
        w.stage,
        w.nextReview,
      ]),
  ];
}

export function buildSyllabusSheetRows(syllabus: SyllabusTopic[]): (string | number)[][] {
  return [
    ['Subject', 'Chapter_Topic', 'Status', 'Priority', 'Target_Date'],
    ...syllabus
      .filter((s) => !s.isDeleted)
      .map((s) => [s.subjectId, s.chapter, s.status, s.priority, s.targetDate]),
  ];
}

export function buildLedgerSheetRows(ledger: ScLedgerEntry[]): (string | number)[][] {
  return [
    ['Date', 'Type', 'Source', 'SC_Amount', 'Note', 'Ref_ID'],
    ...ledger.map((tx) => [
      new Date(tx.createdAtMs).toISOString(),
      tx.type,
      tx.source,
      tx.amount,
      tx.note,
      tx.refId,
    ]),
  ];
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}
