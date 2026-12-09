'use client';
import { useState, useTransition } from 'react';
import Papa from 'papaparse';
import { FileUp, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormAlert } from '@/components/auth-form-bits';
import { importQuestions } from '../actions';

const CSV_TEMPLATE = `code,subject,topic,qtype,marks,difficulty,status,statement,option_a,option_b,option_c,option_d,correct,nat_min,nat_max,source_kind,exam_year,paper,question_number,source_name,source_url,verification_status,answer_summary,solution,concept,formulas,common_mistakes
GW-OS-0100,operating-systems,deadlocks,MCQ,1,easy,draft,"Which condition is NOT necessary for deadlock?",Mutual exclusion,Hold and wait,Preemption,Circular wait,C,,,editor_original,,,,Editorial team,,unverified,Preemption,"Deadlock requires NO preemption; preemption prevents it.",,,
GW-CN-0100,computer-networks,ip-addressing,NAT,1,easy,draft,"Usable hosts in a /28 subnet?",,,,,,14,14,editor_original,,,,Editorial team,,unverified,14,"2^(32-28) - 2 = 14",,,`;

export default function ImportPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState<string>();
  const [result, setResult] = useState<{ imported: number; errors: { row: number; error: string }[] } | null>(null);
  const [pending, start] = useTransition();

  const onFile = (f?: File) => {
    setParseError(undefined); setResult(null); setRows([]);
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { setParseError('File must be under 5 MB'); return; }
    setFileName(f.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result);
      try {
        if (f.name.endsWith('.json')) {
          const data = JSON.parse(text);
          if (!Array.isArray(data)) throw new Error('JSON must be an array of question objects');
          setRows(data);
        } else {
          const p = Papa.parse(text, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
          if (p.errors.length) throw new Error(`CSV row ${p.errors[0].row}: ${p.errors[0].message}`);
          setRows(p.data as any[]);
        }
      } catch (e) { setParseError(e instanceof Error ? e.message : 'Could not parse file'); }
    };
    reader.readAsText(f);
  };

  return (
    <div className="space-y-4">
      <div><h1 className="page-title">Bulk import</h1><p className="page-sub">CSV or JSON, up to 500 questions per file. Every row is validated; invalid rows are reported and skipped.</p></div>
      <Card><CardHeader><CardTitle>Format</CardTitle><CardDescription>Subjects and topics are referenced by slug. Official PYQs must include <code>source_kind=official_pyq</code>, <code>exam_year</code> and <code>paper</code>; only mark them <code>verified</code> after checking the official paper.</CardDescription></CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-md border bg-muted/50 p-3 text-xs">{CSV_TEMPLATE}</pre>
          <p className="mt-2 text-xs text-muted-foreground">JSON: an array of objects with the same keys; <code>options</code> may be an array of strings and <code>correct</code> an array of labels. Multiple correct MSQ labels in CSV: <code>A;C</code>.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => { const b = new Blob([CSV_TEMPLATE], { type: 'text/csv' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'question-import-template.csv'; a.click(); }}>Download template</Button>
        </CardContent></Card>
      <Card><CardContent className="space-y-4 p-5">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-8 text-sm hover:border-primary">
          <FileUp className="h-8 w-8 text-primary" />{fileName || 'Choose a .csv or .json file'}
          <input type="file" accept=".csv,.json,text/csv,application/json" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <FormAlert error={parseError} />
        {rows.length > 0 && (<>
          <p className="text-sm">{rows.length} row(s) parsed. Preview:</p>
          <div className="max-h-64 overflow-auto rounded-md border text-xs"><table className="w-full"><thead><tr className="bg-muted/60 text-left">{['#', 'code', 'subject', 'topic', 'qtype', 'source_kind', 'exam_year', 'statement'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
            <tbody>{rows.slice(0, 50).map((r, i) => <tr key={i} className="border-t"><td className="p-2">{i + 1}</td><td className="p-2 font-mono">{r.code}</td><td className="p-2">{r.subject}</td><td className="p-2">{r.topic}</td><td className="p-2">{r.qtype ?? r.type}</td><td className="p-2">{r.source_kind}</td><td className="p-2">{r.exam_year}</td><td className="max-w-xs truncate p-2">{r.statement ?? r.statement_md}</td></tr>)}</tbody></table></div>
          <Button disabled={pending || rows.length > 500} onClick={() => start(async () => { const r = await importQuestions(rows); if (r.ok) setResult(r.data!); else setParseError(r.error); })}>{pending ? <Loader2 className="animate-spin" /> : <Upload />} Import {rows.length} question(s)</Button>
        </>)}
        {result && (
          <div className="space-y-2 rounded-md border p-3 text-sm" role="status">
            <p className="font-semibold text-success">Imported {result.imported} question(s).</p>
            {result.errors.length > 0 && <><p className="font-semibold text-danger">{result.errors.length} row(s) skipped:</p><ul className="max-h-48 list-disc overflow-y-auto pl-5 text-xs">{result.errors.map((e) => <li key={e.row}>Row {e.row}: {e.error}</li>)}</ul></>}
          </div>
        )}
      </CardContent></Card>
    </div>
  );
}
