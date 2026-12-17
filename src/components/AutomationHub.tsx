import React, { useState, useEffect } from 'react';
import {
  Bot,
  Zap,
  Terminal,
  Copy,
  Check,
  Play,
  RotateCw,
  Download,
  ExternalLink,
  Code2,
  Layers,
  BookOpen,
  DollarSign,
  ShieldCheck,
  Trash2,
  ArrowUpRight,
  Sparkles,
  Cpu,
  FileCode,
  Sliders,
} from 'lucide-react';
import { KDPBook } from '../types';

interface StagedBook {
  id: string;
  niche: string;
  title: string;
  subtitle: string;
  author: string;
  bookType: string;
  pageCount: number;
  trimSize: string;
  paperType: 'white' | 'cream' | 'color';
  spineWidthInches: number;
  totalCoverWidthInches: number;
  totalCoverHeightInches: number;
  priceUSD: number;
  royaltyUSD: number;
  categories: [string, string];
  keywords: string[];
  descriptionHtml: string;
  bsrForecast: number;
  readinessScore: number;
  validationIssues: string[];
  coverSummary: {
    titleText: string;
    primaryColor: string;
    accentColor: string;
    styleTheme: string;
  };
  stagedAt: string;
  status: 'staged' | 'ready_for_upload' | 'submitted';
}

interface AutomationLog {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warn' | 'error';
  source: 'antigravity_mcp' | 'batch_runner' | 'system';
  message: string;
  bookId?: string;
}

interface AutomationStatus {
  dailyTarget: number;
  stagedCount: number;
  remainingQuota: number;
  isBatchRunning: boolean;
  todayDate: string;
  books: StagedBook[];
  logs: AutomationLog[];
  mcpServerStatus: string;
}

interface AutomationHubProps {
  currentBook: KDPBook;
  onLoadBookIntoWorkspace: (book: StagedBook) => void;
  onStageCurrentBook: () => void;
}

