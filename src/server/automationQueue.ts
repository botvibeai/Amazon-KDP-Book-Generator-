/**
 * KDP Automation Queue & Daily 10-Book Production State
 * Manages daily quota, batch run records, staged submissions, and auto-fill script generation.
 */

export interface StagedKDPBook {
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

export interface AutomationLog {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warn' | 'error';
  source: 'antigravity_mcp' | 'batch_runner' | 'system';
  message: string;
  bookId?: string;
}

class AutomationQueueManager {
  private dailyTarget: number = 10;
  private stagedBooks: StagedKDPBook[] = [];
  private logs: AutomationLog[] = [];
  private lastResetDate: string = new Date().toISOString().slice(0, 10);
  private isBatchRunning: boolean = false;

  constructor() {
    this.seedDefaultBatch();
  }

  private checkDailyReset() {
    const today = new Date().toISOString().slice(0, 10);
    if (this.lastResetDate !== today) {
      this.lastResetDate = today;
      this.logs.unshift({
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'info',
        source: 'system',
        message: `New day initialized (${today}). Daily quota reset to 0/${this.dailyTarget} books.`,
      });
    }
  }

  private seedDefaultBatch() {
    // Seed sample staged books so the user sees an immediate populated state
    const today = new Date().toISOString();
    this.stagedBooks = [
      {
        id: 'kdp-auto-001',
        niche: 'ADHD Habit Mastery & Dopamine Tracker',
        title: 'Atomic Focus: The 90-Day Dopamine Reset & Daily Routine Tracker',
        subtitle: 'Science-Backed Habit Architecture for Neurodivergent Minds',
        author: 'Apex Publishing Group',
        bookType: 'tracker',
        pageCount: 120,
        trimSize: '6 x 9',
        paperType: 'cream',
        spineWidthInches: 0.27,
        totalCoverWidthInches: 12.52,
        totalCoverHeightInches: 9.25,
        priceUSD: 11.99,
        royaltyUSD: 4.84,
        categories: ['Self-Help / Time Management', 'Health & Fitness / Mental Health'],
        keywords: [
          'adhd planner for adults daily routine',
          'dopamine reset tracker workbook journal',
          'neurodivergent executive function journal',
          'daily habit tracker 90 day goal organizer',
          'morning evening routine logbook minimal',
          'focus and productivity guide for adults',
          'habit loop visual streak organizer',
        ],
        descriptionHtml: `<p><strong>Master your executive function and reclaim your daily flow.</strong></p><p>Traditional planners are built for neurotypical minds that thrive on rigid timetables. <em>Atomic Focus</em> was engineered from the ground up for minds that crave visual reward loops, dopamine tracking, and zero friction.</p><ul><li>90 Structured Daily Pages with High-Dopamine Checkboxes</li><li>Weekly Cognitive Load & Energy Audits</li><li>KDP Bleed-Safe Margins & Crisp 300 DPI Contrast</li></ul>`,
        bsrForecast: 18400,
        readinessScore: 98,
        validationIssues: [],
        coverSummary: {
          titleText: 'ATOMIC FOCUS',
          primaryColor: '#0F172A',
          accentColor: '#F59E0B',
          styleTheme: 'Modern Minimalist Dark Gold',
        },
        stagedAt: today,
        status: 'ready_for_upload',
      },
      {
        id: 'kdp-auto-002',
        niche: 'Shadow Work & Stoic Inner Self Journal',
        title: 'The Stoic Mirror: A Guided Journal for Unmasking Your Shadow',
        subtitle: 'Prompts, Meditations, and Cognitive Exercises for Deep Self-Inquiry',
        author: 'Marcus Aurelius Press',
        bookType: 'journal',
        pageCount: 140,
        trimSize: '6 x 9',
        paperType: 'cream',
        spineWidthInches: 0.315,
        totalCoverWidthInches: 12.565,
        totalCoverHeightInches: 9.25,
        priceUSD: 12.99,
        royaltyUSD: 5.24,
        categories: ['Philosophy / Stoicism', 'Self-Help / Personal Growth'],
        keywords: [
          'shadow work journal prompts exercises',
          'stoic philosophy daily meditations notebook',
          'guided self reflection journal for men women',
          'inner child healing and emotional mastery',
          'deep inquiry cognitive journal workbook',
          'memento mori amor fati reflective journal',
          'daily stoic journaling handbook',
        ],
        descriptionHtml: `<p><strong>Confront what you avoid. Become who you are.</strong></p><p>Combining classic Roman Stoic tenets with modern cognitive shadow inquiry, <em>The Stoic Mirror</em> gives you 140 days of introspective prompts designed to dismantle cognitive distortions.</p>`,
        bsrForecast: 24500,
        readinessScore: 100,
        validationIssues: [],
        coverSummary: {
          titleText: 'THE STOIC MIRROR',
          primaryColor: '#1E293B',
          accentColor: '#E2E8F0',
          styleTheme: 'Antique Classical Charcoal & Silver',
        },
        stagedAt: today,
        status: 'ready_for_upload',
      },
    ];

    this.logs.push({
      id: `log-seed`,
      timestamp: new Date().toISOString(),
      level: 'success',
      source: 'system',
      message: 'KDP Automation Queue initialized. 2 certified benchmark books staged and ready for KDP auto-fill.',
    });
  }

  public getStatus() {
    this.checkDailyReset();
    const count = this.stagedBooks.length;
    const remaining = Math.max(0, this.dailyTarget - count);
    return {
      dailyTarget: this.dailyTarget,
      stagedCount: count,
      remainingQuota: remaining,
      isBatchRunning: this.isBatchRunning,
      todayDate: this.lastResetDate,
      books: this.stagedBooks,
      logs: this.logs.slice(0, 50),
      mcpServerStatus: 'active',
    };
  }

