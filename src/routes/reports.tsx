
import { createFileRoute, Link } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Info,
  Sparkles,
  Trash2,
  FileText,
  RefreshCw,
  X,
  Calendar,
  Database,
  Download,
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
import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';
import { PageHeading, PageMeta } from '@/components/studio';
import { supabase } from '@/lib/supabase';

type ChartItem = {
  name: string;
  total: number;
};

type NumericColumn = {
  name: string;
  total: number;
  average: number;
  min: number;
  max: number;
};

type ReportData = {
  file_name?: string;
  ai_report?: string;
  generated_at?: string;
  analytics?: {
    totalRows?: number;
    totalColumns?: number;
    missingValues?: number;
    duplicateRows?: number;
    numericColumns?: NumericColumn[];
    productSales?: ChartItem[];
    categorySales?: ChartItem[];
    salesTrend?: ChartItem[];
  };
};

type ReportRow = {
  id: string;
  user_id: string;
  workflow_run_id: string | null;
  report_name: string;
  report_data: ReportData;
  created_at: string;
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

export const Route = createFileRoute('/reports')({
  validateSearch: (
    s: Record<string, unknown>
  ): { type?: string } =>
    typeof s['type'] === 'string'
      ? { type: s['type'] }
      : {},
  head: () =>
    PageMeta(
      'Generated Reports',
      'Your analytics reports and production packages in one workspace.'
    ),
  component: Reports,
});

function Reports() {
  const { type } = Route.useSearch();

  const [reports, setReports] = useState<ReportRow[]>([]);
  const [selectedReport, setSelectedReport] =
    useState<ReportRow | null>(null);

  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [deleteMessage, setDeleteMessage] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);

  const reportContentRef = useRef<HTMLDivElement>(null);

  const filter =
    type === 'analytics' || type === 'production'
      ? type
      : '';

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const {
        data: userData,
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw new Error(userError.message);
      }

      if (!userData.user) {
        setReports([]);
        setError('Please log in to view your saved reports.');
        return;
      }

      const { data, error: fetchError } = await supabase
        .from('analytics_reports')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('created_at', { ascending: false });

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      setReports((data ?? []) as ReportRow[]);
    } catch (err) {
      console.error('Reports fetch error:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load reports.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  async function deleteReport(report: ReportRow) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${report.report_name}"?`
    );

    if (!confirmed) return;

    setDeletingId(report.id);
    setError('');
    setDeleteMessage('');

    try {
      const {
        data: userData,
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !userData.user) {
        throw new Error('Please log in to delete this report.');
      }

      const { error: deleteError } = await supabase
        .from('analytics_reports')
        .delete()
        .eq('id', report.id)
        .eq('user_id', userData.user.id);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      setReports((previous) =>
        previous.filter((item) => item.id !== report.id)
      );

      if (selectedReport?.id === report.id) {
        setSelectedReport(null);
      }

      setDeleteMessage('Report deleted successfully.');
    } catch (err) {
      console.error('Report deletion error:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete the report.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function downloadReportPDF() {
    const element = reportContentRef.current;

    if (!element || !selectedReport) {
      return;
    }

    try {
      setExportingPdf(true);

      // Wait briefly so charts finish rendering.
      await new Promise((resolve) => setTimeout(resolve, 500));

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: element.scrollWidth,
        height: element.scrollHeight,
        windowHeight: element.scrollHeight,
      });

      const pdf = new jsPDF('p', 'mm', 'a4');

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const pageCanvasHeight = Math.floor(
        (canvas.width * pageHeight) / pageWidth
      );

      let offsetY = 0;
      let pageNumber = 0;

      while (offsetY < canvas.height) {
        const sliceHeight = Math.min(
          pageCanvasHeight,
          canvas.height - offsetY
        );

        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceHeight;

        const context = pageCanvas.getContext('2d');

        if (!context) {
          throw new Error('Unable to prepare the PDF page.');
        }

        context.fillStyle = '#ffffff';
        context.fillRect(
          0,
          0,
          pageCanvas.width,
          pageCanvas.height
        );

        context.drawImage(
          canvas,
          0,
          offsetY,
          canvas.width,
          sliceHeight,
          0,
          0,
          canvas.width,
          sliceHeight
        );

        if (pageNumber > 0) {
          pdf.addPage();
        }

        const pageImage = pageCanvas.toDataURL('image/jpeg', 0.95);

        const imageHeight =
          (sliceHeight * pageWidth) / canvas.width;

        pdf.addImage(
          pageImage,
          'JPEG',
          0,
          0,
          pageWidth,
          imageHeight
        );

        offsetY += sliceHeight;
        pageNumber++;
      }

      const safeName = selectedReport.report_name
        .replace(/[^a-z0-9-_]/gi, '_')
        .slice(0, 60);

      pdf.save(`${safeName || 'analytics-report'}.pdf`);
    } catch (err) {
      console.error('PDF export error:', err);

      window.alert(
        'Unable to download the PDF. Please try again.'
      );
    } finally {
      setExportingPdf(false);
    }
  }

  const analyticsReports = reports.filter(
    (report) => report.report_data?.ai_report
  );

  const filteredReports =
    filter === 'analytics'
      ? analyticsReports
      : filter === 'production'
        ? []
        : reports;

  function formatDate(date: string) {
    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return 'Date unavailable';
    }

    return parsed.toLocaleString();
  }

  const selectedAnalytics = selectedReport?.report_data?.analytics;

  return (
    <div className="page">
      <PageHeading
        eyebrow="THE OUTPUT OF YOUR IDEAS"
        title="Generated Reports"
        description="Clear insights and creative plans. Always within reach."
      />

      <div className="notice">
        <Info size={16} />
        Your saved analytics reports are retrieved from your Supabase
        database.
      </div>

      <div className="toolbar">
        <div className="filter-links">
          <Link
            to="/reports"
            search={{}}
            className={!filter ? 'selected' : ''}
          >
            All reports
          </Link>

          <Link
            to="/reports"
            search={{ type: 'analytics' }}
            className={filter === 'analytics' ? 'selected' : ''}
          >
            Analytics reports
          </Link>

          <Link
            to="/reports"
            search={{ type: 'production' }}
            className={filter === 'production' ? 'selected' : ''}
          >
            Production packages
          </Link>
        </div>

        <button
          className="button-secondary"
          onClick={() => void fetchReports()}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {loading && (
        <div className="panel form-panel mt-5">
          <p>Loading your saved reports...</p>
        </div>
      )}

      {error && (
        <div className="panel form-panel mt-5">
          <p className="error-text" role="alert">
            {error}
          </p>

          <button
            className="button-secondary mt-3"
            onClick={() => void fetchReports()}
          >
            Try again
          </button>
        </div>
      )}

      {deleteMessage && (
        <div className="validation mt-4">
          <Info size={16} />
          {deleteMessage}
        </div>
      )}

      {!loading && !error && filteredReports.length === 0 && (
        <div className="panel form-panel mt-5 text-center">
          <div className="report-placeholder">
            {filter === 'production' ? (
              <Sparkles size={38} />
            ) : (
              <FileText size={38} />
            )}

            <h3>
              {filter === 'production'
                ? 'No production packages yet'
                : 'No saved reports yet'}
            </h3>

            <p>
              {filter === 'production'
                ? 'Your production packages will appear here when they are generated.'
                : 'Generate an AI report from the Analytics Agent. Your saved reports will appear here automatically.'}
            </p>

            {filter !== 'production' && (
              <Link
                to="/analytics"
                className="button-primary inline-flex items-center gap-2 mt-4"
              >
                <BarChart3 size={16} />
                Go to Analytics Agent
              </Link>
            )}
          </div>
        </div>
      )}

      {!loading && !error && filteredReports.length > 0 && (
        <div className="reports-grid">
          {filteredReports.map((report) => {
            const reportData = report.report_data ?? {};

            return (
              <article
                className="panel report-card"
                key={report.id}
              >
                <BarChart3 size={26} />

                <h3>{report.report_name}</h3>

                <p>
                  Analytics report
                  <br />
                  {reportData.file_name || 'Uploaded dataset'}
                </p>

                <div className="flex items-center gap-2 mt-3 text-sm">
                  <Calendar size={14} />
                  <span>{formatDate(report.created_at)}</span>
                </div>

                {reportData.analytics && (
                  <div className="mt-3 text-sm">
                    <p>
                      Rows: {reportData.analytics.totalRows ?? '—'}
                    </p>
                    <p>
                      Columns: {reportData.analytics.totalColumns ?? '—'}
                    </p>
                  </div>
                )}

                <div className="report-card-bottom">
                  <button
                    className="button-secondary"
                    onClick={() => setSelectedReport(report)}
                  >
                    View report
                    <ArrowUpRight size={16} />
                  </button>

                  <button
                    className="icon-button"
                    aria-label={`Delete ${report.report_name}`}
                    title="Delete report"
                    disabled={deletingId === report.id}
                    onClick={() => void deleteReport(report)}
                  >
                    {deletingId === report.id ? (
                      <RefreshCw size={17} />
                    ) : (
                      <Trash2 size={17} />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full report details */}
      {selectedReport && (
        <div
          className="panel form-panel mt-5"
          ref={reportContentRef}
          style={{
            backgroundColor: '#ffffff',
            color: '#111827',
          }}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2>{selectedReport.report_name}</h2>

            <div className="flex items-center gap-2">
              <button
                className="button-primary"
                onClick={() => void downloadReportPDF()}
                disabled={exportingPdf}
              >
                {exportingPdf ? (
                  <RefreshCw size={16} />
                ) : (
                  <Download size={16} />
                )}
                {exportingPdf
                  ? 'Generating PDF...'
                  : 'Download PDF'}
              </button>

              <button
                className="icon-button"
                aria-label="Close report details"
                onClick={() => setSelectedReport(null)}
              >
                <X size={19} />
              </button>
            </div>
          </div>

          <div className="validation mt-3">
            <Database size={17} />
            Saved in Supabase
          </div>

          <p className="mt-3">
            <strong>File:</strong>{' '}
            {selectedReport.report_data?.file_name || 'Not available'}
          </p>

          <p>
            <strong>Created:</strong>{' '}
            {formatDate(selectedReport.created_at)}
          </p>

          {selectedAnalytics && (
            <>
              <div className="output-section">
                <h3>
                  <BarChart3 size={17} /> Analytics Summary
                </h3>

                <p>
                  Total rows: {selectedAnalytics.totalRows ?? '—'}
                </p>

                <p>
                  Total columns: {selectedAnalytics.totalColumns ?? '—'}
                </p>

                <p>
                  Missing values: {selectedAnalytics.missingValues ?? '—'}
                </p>

                <p>
                  Duplicate rows: {selectedAnalytics.duplicateRows ?? '—'}
                </p>
              </div>

              {/* Saved charts */}
              <div className="output-section">
                <h3>
                  <BarChart3 size={18} /> Visual Analytics
                </h3>

                {selectedAnalytics.productSales &&
                  selectedAnalytics.productSales.length > 0 && (
                    <div className="panel mt-4">
                      <h3>Product-wise Sales</h3>

                      <div className="w-full h-64 mt-3">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={selectedAnalytics.productSales}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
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

                {selectedAnalytics.categorySales &&
                  selectedAnalytics.categorySales.length > 0 && (
                    <div className="panel mt-4">
                      <h3>Category-wise Sales</h3>

                      <div className="w-full h-64 mt-3">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={selectedAnalytics.categorySales}
                              dataKey="total"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              outerRadius={85}
                              label
                            >
                              {selectedAnalytics.categorySales.map(
                                (item, index) => (
                                  <Cell
                                    key={item.name}
                                    fill={
                                      PIE_COLORS[
                                        index % PIE_COLORS.length
                                      ]
                                    }
                                  />
                                )
                              )}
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

                {selectedAnalytics.numericColumns &&
                  selectedAnalytics.numericColumns.length > 0 && (
                    <div className="panel mt-4">
                      <h3>Numeric Column Comparison</h3>

                      <div className="w-full h-64 mt-3">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={selectedAnalytics.numericColumns}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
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

                {selectedAnalytics.salesTrend &&
                  selectedAnalytics.salesTrend.length > 0 && (
                    <div className="panel mt-4">
                      <h3>Sales Trend Over Time</h3>

                      <div className="w-full h-64 mt-3">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={selectedAnalytics.salesTrend}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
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
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                {!selectedAnalytics.productSales?.length &&
                  !selectedAnalytics.categorySales?.length &&
                  !selectedAnalytics.numericColumns?.length &&
                  !selectedAnalytics.salesTrend?.length && (
                    <p>No saved chart data is available for this report.</p>
                  )}
              </div>
            </>
          )}

          <div className="output-section">
            <h3>
              <Sparkles size={17} /> Gemini AI Business Report
            </h3>

            <div className="whitespace-pre-wrap break-words">
              {selectedReport.report_data?.ai_report ||
                'No AI report content was saved for this entry.'}
            </div>
          </div>

          <button
            className="button-secondary mt-4"
            onClick={() => setSelectedReport(null)}
          >
            Close report
          </button>
        </div>
      )}
    </div>
  );
}