export const AutomationHub: React.FC<AutomationHubProps> = ({
  currentBook,
  onLoadBookIntoWorkspace,
  onStageCurrentBook,
}) => {
  const [status, setStatus] = useState<AutomationStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [runningBatch, setRunningBatch] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [activeConfigTab, setActiveConfigTab] = useState<'antigravity' | 'claude' | 'agentPrompt' | 'playwright'>('antigravity');

  // MCP Playground state
  const [selectedTool, setSelectedTool] = useState<string>('kdp_research_niche');
  const [toolArgsText, setToolArgsText] = useState<string>('{\n  "genre": "productivity",\n  "count": 5\n}');
  const [playgroundResponse, setPlaygroundResponse] = useState<any>(null);
  const [playgroundLoading, setPlaygroundLoading] = useState(false);
  const [playgroundLatency, setPlaygroundLatency] = useState<number | null>(null);

  const mcpEndpointUrl = `${window.location.origin}/api/mcp`;
  const mcpApiKey = 'kdp-antigravity-live-token-2026';

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/automation/status');
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch (e) {
      console.error('Failed to fetch automation status:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 6000);
    return () => clearInterval(interval);
  }, []);

  const handleRunBatch = async (count: number = 10) => {
    try {
      setRunningBatch(true);
      const res = await fetch('/api/automation/run-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count }),
      });
      if (res.ok) {
        await fetchStatus();
      }
    } catch (e) {
      console.error('Failed to run automation batch:', e);
    } finally {
      setRunningBatch(false);
    }
  };

  const handleDeleteBook = async (id: string) => {
    try {
      await fetch(`/api/automation/books/${id}`, { method: 'DELETE' });
      fetchStatus();
    } catch (e) {
      console.error('Failed to delete book:', e);
    }
  };

  const handleClearQueue = async () => {
    if (!window.confirm('Clear all staged books from today\'s queue?')) return;
    try {
      await fetch('/api/automation/clear', { method: 'POST' });
      fetchStatus();
    } catch (e) {
      console.error('Failed to clear queue:', e);
    }
  };

  const copyToClipboard = (text: string, setter: (val: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  // Execute MCP tool via standard JSON-RPC 2.0 in the playground
  const handleExecutePlayground = async () => {
    try {
      setPlaygroundLoading(true);
      setPlaygroundResponse(null);
      let parsedArgs = {};
      try {
        parsedArgs = JSON.parse(toolArgsText);
      } catch (e) {
        alert('Invalid JSON in arguments field');
        setPlaygroundLoading(false);
        return;
      }

      const startTime = performance.now();
      const res = await fetch('/api/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${mcpApiKey}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: {
            name: selectedTool,
            arguments: parsedArgs,
          },
        }),
      });

      const latency = Math.round(performance.now() - startTime);
      setPlaygroundLatency(latency);

      const json = await res.json();
      setPlaygroundResponse(json);
      fetchStatus();
    } catch (e: any) {
      setPlaygroundResponse({ error: e.message });
    } finally {
      setPlaygroundLoading(false);
    }
  };

  // Set sample args when tool changes
  const handleToolChange = (toolName: string) => {
    setSelectedTool(toolName);
    switch (toolName) {
      case 'kdp_research_niche':
        setToolArgsText('{\n  "genre": "habits",\n  "count": 5\n}');
        break;
      case 'kdp_generate_book':
        setToolArgsText(
          '{\n  "niche": "Stoic Shadow Work",\n  "title": "The Stoic Mirror",\n  "subtitle": "A Guided Daily Reflection Journal",\n  "author": "Apex Publishing",\n  "pageCount": 120,\n  "trimSize": "6 x 9",\n  "paperType": "cream",\n  "priceUSD": 11.99\n}'
        );
        break;
      case 'kdp_render_deliverables':
        setToolArgsText(
          '{\n  "title": "The Stoic Mirror",\n  "pageCount": 120,\n  "trimSize": "6 x 9",\n  "paperType": "cream"\n}'
        );
        break;
      case 'kdp_stage_submission':
        setToolArgsText(
          '{\n  "niche": "Mindful Breathwork",\n  "title": "Vagus Nerve Daily Reset",\n  "pageCount": 110,\n  "trimSize": "6 x 9",\n  "priceUSD": 12.99,\n  "keywords": ["vagus nerve reset journal", "somatic breathing exercises tracker"]\n}'
        );
        break;
      case 'kdp_get_daily_quota':
        setToolArgsText('{}');
        break;
      case 'kdp_run_daily_automation':
        setToolArgsText('{\n  "count": 10\n}');
        break;
      default:
        setToolArgsText('{}');
    }
  };

  const antigravityConfigJson = JSON.stringify(
    {
      mcpServers: {
        amazon_kdp_generator: {
          url: mcpEndpointUrl,
          type: 'http',
          headers: {
            Authorization: `Bearer ${mcpApiKey}`,
          },
        },
      },
    },
    null,
    2
  );

  const claudeDesktopConfigJson = JSON.stringify(
    {
      mcpServers: {
        amazon_kdp_publisher: {
          command: 'npx',
          args: ['-y', 'mcp-remote', mcpEndpointUrl, '--header', `Authorization: Bearer ${mcpApiKey}`],
        },
      },
    },
    null,
    2
  );

  const agentInstructionsPrompt = `You are an autonomous Amazon KDP Publishing Agent.
Every day, your mission is to:
1. Connect to the KDP MCP server at ${mcpEndpointUrl}
2. Call 'kdp_research_niche' to identify 10 low-competition, high-yield KDP categories.
3. For each niche, call 'kdp_generate_book' with 100-140 pages, 300 DPI layout specifications, 7 high-intent backend keywords, and calculated spine dimensions.
4. Call 'kdp_render_deliverables' to calculate print-ready CMYK cover wrap and interior specifications.
5. Call 'kdp_stage_submission' to add all 10 books to today's publishing batch.
6. Check 'kdp_get_daily_quota' to confirm 10/10 books are verified and ready for upload.`;

  const playwrightAutomationScript = `// Autonomous Amazon KDP Upload Runner (Playwright/Node.js)
import { chromium } from 'playwright';

async function uploadDailyKdpBatch() {
  // 1. Fetch today's staged batch from the app
  const res = await fetch('${mcpEndpointUrl.replace('/api/mcp', '/api/automation/status')}');
  const { books } = await res.json();
  console.log(\`Staged books to upload: \${books.length}\`);

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ storageState: 'kdp-auth.json' });
  const page = await context.newPage();

  for (const book of books) {
    console.log(\`Publishing: \${book.title}...\`);
    await page.goto('https://kdp.amazon.com/title-setup/paperback/new/details');
    await page.fill('#data-print-book-title', book.title);
    await page.fill('#data-print-book-subtitle', book.subtitle);
    await page.fill('#data-print-book-primary-author-first-name', book.author.split(' ')[0]);
    await page.fill('#data-print-book-primary-author-last-name', book.author.split(' ').slice(1).join(' ') || 'Publishing');
    
    // Fill 7 backend keywords
    for (let i = 0; i < Math.min(7, book.keywords.length); i++) {
      await page.fill(\`#data-print-book-keywords-\${i}\`, book.keywords[i]);
    }

    console.log(\`✓ \${book.title} metadata filled successfully.\`);
  }
}

uploadDailyKdpBatch();`;

  const stagedCount = status?.stagedCount || 0;
  const dailyTarget = status?.dailyTarget || 10;
  const progressPercent = Math.min(100, Math.round((stagedCount / dailyTarget) * 100));

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-indigo-900/40 relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Antigravity Model Context Protocol (MCP) Live
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Autonomous KDP Publishing & MCP Server
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Connect <strong>Antigravity</strong>, scheduled workers, or AI agents to this server via standard JSON-RPC. Autonomously research niches, synthesize 300 DPI interiors & wrap covers, and stage <strong>10 KDP books every day</strong> with zero manual intervention.
            </p>
          </div>

          {/* Quick Action Trigger */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={() => handleRunBatch(10)}
              disabled={runningBatch}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {runningBatch ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" />
                  <span>Synthesizing 10 Books...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-slate-950" />
                  <span>Run 10-Book Automation Batch Now</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={fetchStatus}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-bold transition-all cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Status</span>
            </button>
          </div>
        </div>
      </div>

      {/* Daily 10-Book Quota Meter & Connection Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Card 1: Today's 10-Book Production Meter */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-500" />
                Daily Production Quota
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                {progressPercent}% Complete
              </span>
            </div>

            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-4xl font-black text-slate-900">{stagedCount}</span>
              <span className="text-slate-400 text-lg font-bold">/ {dailyTarget} books today</span>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden mb-4 border border-slate-200">
              <div
                className="bg-gradient-to-r from-amber-500 via-indigo-600 to-emerald-500 h-full rounded-full transition-all duration-700"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <p className="text-xs text-slate-600 mb-4">
              {stagedCount >= dailyTarget ? (
                <span className="text-emerald-700 font-bold flex items-center gap-1">
                  <Check className="w-4 h-4 text-emerald-600" />
                  Target reached! 10 complete books are staged and ready for KDP submission.
                </span>
              ) : (
                <span>
                  <strong>{dailyTarget - stagedCount} slots</strong> remaining in today's automated publishing cycle.
                </span>
              )}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={onStageCurrentBook}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Stage Current Active Book ({currentBook.metadata.title.slice(0, 18)}...)
            </button>
            {stagedCount > 0 && (
              <button
                type="button"
                onClick={handleClearQueue}
                className="text-xs font-medium text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
              >
                Clear Queue
              </button>
            )}
          </div>
        </div>

        {/* Card 2: Antigravity MCP Connection Coordinates */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-indigo-600" />
                MCP Endpoint Coordinates
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                LISTENING
              </span>
            </div>

            {/* URL */}
            <div className="mb-3">
              <label className="text-[11px] font-bold text-slate-500 block mb-1">
                HTTP / JSON-RPC 2.0 URL (Antigravity)
              </label>
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <input
                  type="text"
                  readOnly
                  value={mcpEndpointUrl}
                  className="bg-transparent text-xs font-mono text-slate-800 flex-1 outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(mcpEndpointUrl, setCopiedUrl)}
                  className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                  title="Copy URL"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* API Key */}
            <div className="mb-4">
              <label className="text-[11px] font-bold text-slate-500 block mb-1">
                Bearer Authentication Token
              </label>
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <input
                  type="text"
                  readOnly
                  value={mcpApiKey}
                  className="bg-transparent text-xs font-mono text-slate-800 flex-1 outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(mcpApiKey, setCopiedKey)}
                  className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                  title="Copy Token"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Protocol: <strong>MCP 2024-11-05</strong></span>
            <span>Tools: <strong>6 callable</strong></span>
          </div>
        </div>

        {/* Card 3: 1-Click KDP Auto-Fill Script Exporter */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                Amazon KDP Portal Submission
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                Zero Typing
              </span>
            </div>

            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Because Amazon KDP does not offer a public submission API, our engine creates a ready-to-run <strong>KDP Browser Auto-Fill Script</strong>. Paste it into your browser console on the KDP title setup page to fill all 7 keywords, metadata, and categories in 1 second.
            </p>

            <div className="space-y-2">
              <a
                href="/api/automation/download-script"
                download="kdp-autofill-script.user.js"
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Auto-Fill UserScript</span>
              </a>

              <a
                href="/api/automation/download-manifest"
                download="kdp-daily-batch-manifest.json"
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-300 cursor-pointer"
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>Download 10-Book Manifest JSON</span>
              </a>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Supports: Chrome, Firefox, Tampermonkey</span>
            <span className="font-bold text-emerald-600">Verified KDP Form Selectors</span>
          </div>
        </div>
      </div>

      {/* Staged Books Queue Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-600" />
              Today's Staged KDP Books ({status?.books?.length || 0})
            </h2>
            <p className="text-xs text-slate-500">
              Each book is generated with verified 300 DPI bleed dimensions, calculated spine thickness, and 7 Amazon search keywords.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">
              Total Daily Royalty Potential:
              <strong className="text-emerald-700 ml-1 text-sm">
                ${((status?.books || []).reduce((acc, b) => acc + (b.royaltyUSD || 0), 0) * 10).toFixed(2)}/mo
              </strong>
            </span>
          </div>
        </div>

        {status?.books && status.books.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/75 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="py-3 px-4">Book Title & Niche</th>
                  <th className="py-3 px-3">Specs</th>
                  <th className="py-3 px-3">Spine & Bleed</th>
                  <th className="py-3 px-3">Pricing & Royalty</th>
                  <th className="py-3 px-3">Quality Score</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {status.books.map((b, idx) => (
                  <tr key={b.id || idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-start gap-3">
                        <div
                          className="w-10 h-14 rounded-md shadow-xs border border-slate-300 flex flex-col items-center justify-center p-1 text-[8px] text-center font-bold text-white shrink-0 overflow-hidden"
                          style={{
                            backgroundColor: b.coverSummary?.primaryColor || '#0F172A',
                            borderColor: b.coverSummary?.accentColor || '#F59E0B',
                          }}
                        >
                          <span className="line-clamp-2">{b.coverSummary?.titleText?.slice(0, 15) || 'KDP'}</span>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 line-clamp-1">{b.title}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-1">{b.subtitle}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold border border-indigo-200">
                              {b.niche}
                            </span>
                            <span className="text-[10px] text-slate-400">By {b.author}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 font-mono text-slate-600">
                      <div>{b.trimSize}"</div>
                      <div className="text-[11px] text-slate-400">{b.pageCount} pages ({b.paperType})</div>
                    </td>

                    <td className="py-3.5 px-3 font-mono text-slate-600">
                      <div className="font-bold text-slate-900">{b.spineWidthInches}" spine</div>
                      <div className="text-[11px] text-slate-400">
                        Total Wrap: {b.totalCoverWidthInches}" × {b.totalCoverHeightInches}"
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-900">${b.priceUSD?.toFixed(2)} list</div>
                      <div className="text-emerald-600 font-semibold text-[11px]">
                        +${b.royaltyUSD?.toFixed(2)} royalty/sale
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        {b.readinessScore || 100}% Ready
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLoadBookIntoWorkspace(b)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition-colors cursor-pointer"
                          title="Open this book in the interactive designer and visualizer"
                        >
                          Open in Editor
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteBook(b.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove from staged queue"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-slate-400">
            <Bot className="w-12 h-12 mx-auto mb-3 text-slate-300" />
            <p className="font-bold text-slate-600">No books staged today yet.</p>
            <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
              Click "Run 10-Book Automation Batch Now" above, or let Antigravity connect via MCP to populate your daily catalog.
            </p>
          </div>
        )}
      </div>

      {/* Integration Snippets & Agent Prompt Guide */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Code2 className="w-5 h-5 text-indigo-600" />
              Agent Configuration & Client Setup
            </h3>
            <p className="text-xs text-slate-500">
              Copy-paste these configuration snippets directly into Antigravity, Claude Desktop, or your cron automation runner.
            </p>
          </div>

          {/* Config Tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveConfigTab('antigravity')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeConfigTab === 'antigravity' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Antigravity MCP
            </button>
            <button
              type="button"
              onClick={() => setActiveConfigTab('claude')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeConfigTab === 'claude' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Claude Desktop
            </button>
            <button
              type="button"
              onClick={() => setActiveConfigTab('agentPrompt')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeConfigTab === 'agentPrompt' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Agent Instructions
            </button>
            <button
              type="button"
              onClick={() => setActiveConfigTab('playwright')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeConfigTab === 'playwright' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Playwright Runner
            </button>
          </div>
        </div>

        {/* Code Block Container */}
        <div className="relative bg-slate-950 rounded-xl p-4 text-slate-200 font-mono text-xs overflow-x-auto border border-slate-800">
          <button
            type="button"
            onClick={() => {
              const textToCopy =
                activeConfigTab === 'antigravity'
                  ? antigravityConfigJson
                  : activeConfigTab === 'claude'
                  ? claudeDesktopConfigJson
                  : activeConfigTab === 'agentPrompt'
                  ? agentInstructionsPrompt
                  : playwrightAutomationScript;
              copyToClipboard(textToCopy, setCopiedConfig);
            }}
            className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer"
          >
            {copiedConfig ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedConfig ? 'Copied!' : 'Copy Code'}</span>
          </button>

          <pre className="text-slate-300">
            {activeConfigTab === 'antigravity' && antigravityConfigJson}
            {activeConfigTab === 'claude' && claudeDesktopConfigJson}
            {activeConfigTab === 'agentPrompt' && agentInstructionsPrompt}
            {activeConfigTab === 'playwright' && playwrightAutomationScript}
          </pre>
        </div>
      </div>

      {/* Interactive MCP Tool Playground & Raw Terminal Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Playground */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-5 h-5 text-indigo-600" />
              Interactive MCP Protocol Playground
            </h3>
            {playgroundLatency !== null && (
              <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                {playgroundLatency}ms
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Simulate Antigravity invoking tools via direct JSON-RPC 2.0 calls against <code>/api/mcp</code>.
          </p>

          <div className="space-y-3 mb-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Select Tool</label>
              <select
                value={selectedTool}
                onChange={(e) => handleToolChange(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-hidden focus:border-indigo-500"
              >
                <option value="kdp_research_niche">kdp_research_niche — Research Low-Competition Niches</option>
                <option value="kdp_generate_book">kdp_generate_book — Synthesize Title, Metadata & Layout</option>
                <option value="kdp_render_deliverables">kdp_render_deliverables — Calculate Spine & PDFs</option>
                <option value="kdp_stage_submission">kdp_stage_submission — Add Book to Daily 10-Book Queue</option>
                <option value="kdp_get_daily_quota">kdp_get_daily_quota — Query Quota & Progress</option>
                <option value="kdp_run_daily_automation">kdp_run_daily_automation — Autonomous 10-Book Batch</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Tool Arguments (JSON)</label>
              <textarea
                rows={5}
                value={toolArgsText}
                onChange={(e) => setToolArgsText(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs font-mono text-emerald-400 outline-hidden focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={handleExecutePlayground}
              disabled={playgroundLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {playgroundLoading ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" />
                  <span>Executing Tool...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>Send JSON-RPC Request to /api/mcp</span>
                </>
              )}
            </button>
          </div>

          {playgroundResponse && (
            <div className="mt-2 flex-1">
              <label className="text-[11px] font-bold text-slate-500 block mb-1">
                JSON-RPC 2.0 Response:
              </label>
              <pre className="bg-slate-950 text-slate-200 p-3 rounded-xl text-[11px] font-mono max-h-56 overflow-y-auto border border-slate-800">
                {JSON.stringify(playgroundResponse, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Live Execution Logs */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Terminal className="w-5 h-5 text-slate-700" />
              Live Server & MCP Audit Logs
            </h3>
            <span className="text-[10px] text-slate-400 font-mono">Real-time Stream</span>
          </div>

          <div className="bg-slate-950 rounded-xl p-4 flex-1 font-mono text-[11px] overflow-y-auto max-h-[460px] border border-slate-800 space-y-2">
            {status?.logs && status.logs.length > 0 ? (
              status.logs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 text-slate-300">
                  <span className="text-slate-500 shrink-0 text-[10px]">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase shrink-0 ${
                      log.level === 'success'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : log.level === 'warn'
                        ? 'bg-amber-950 text-amber-400 border border-amber-800'
                        : log.level === 'error'
                        ? 'bg-rose-950 text-rose-400 border border-rose-800'
                        : 'bg-indigo-950 text-indigo-400 border border-indigo-800'
                    }`}
                  >
                    {log.source}
                  </span>
                  <span className="break-all">{log.message}</span>
                </div>
              ))
            ) : (
              <p className="text-slate-600">No logs captured yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
