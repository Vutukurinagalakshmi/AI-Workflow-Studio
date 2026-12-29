
import { createFileRoute } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import Papa from 'papaparse';
import {
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  ShieldCheck,
  Upload,
  X,
  AlertTriangle,
  TrendingUp,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { PageHeading, PageMeta } from '@/components/studio';
import { supabase } from '@/lib/supabase';

type ChartItem = {
  name: string;
  total: number;
};

type AnalysisResult = {
  totalRows: number;
  totalColumns: number;
  missingValues: number;
  duplicateRows: number;
  numericColumns: {
    name: string;
    total: number;
    average: number;
    min: number;
    max: number;
  }[];
  productSales: ChartItem[];
  categorySales: ChartItem[];
  salesTrend: ChartItem[];
};

const PIE_COLORS = [
  '#6366f1',
  '#06b6d4',
  '#f59e0b',
  '#10b981',
  '#ec4899',
  '#8b5cf6',
  '#f97316',
];

export const Route = createFileRoute('/analytics')({
  head: () =>
    PageMeta(
      'AI Analytics Agent',
      'Analyze spreadsheets and generate insights.'
    ),
  component: Analytics,
});

function Analytics() {
  const input = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<string[][]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [cleanRows, setCleanRows] = useState<string[][] | null>(null);

  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [removeMissing, setRemoveMissing] = useState(false);
  const [fillMissing, setFillMissing] = useState(false);
  const [cleanConfirmed, setCleanConfirmed] = useState(false);

  const [aiReport, setAiReport] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const [savingReport, setSavingReport] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  // Upload CSV or Excel file
  async function upload(next: File | undefined) {
    if (!next) return;

    setError('');
    setResult(null);
    setCleanRows(null);
    setCleanConfirmed(false);
    setAiReport('');
    setAiError('');
    setSaveMessage('');
    setRows([]);
    setFile(null);

    if (!/\.(csv|xlsx)$/i.test(next.name)) {
      setError('Please choose a CSV or Excel (.xlsx) file.');
      return;
    }

    if (next.size > 10 * 1024 * 1024) {
      setError('Please choose a file smaller than 10 MB.');
      return;
    }

    setBusy(true);

    try {
      let parsed: string[][] = [];

      if (/\.csv$/i.test(next.name)) {
        const response = Papa.parse<string[][]>(
          await next.text(),
          { skipEmptyLines: 'greedy' }
        );

        if (response.errors.length) {
          throw new Error('Unable to read CSV. Check its format.');
        }

        parsed = response.data;
      } else {
        const { readSheet } = await import('read-excel-file/browser');
        const data = await readSheet(next);

        parsed = data.map((row) =>
          row.map((cell) =>
            cell === null ? '' : String(cell)
          )
        );
      }

      if (parsed.length < 2) {
        throw new Error(
          'File must contain a header and at least one data row.'
        );
      }

      setRows(parsed);
      setFile(next);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Unable to read this file.'
      );
    } finally {
      setBusy(false);

      if (input.current) {
        input.current.value = '';
      }
    }
  }

  // Calculate analytics and dynamic chart data
  function analyseData(dataRows: string[][]) {
    if (!dataRows.length) return;

    const headers = dataRows[0].map(
      (h, i) => h.trim() || `Column ${i + 1}`
    );

    const data = dataRows.slice(1);

    const missingValues = data.reduce(
      (count, row) =>
        count +
        headers.filter(
          (_, i) => !String(row[i] ?? '').trim()
        ).length,
      0
    );

    const seen = new Set<string>();
    let duplicateRows = 0;

    data.forEach((row) => {
      const key = JSON.stringify(
        headers.map((_, i) => String(row[i] ?? '').trim())
      );

      if (seen.has(key)) {
        duplicateRows++;
      } else {
        seen.add(key);
      }
    });

    const numericColumns = headers
      .map((name, index) => {
        const values = data
          .map((row) =>
            Number(
              String(row[index] ?? '').replace(/,/g, '').trim()
            )
          )
          .filter(
            (value, i) =>
              String(data[i]?.[index] ?? '').trim() !== '' &&
              Number.isFinite(value)
          );

        if (!values.length) return null;

        const total = values.reduce((a, b) => a + b, 0);

        return {
          name,
          total,
          average: total / values.length,
          min: Math.min(...values),
          max: Math.max(...values),
        };
      })
      .filter(
        (item): item is NonNullable<typeof item> =>
          item !== null
      );

    const salesIndex = headers.findIndex((h) =>
      /sales|revenue|amount/i.test(h)
    );

    const productIndex = headers.findIndex((h) =>
      /product|item|name/i.test(h)
    );

    const categoryIndex = headers.findIndex((h) =>
      /category|type/i.test(h)
    );

    const dateIndex = headers.findIndex((h) =>
      /date|day|time/i.test(h)
    );

    function getNumber(value: string | undefined) {
      if (!String(value ?? '').trim()) return null;

      const number = Number(
        String(value).replace(/,/g, '').trim()
      );

      return Number.isFinite(number) ? number : null;
    }

    function groupSales(index: number): ChartItem[] {
      if (index < 0 || salesIndex < 0) return [];

      const groups = new Map<string, number>();

      data.forEach((row) => {
        const name = String(row[index] ?? '').trim() || 'Unknown';
        const sales = getNumber(row[salesIndex]);

        if (sales !== null) {
          groups.set(name, (groups.get(name) ?? 0) + sales);
        }
      });

      return Array.from(groups, ([name, total]) => ({
        name,
        total,
      })).sort((a, b) => b.total - a.total);
    }

    // Group sales by date when a date column is available.
    const dateGroups = new Map<string, number>();

    if (dateIndex >= 0 && salesIndex >= 0) {
      data.forEach((row) => {
        const rawDate = String(row[dateIndex] ?? '').trim();
        const sales = getNumber(row[salesIndex]);

        if (!rawDate || sales === null) return;

        const parsedDate = new Date(rawDate);

        if (Number.isNaN(parsedDate.getTime())) return;

        const dateLabel = parsedDate.toLocaleDateString(
          undefined,
          {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }
        );

        dateGroups.set(
          dateLabel,
          (dateGroups.get(dateLabel) ?? 0) + sales
        );
      });
    }

    const salesTrend = Array.from(
      dateGroups,
      ([name, total]) => ({ name, total })
    ).sort(
      (a, b) =>
        new Date(a.name).getTime() -
        new Date(b.name).getTime()
    );

    const nextResult: AnalysisResult = {
      totalRows: data.length,
      totalColumns: headers.length,
      missingValues,
      duplicateRows,
      numericColumns,
      productSales: groupSales(productIndex),
      categorySales: groupSales(categoryIndex),
      salesTrend,
    };

    setResult(nextResult);

    setAiReport('');
    setAiError('');
    setSaveMessage('');
  }

  // Identify duplicate row numbers
  function findDuplicates(dataRows: string[][]) {
    const seen = new Set<string>();
    const duplicateNumbers: number[] = [];

    dataRows.slice(1).forEach((row, index) => {
      const key = JSON.stringify(
        dataRows[0].map((_, i) => String(row[i] ?? '').trim())
      );

      if (seen.has(key)) {
        duplicateNumbers.push(index + 2);
      } else {
        seen.add(key);
      }
    });

    return duplicateNumbers;
  }

  // Prepare cleaned data
  function applyCleaning() {
    if (!rows.length) return;

    if (removeMissing && fillMissing) {
      setError(
        'Choose either remove missing rows or fill missing values, not both.'
      );
      return;
    }

    setError('');

    const headers = rows[0];
    const data = rows.slice(1);

    const seen = new Set<string>();
    const cleaned: string[][] = [headers];

    const numericAverages = headers.map((_, col) => {
      const values = data
        .map((row) =>
          Number(
            String(row[col] ?? '').replace(/,/g, '').trim()
          )
        )
        .filter(
          (value, i) =>
            String(data[i]?.[col] ?? '').trim() !== '' &&
            Number.isFinite(value)
        );

      return values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : null;
    });

    data.forEach((row) => {
      const duplicateKey = JSON.stringify(
        headers.map((_, i) => String(row[i] ?? '').trim())
      );

      if (removeDuplicates && seen.has(duplicateKey)) {
        return;
      }

      seen.add(duplicateKey);

      if (
        removeMissing &&
        headers.some((_, i) => !String(row[i] ?? '').trim())
      ) {
        return;
      }

      const updated = headers.map((_, col) => {
        const value = String(row[col] ?? '').trim();

        if (value) return value;

        if (fillMissing) {
          return numericAverages[col] !== null
            ? String(Number(numericAverages[col]!.toFixed(2)))
            : 'Unknown';
        }

        return '';
      });

      cleaned.push(updated);
    });

    setCleanRows(cleaned);
    setCleanConfirmed(false);
  }

  // Confirm and apply cleaning
  function confirmCleaning() {
    if (!cleanRows) return;

    setRows(cleanRows);
    setCleanConfirmed(true);
    analyseData(cleanRows);
  }

  // Generate Gemini report and save it to Supabase
  async function generateAIReport() {
    if (!result || !file) return;

    setAiLoading(true);
    setAiError('');
    setAiReport('');
    setSaveMessage('');

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke(
          'generate-analytics-report',
          {
            body: {
              analytics: result,
            },
          }
        );

      if (functionError) {
        throw new Error(
          functionError.message || 'Failed to generate AI report.'
        );
      }

      if (!data?.success || !data?.report) {
        throw new Error(
          data?.error || 'No report received from Gemini.'
        );
      }

      setAiReport(data.report);

      const {
        data: userData,
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw new Error(userError.message);
      }

      if (!userData.user) {
        setSaveMessage(
          'Report generated, but it was not saved because you are not logged in.'
        );
        return;
      }

      setSavingReport(true);

      const { error: saveError } = await supabase
        .from('analytics_reports')
        .insert({
          user_id: userData.user.id,
          workflow_run_id: null,
          report_name: `${file.name} - Analytics Report`,
          report_data: {
            file_name: file.name,
            analytics: result,
            ai_report: data.report,
            generated_at: new Date().toISOString(),
          },
        });

      if (saveError) {
        console.error('Supabase report save error:', saveError);

        setSaveMessage(
          `Report generated, but saving failed: ${saveError.message}`
        );
        return;
      }

      setSaveMessage(
        'AI report generated and saved successfully!'
      );
    } catch (err) {
      console.error('AI report error:', err);

      setAiError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while generating the report.'
      );
    } finally {
      setAiLoading(false);
      setSavingReport(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        eyebrow="ANALYZE & UNDERSTAND"
        title="AI Analytics Agent"
        description="Every spreadsheet has a story. Find yours."
      />

      <div className="notice">
        <Info size={16} />
        Your original file is processed in your browser. When you generate
        an AI report, calculated analytics are sent securely to Gemini
        through Supabase.
      </div>

      <div className="two-column">
        <div>
          {/* Upload section */}
          <section className="panel form-panel">
            <h2>Start with your data</h2>
            <p className="form-description">
              Upload one spreadsheet to analyze its contents.
            </p>

            <input
              ref={input}
              type="file"
              accept=".csv,.xlsx"
              className="sr-only"
              aria-label="Upload spreadsheet"
              onChange={(e) => void upload(e.target.files?.[0])}
            />

            <div
              className={`upload-zone ${drag ? 'dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);

                if (e.dataTransfer.files.length > 1) {
                  setError('Please upload one file at a time.');
                  return;
                }

                void upload(e.dataTransfer.files[0]);
              }}
            >
              <span className="upload-icon">
                <Upload size={23} />
              </span>

              <h3>
                {busy
                  ? 'Reading spreadsheet...'
                  : 'Drag & drop your spreadsheet here'}
              </h3>

              <p>or choose a file from your computer</p>

              <button
                disabled={busy}
                className="button-secondary"
                onClick={() => input.current?.click()}
              >
                Browse files
              </button>

              <small>CSV or Excel (.xlsx) · Up to 10 MB</small>
            </div>

            {file && (
              <div className="file-detail">
                <FileSpreadsheet size={18} />
                <span>{file.name}</span>
                <small>{(file.size / 1024).toFixed(1)} KB</small>

                <button
                  className="icon-button"
                  aria-label="Remove uploaded file"
                  onClick={() => {
                    setFile(null);
                    setRows([]);
                    setResult(null);
                    setCleanRows(null);
                    setCleanConfirmed(false);
                    setAiReport('');
                    setAiError('');
                    setSaveMessage('');
                  }}
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}

            {file && (
              <div className="validation">
                <CheckCircle2 size={18} />
                <span>
                  <strong>File ready</strong>
                  <br />
                  {rows.length - 1} rows · {rows[0]?.length ?? 0} columns
                </span>
              </div>
            )}

            <button
              className="button-primary"
              disabled={!file || busy}
              onClick={() => analyseData(rows)}
            >
              <BarChart3 size={16} />
              Analyse Data
            </button>

            <div className="validation">
              <ShieldCheck size={16} />
              <span>
                Calculations run locally using your uploaded data.
              </span>
            </div>
          </section>

          {/* Data preview */}
          {file && (
            <section className="panel form-panel mt-5">
              <h2>Data preview</h2>
              <p className="form-description">
                First five data rows.
              </p>

              <div className="table-scroll">
                <table className="preview-table">
                  <thead>
                    <tr>
                      {rows[0]?.map((cell, i) => (
                        <th key={i}>
                          {cell || `Column ${i + 1}`}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {rows.slice(1, 6).map((row, i) => (
                      <tr key={i}>
                        {rows[0].map((_, j) => (
                          <td key={j}>{row[j] || '—'}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Data cleaning */}
          {result && (
            <section className="panel form-panel mt-5">
              <h2>Data Cleaning</h2>
              <p className="form-description">
                Review data quality and choose cleaning actions.
              </p>

              <div className="validation">
                <AlertTriangle size={18} />
                <span>
                  {result.missingValues} missing cells ·{' '}
                  {result.duplicateRows} duplicate rows
                </span>
              </div>

              {findDuplicates(rows).length > 0 && (
                <p className="mt-3">
                  Duplicate rows: {findDuplicates(rows).join(', ')}
                </p>
              )}

              <label className="block mt-3">
                <input
                  type="checkbox"
                  checked={removeDuplicates}
                  onChange={(e) =>
                    setRemoveDuplicates(e.target.checked)
                  }
                />{' '}
                Remove duplicate rows
              </label>

              <label className="block mt-3">
                <input
                  type="checkbox"
                  checked={removeMissing}
                  onChange={(e) =>
                    setRemoveMissing(e.target.checked)
                  }
                />{' '}
                Remove rows containing missing values
              </label>

              <label className="block mt-3">
                <input
                  type="checkbox"
                  checked={fillMissing}
                  onChange={(e) =>
                    setFillMissing(e.target.checked)
                  }
                />{' '}
                Fill missing values (numeric average / Unknown for text)
              </label>

              <button
                className="button-secondary mt-4"
                onClick={applyCleaning}
              >
                Preview cleaning
              </button>

              {cleanRows && (
                <>
                  <h3 className="mt-4">Before and after</h3>

                  <p>
                    Original rows: {rows.length - 1} · Cleaned rows:{' '}
                    {cleanRows.length - 1}
                  </p>

                  <div className="table-scroll">
                    <table className="preview-table">
                      <thead>
                        <tr>
                          {cleanRows[0].map((cell, i) => (
                            <th key={i}>{cell}</th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {cleanRows.slice(1, 6).map((row, i) => (
                          <tr key={i}>
                            {cleanRows[0].map((_, j) => (
                              <td key={j}>{row[j] || '—'}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    className="button-primary mt-4"
                    onClick={confirmCleaning}
                    disabled={cleanConfirmed}
                  >
                    {cleanConfirmed
                      ? 'Cleaning applied'
                      : 'Confirm and apply cleaning'}
                  </button>
                </>
              )}

              {cleanConfirmed && (
                <p className="validation">
                  <CheckCircle2 size={18} />
                  Cleaned dataset applied and analytics recalculated.
                </p>
              )}
            </section>
          )}
        </div>

        {/* Analytics report */}
        <section className="panel form-panel">
          <h2>Your analytics report</h2>

          <p className="form-description">
            A clear view of what matters, not just more numbers.
          </p>

          {!result ? (
            <div className="report-placeholder">
              <BarChart3 size={38} />
              <h3>Insights start here</h3>
              <p>
                Upload a spreadsheet and click Analyse Data.
              </p>
            </div>
          ) : (
            <>
              <div className="validation">
                <CheckCircle2 size={18} />
                <strong>Analysis completed successfully</strong>
              </div>

              {/* Summary cards */}
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="panel">
                  <small>Total rows</small>
                  <h2>{result.totalRows}</h2>
                </div>

                <div className="panel">
                  <small>Total columns</small>
                  <h2>{result.totalColumns}</h2>
                </div>

                <div className="panel">
                  <small>Missing values</small>
                  <h2>{result.missingValues}</h2>
                </div>

                <div className="panel">
                  <small>Duplicate rows</small>
                  <h2>{result.duplicateRows}</h2>
                </div>
              </div>

              {/* Data quality */}
              <div className="output-section">
                <h3>
                  <AlertTriangle size={16} /> Data quality
                </h3>

                <p>
                  {result.missingValues === 0
                    ? 'No missing values detected.'
                    : `${result.missingValues} missing cells detected.`}
                </p>

                <p>
                  {result.duplicateRows === 0
                    ? 'No duplicate rows detected.'
                    : `${result.duplicateRows} duplicate rows detected.`}
                </p>
              </div>

              {/* Numeric statistics */}
              <div className="output-section">
                <h3>
                  <TrendingUp size={16} /> Numeric statistics
                </h3>

                {result.numericColumns.map((item) => (
                  <div key={item.name}>
                    <strong>{item.name}</strong>
                    <p>Total: {item.total.toLocaleString()}</p>
                    <p>
                      Average:{' '}
                      {item.average.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                    </p>
                    <p>Minimum: {item.min.toLocaleString()}</p>
                    <p>Maximum: {item.max.toLocaleString()}</p>
                  </div>
                ))}
              </div>

              {/* Interactive charts */}
              <div className="output-section">
                <h3>
                  <BarChart3 size={18} /> Visual Analytics Dashboard
                </h3>

                {/* Product sales bar chart */}
                {result.productSales.length > 0 && (
                  <div className="panel mt-4">
                    <h3>Product-wise Sales</h3>
                    <p className="form-description">
                      Sales comparison across products.
                    </p>

                    <div className="w-full h-64 mt-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={result.productSales}
                          margin={{
                            top: 10,
                            right: 10,
                            left: 5,
                            bottom: 25,
                          }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="name"
                            angle={-15}
                            textAnchor="end"
                            interval={0}
                            height={55}
                          />
                          <YAxis />
                          <Tooltip
                            formatter={(value) =>
                              Number(value).toLocaleString()
                            }
                          />
                          <Legend />
                          <Bar
                            dataKey="total"
                            name="Sales"
                            fill="#6366f1"
                            radius={[5, 5, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Category sales pie chart */}
                {result.categorySales.length > 0 && (
                  <div className="panel mt-4">
                    <h3>Category-wise Sales</h3>
                    <p className="form-description">
                      Sales contribution by category.
                    </p>

                    <div className="w-full h-64 mt-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={result.categorySales}
                            dataKey="total"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={85}
                            label={({ name, percent }) =>
                              `${name} (${((percent ?? 0) * 100).toFixed(1)}%)`
                            }
                          >
                            {result.categorySales.map((item, index) => (
                              <Cell
                                key={item.name}
                                fill={PIE_COLORS[index % PIE_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value) =>
                              Number(value).toLocaleString()
                            }
                          />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Numeric column totals chart */}
                {result.numericColumns.length > 0 && (
                  <div className="panel mt-4">
                    <h3>Numeric Column Comparison</h3>
                    <p className="form-description">
                      Total values across numeric columns.
                    </p>

                    <div className="w-full h-64 mt-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={result.numericColumns}
                          margin={{
                            top: 10,
                            right: 10,
                            left: 5,
                            bottom: 25,
                          }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="name"
                            angle={-15}
                            textAnchor="end"
                            interval={0}
                            height={55}
                          />
                          <YAxis />
                          <Tooltip
                            formatter={(value) =>
                              Number(value).toLocaleString()
                            }
                          />
                          <Bar
                            dataKey="total"
                            name="Total"
                            fill="#06b6d4"
                            radius={[5, 5, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Date-wise sales trend */}
                {result.salesTrend.length > 0 && (
                  <div className="panel mt-4">
                    <h3>Sales Trend Over Time</h3>
                    <p className="form-description">
                      Sales grouped by date.
                    </p>

                    <div className="w-full h-64 mt-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={result.salesTrend}
                          margin={{
                            top: 10,
                            right: 15,
                            left: 5,
                            bottom: 25,
                          }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="name"
                            angle={-15}
                            textAnchor="end"
                            interval="preserveStartEnd"
                            height={55}
                          />
                          <YAxis />
                          <Tooltip
                            formatter={(value) =>
                              Number(value).toLocaleString()
                            }
                          />
                          <Line
                            type="monotone"
                            dataKey="total"
                            name="Sales"
                            stroke="#10b981"
                            strokeWidth={3}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {!result.productSales.length &&
                  !result.categorySales.length &&
                  !result.numericColumns.length && (
                    <p>No suitable numeric data was found for charts.</p>
                  )}

                {!result.salesTrend.length && (
                  <p className="mt-3">
                    A date-wise sales chart will appear when the
                    spreadsheet contains a recognizable date column
                    and a sales or revenue column.
                  </p>
                )}
              </div>

              {/* Product and category sales details */}
              {[
                {
                  title: 'Product-wise sales',
                  items: result.productSales,
                },
                {
                  title: 'Category-wise sales',
                  items: result.categorySales,
                },
              ].map((group) => (
                <div className="output-section" key={group.title}>
                  <h3>{group.title}</h3>

                  {group.items.length ? (
                    group.items.map((item) => (
                      <p key={item.name}>
                        <strong>{item.name}</strong>:{' '}
                        {item.total.toLocaleString()}
                      </p>
                    ))
                  ) : (
                    <p>No matching columns found.</p>
                  )}
                </div>
              ))}

              {/* Key insights */}
              <div className="output-section">
                <h3>
                  <Sparkles size={16} /> Key insights
                </h3>

                {result.productSales.length > 0 && (
                  <p>
                    Top product:{' '}
                    <strong>{result.productSales[0].name}</strong>{' '}
                    ({result.productSales[0].total.toLocaleString()}).
                  </p>
                )}

                {result.categorySales.length > 0 && (
                  <p>
                    Top category:{' '}
                    <strong>{result.categorySales[0].name}</strong>.
                  </p>
                )}

                <p>
                  Dataset contains {result.totalRows} records and{' '}
                  {result.totalColumns} columns.
                </p>
              </div>

              {/* Gemini AI report */}
              <div className="output-section">
                <h3>
                  <Sparkles size={16} /> Gemini AI Business Report
                </h3>

                <p>
                  Generate an AI-powered explanation of your analytics,
                  including findings and business recommendations.
                </p>

                <button
                  className="button-primary"
                  onClick={generateAIReport}
                  disabled={aiLoading}
                >
                  <Sparkles size={16} />
                  {aiLoading
                    ? 'Generating AI Report...'
                    : 'Generate AI Report'}
                </button>

                {aiLoading && (
                  <p className="mt-3">
                    Gemini is analyzing your calculated statistics.
                    Please wait...
                  </p>
                )}

                {aiError && (
                  <div className="error-text mt-3" role="alert">
                    {aiError}
                  </div>
                )}

                {savingReport && (
                  <p className="mt-3">
                    Saving report to Supabase...
                  </p>
                )}

                {saveMessage && (
                  <div className="validation mt-3">
                    <CheckCircle2 size={18} />
                    <strong>{saveMessage}</strong>
                  </div>
                )}

                {aiReport && (
                  <div className="mt-4">
                    <div className="validation">
                      <CheckCircle2 size={18} />
                      <strong>AI report generated successfully</strong>
                    </div>

                    <div className="mt-4 whitespace-pre-wrap break-words">
                      {aiReport}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