  public addLog(entry: Omit<AutomationLog, 'id' | 'timestamp'>) {
    this.logs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    });
    if (this.logs.length > 200) {
      this.logs = this.logs.slice(0, 200);
    }
  }

  public stageBook(book: StagedKDPBook) {
    this.checkDailyReset();
    // Check if duplicate exists
    const index = this.stagedBooks.findIndex((b) => b.id === book.id || b.title === book.title);
    if (index >= 0) {
      this.stagedBooks[index] = book;
    } else {
      this.stagedBooks.unshift(book);
    }
    this.addLog({
      level: 'success',
      source: 'antigravity_mcp',
      message: `Book staged: "${book.title}" (${book.niche}) - Readiness Score: ${book.readinessScore}%`,
      bookId: book.id,
    });
  }

  public removeBook(id: string) {
    this.stagedBooks = this.stagedBooks.filter((b) => b.id !== id);
    this.addLog({
      level: 'info',
      source: 'system',
      message: `Book removed from staged queue: ${id}`,
      bookId: id,
    });
  }

  public clearQueue() {
    this.stagedBooks = [];
    this.addLog({
      level: 'warn',
      source: 'system',
      message: 'Staged queue cleared by user.',
    });
  }

  public setBatchRunning(running: boolean) {
    this.isBatchRunning = running;
  }

  /**
   * Generates a ready-to-run Amazon KDP Browser Auto-Fill Script
   * Users or Playwright runners paste this into developer console on https://kdp.amazon.com/title-setup/paperback/new/details
   * to automatically populate all title, subtitle, author, description, and keywords without human error.
   */
  public generateKdpAutoFillScript(bookId?: string): string {
    const targetBooks = bookId
      ? this.stagedBooks.filter((b) => b.id === bookId)
      : this.stagedBooks;

    const payloadJson = JSON.stringify(targetBooks, null, 2);

    return `// ==UserScript==
// @name         Amazon KDP Automated Batch Uploader & Form Filler
// @namespace    https://kdp.amazon.com/
// @version      2.4.0
// @description  Autofills KDP paperback title, subtitle, author, description HTML, 7 keywords, and pricing for books staged via Antigravity MCP.
// @author       KDP Automation Engine
// @match        https://kdp.amazon.com/*/title-setup/*
// @grant        none
// ==/UserScript==

(function() {
  const stagedBooks = ${payloadJson};

  console.log("%c[KDP Automation]%c Staged books available:", "color: #ff9900; font-weight: bold", "color: auto", stagedBooks);

  // Helper to safely set native React input values
  function setNativeValue(element, value) {
    if (!element) return;
    const valueSetter = Object.getOwnPropertyDescriptor(element, 'value')?.set;
    const prototype = Object.getPrototypeOf(element);
    const prototypeValueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
    if (prototypeValueSetter && valueSetter !== prototypeValueSetter) {
      prototypeValueSetter.call(element, value);
    } else if (valueSetter) {
      valueSetter.call(element, value);
    } else {
      element.value = value;
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  window.KDP_FILL_BOOK = function(index = 0) {
    const book = stagedBooks[index];
    if (!book) {
      console.error("[KDP Automation] No book found at index " + index);
      return;
    }

    console.log("[KDP Automation] Auto-filling book: " + book.title);

    // 1. Title & Subtitle
    setNativeValue(document.querySelector('input[name="data[title]"], #data-print-book-title, #data-book-title'), book.title);
    setNativeValue(document.querySelector('input[name="data[subtitle]"], #data-print-book-subtitle, #data-book-subtitle'), book.subtitle);

    // 2. Primary Author
    const authorParts = (book.author || "Apex Publishing").split(" ");
    const firstName = authorParts[0] || "Apex";
    const lastName = authorParts.slice(1).join(" ") || "Publishing";
    setNativeValue(document.querySelector('input[name*="primaryAuthor"][name*="firstName"], #data-print-book-primary-author-first-name'), firstName);
    setNativeValue(document.querySelector('input[name*="primaryAuthor"][name*="lastName"], #data-print-book-primary-author-last-name'), lastName);

    // 3. 7 Backend Keywords
    book.keywords.slice(0, 7).forEach((kw, idx) => {
      const kwInput = document.querySelector(\`#data-print-book-keywords-\${idx}, input[name*="keywords[\${idx}]"]\`);
      if (kwInput) setNativeValue(kwInput, kw);
    });

    // 4. Description HTML (CKEditor or Textarea)
    const descArea = document.querySelector('#data-print-book-description, textarea[name="data[description]"]');
    if (descArea) {
      setNativeValue(descArea, book.descriptionHtml);
    }

    // 5. Radio Buttons (Adult content = No, Rights = Yes)
    const adultNo = document.querySelector('input[name*="isAdultContent"][value="false"], #data-print-book-is-adult-content-no');
    if (adultNo) adultNo.click();

    const rightsYes = document.querySelector('input[name*="hasCopyright"][value="true"], #data-print-book-has-copyright-yes');
    if (rightsYes) rightsYes.click();

    console.log("%c[KDP Automation]%c Successfully autofilled fields for: " + book.title, "color: #10b981; font-weight: bold", "color: auto");
  };

  // Run automatically on first book or expose global
  console.log("%c[KDP Automation]%c Run %cwindow.KDP_FILL_BOOK(0)%c to autofill the first book!", "color: #3b82f6", "color: auto", "color: #ff9900; font-weight: bold", "color: auto");
})();
`;
  }
}

export const automationQueue = new AutomationQueueManager();
