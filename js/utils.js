/**
 * utils.js
 * Shared helper utilities: ₹ (INR) formatting, date formatting,
 * unique ID generation, input validation, and Excel-compatible CSV export.
 */
(function (RupeeFlow) {
  'use strict';

  const inrFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const dateDisplayFormatter = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

  /**
   * Parses a number or numeric string into a finite number, or returns NaN.
   * @param {*} value
   * @returns {number}
   */
  function parseFiniteNumber(value) {
    if (typeof value !== 'number' && typeof value !== 'string') {
      return NaN;
    }
    if (typeof value === 'string' && value.trim() === '') {
      return NaN;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  /**
   * Formats a numeric value into Indian Rupees (e.g., 125000 -> "₹1,25,000.00").
   * Safely falls back to ₹0.00 if the input is not a valid finite number.
   * @param {number|string} amount
   * @returns {string}
   */
  function formatCurrency(amount) {
    const parsed = parseFiniteNumber(amount);
    return inrFormatter.format(Number.isFinite(parsed) ? parsed : 0);
  }

  /**
   * Checks whether a string is a valid calendar date in YYYY-MM-DD format.
   * @param {string} dateStr
   * @returns {boolean}
   */
  function isValidDateString(dateStr) {
    if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
      return false;
    }
    const [year, month, day] = dateStr.split('-').map(Number);
    const parsed = new Date(year, month - 1, day);
    return (
      parsed.getFullYear() === year &&
      parsed.getMonth() === month - 1 &&
      parsed.getDate() === day
    );
  }

  /**
   * Checks whether a string is a valid month key in YYYY-MM format.
   * @param {string} monthKey
   * @returns {boolean}
   */
  function isValidMonthKey(monthKey) {
    return typeof monthKey === 'string' && MONTH_REGEX.test(monthKey);
  }

  /**
   * Formats a YYYY-MM-DD string or Date object into a readable Indian date (e.g., "01 Dec 2026").
   * Returns an empty string if the date is invalid.
   * @param {string|Date} dateInput
   * @returns {string}
   */
  function formatDate(dateInput) {
    if (dateInput instanceof Date) {
      return Number.isNaN(dateInput.getTime()) ? '' : dateDisplayFormatter.format(dateInput);
    }
    if (!isValidDateString(dateInput)) {
      return '';
    }
    const [year, month, day] = dateInput.split('-').map(Number);
    return dateDisplayFormatter.format(new Date(year, month - 1, day));
  }

  /**
   * Returns today's local date in YYYY-MM-DD format.
   * @returns {string}
   */
  function getTodayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Extracts a YYYY-MM month key from a YYYY-MM-DD string or Date object.
   * Defaults to the current month if no input is provided.
   * @param {string|Date} [dateInput]
   * @returns {string}
   */
  function getMonthKey(dateInput = getTodayDateString()) {
    if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) {
      const year = dateInput.getFullYear();
      const month = String(dateInput.getMonth() + 1).padStart(2, '0');
      return `${year}-${month}`;
    }
    if (isValidDateString(dateInput)) {
      return dateInput.slice(0, 7);
    }
    return '';
  }

  /**
   * Generates a unique ID for transactions.
   * Uses crypto.randomUUID when available, with a safe timestamp + random fallback.
   * @param {string} [prefix='txn']
   * @returns {string}
   */
  function generateId(prefix = 'txn') {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${timestamp}_${randomPart}`;
  }

  /**
   * Validates and sanitizes raw transaction input.
   * @param {object} input
   * @param {{ income: string[], expense: string[] }} [allowedCategories]
   * @returns {{ valid: boolean, errors: string[], sanitized?: object }}
   */
  function validateTransactionInput(input, allowedCategories) {
    const errors = [];

    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return { valid: false, errors: ['Transaction data must be a valid object.'] };
    }

    const { type, amount, category, description = '', date } = input;

    if (type !== 'income' && type !== 'expense') {
      errors.push('Transaction type must be either "income" or "expense".');
    }

    const numericAmount = parseFiniteNumber(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      errors.push('Amount must be a valid number greater than 0.');
    }

    const trimmedCategory = typeof category === 'string' ? category.trim() : '';
    if (!trimmedCategory) {
      errors.push('Category is required.');
    } else if (allowedCategories && (type === 'income' || type === 'expense')) {
      const validList = allowedCategories[type] || [];
      if (!validList.includes(trimmedCategory)) {
        errors.push(`Invalid ${type} category: "${trimmedCategory}".`);
      }
    }

    if (typeof description !== 'string') {
      errors.push('Description must be text.');
    } else if (description.trim().length > 200) {
      errors.push('Description cannot exceed 200 characters.');
    }

    if (!isValidDateString(date)) {
      errors.push('Date must be a valid date in YYYY-MM-DD format.');
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    return {
      valid: true,
      errors: [],
      sanitized: {
        type,
        amount: Math.round(numericAmount * 100) / 100,
        category: trimmedCategory,
        description: description.trim(),
        date,
      },
    };
  }

  /**
   * Validates a monthly budget entry (monthKey in YYYY-MM and numeric amount).
   * @param {string} monthKey
   * @param {number|string} amount
   * @param {{ allowZero?: boolean }} [options]
   * @returns {{ valid: boolean, errors: string[], sanitized?: { monthKey: string, amount: number } }}
   */
  function validateBudgetInput(monthKey, amount, { allowZero = true } = {}) {
    const errors = [];

    if (!isValidMonthKey(monthKey)) {
      errors.push('Month must be in YYYY-MM format (e.g., "2026-12").');
    }

    const numericAmount = parseFiniteNumber(amount);
    const isBelowMin = allowZero ? numericAmount < 0 : numericAmount <= 0;
    if (!Number.isFinite(numericAmount) || isBelowMin) {
      errors.push(
        allowZero
          ? 'Budget amount must be a valid number of 0 or greater.'
          : 'Budget limit must be a valid number greater than 0.'
      );
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    return {
      valid: true,
      errors: [],
      sanitized: {
        monthKey,
        amount: Math.round(numericAmount * 100) / 100,
      },
    };
  }

  /**
   * Formats a YYYY-MM month key into a readable label (e.g., "2026-12" -> "December 2026").
   * @param {string} monthKey
   * @returns {string}
   */
  function formatMonthLabel(monthKey) {
    if (!isValidMonthKey(monthKey)) {
      return '';
    }
    const [year, month] = monthKey.split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, month - 1, 1));
  }

  /**
   * Shifts a YYYY-MM month key by a signed offset of months (e.g., -1 or +1).
   * @param {string} monthKey
   * @param {number} offsetMonths
   * @returns {string}
   */
  function shiftMonthKey(monthKey, offsetMonths) {
    if (!isValidMonthKey(monthKey)) {
      return getMonthKey();
    }
    const [year, month] = monthKey.split('-').map(Number);
    const shifted = new Date(year, month - 1 + offsetMonths, 1);
    const nextYear = shifted.getFullYear();
    const nextMonth = String(shifted.getMonth() + 1).padStart(2, '0');
    return `${nextYear}-${nextMonth}`;
  }

  /**
   * Escapes a single CSV field for Excel compatibility and mitigates formula injection.
   * @param {*} value
   * @param {{ preventFormulaInjection?: boolean }} [options]
   * @returns {string}
   */
  function escapeCsvCell(value, { preventFormulaInjection = true } = {}) {
    let str = value === null || value === undefined ? '' : String(value);
    if (preventFormulaInjection && /^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    const escaped = str.replace(/"/g, '""');
    return `"${escaped}"`;
  }

  /**
   * Converts an array of transaction objects into an Excel-compatible UTF-8 CSV string.
   * @param {Array<object>} transactions
   * @returns {string}
   */
  function buildTransactionsCsv(transactions = []) {
    const headers = ['Date', 'Type', 'Category', 'Description', 'Amount (INR)'];
    const lines = [headers.map((header) => escapeCsvCell(header)).join(',')];

    for (const tx of transactions) {
      const typeLabel = tx.type === 'income' ? 'Income' : 'Expense';
      const numericAmount = Number(tx.amount);
      const amountFormatted = Number.isFinite(numericAmount)
        ? numericAmount.toFixed(2)
        : '0.00';

      const row = [
        escapeCsvCell(tx.date || ''),
        escapeCsvCell(typeLabel),
        escapeCsvCell(tx.category || ''),
        escapeCsvCell(tx.description || ''),
        escapeCsvCell(amountFormatted, { preventFormulaInjection: false }),
      ];
      lines.push(row.join(','));
    }

    return `\uFEFF${lines.join('\r\n')}`;
  }

  /**
   * Triggers a browser file download for a CSV string.
   * @param {string} csvContent
   * @param {string} filename
   */
  function downloadCsvFile(csvContent, filename) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  RupeeFlow.utils = {
    formatCurrency,
    isValidDateString,
    isValidMonthKey,
    formatDate,
    getTodayDateString,
    getMonthKey,
    generateId,
    validateTransactionInput,
    validateBudgetInput,
    formatMonthLabel,
    shiftMonthKey,
    buildTransactionsCsv,
    downloadCsvFile,
  };
})(window.RupeeFlow = window.RupeeFlow || {});
