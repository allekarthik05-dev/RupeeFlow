
/**
 * state.js
 * Manages application state, transactions, budgets, and filters.
 * Transactions and budgets are stored in PostgreSQL through FastAPI.
 */
(function (RupeeFlow) {
  'use strict';

  const {
    getMonthKey,
    isValidMonthKey,
    validateBudgetInput,
    validateTransactionInput,
  } = RupeeFlow.utils;

  const { request } = RupeeFlow.api;

  const CATEGORIES = Object.freeze({
    expense: Object.freeze([
      'Food', 'Transport', 'Rent', 'Utilities', 'Shopping',
      'Entertainment', 'Healthcare', 'Education', 'Travel', 'Other',
    ]),
    income: Object.freeze([
      'Salary', 'Freelance', 'Business', 'Investments', 'Gifts', 'Other',
    ]),
  });

  const DEFAULT_FILTERS = Object.freeze({
    search: '',
    type: 'all',
    category: 'all',
    dateFrom: '',
    dateTo: '',
    sortBy: 'newest',
  });

  function getDefaultMonthPeriod() {
    const currentMonthKey = getMonthKey();
    return {
      year: currentMonthKey.slice(0, 4),
      month: currentMonthKey.slice(5, 7),
    };
  }

  function getDefaultAnalyticsFilters() {
    return {
      ...getDefaultMonthPeriod(),
      category: 'all',
    };
  }

  const state = {
    transactions: [],
    budgets: {},
    filters: { ...DEFAULT_FILTERS },
    selectedBudgetMonth: getMonthKey(),
    analyticsFilters: getDefaultAnalyticsFilters(),
    reportPeriod: getDefaultMonthPeriod(),
  };

  function cloneBudgetEntry(entry) {
    if (!entry) {
      return { total: 0, categories: {} };
    }

    return {
      total: Number(entry.total) || 0,
      categories: { ...(entry.categories || {}) },
    };
  }

  // Load transactions and budgets from PostgreSQL.
  async function initState() {
    try {
      const [transactionResponse, budgetResponse] = await Promise.all([
        request('/transactions'),
        request('/budgets'),
      ]);

      state.transactions = transactionResponse.transactions || [];
      state.budgets = budgetResponse.budgets || {};

      return getState();
    } catch (error) {
      console.error('Could not load application data:', error);
      throw error;
    }
  }

  function getState() {
    return {
      transactions: getTransactions(),
      budgets: getAllBudgets(),
    };
  }

  function getCategories(type) {
    if (type === 'income' || type === 'expense') {
      return [...CATEGORIES[type]];
    }

    return {
      expense: [...CATEGORIES.expense],
      income: [...CATEGORIES.income],
    };
  }

  function getTransactions() {
    return state.transactions
      .map((tx) => ({ ...tx }))
      .sort((a, b) => {
        if (a.date !== b.date) {
          return b.date.localeCompare(a.date);
        }
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }

  function getTransactionById(id) {
    const match = state.transactions.find((tx) => tx.id === id);
    return match ? { ...match } : null;
  }

  async function addTransaction(input) {
    const validation = validateTransactionInput(input, CATEGORIES);

    if (!validation.valid) {
      return { success: false, errors: validation.errors };
    }

    try {
      const response = await request('/transactions', {
        method: 'POST',
        body: JSON.stringify(validation.sanitized),
      });

      const transaction = response.transaction;
      state.transactions.unshift(transaction);

      return {
        success: true,
        transaction: { ...transaction },
      };
    } catch (error) {
      return {
        success: false,
        errors: [error.message || 'Could not save transaction.'],
      };
    }
  }

  async function updateTransaction(id, updates) {
    const index = state.transactions.findIndex((tx) => tx.id === id);

    if (index === -1) {
      return {
        success: false,
        errors: [`Transaction "${id}" not found.`],
      };
    }

    const existing = state.transactions[index];

    const merged = {
      type: updates.type ?? existing.type,
      amount: updates.amount ?? existing.amount,
      category: updates.category ?? existing.category,
      description: updates.description ?? existing.description,
      date: updates.date ?? existing.date,
    };

    const validation = validateTransactionInput(merged, CATEGORIES);

    if (!validation.valid) {
      return { success: false, errors: validation.errors };
    }

    try {
      const response = await request(`/transactions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(validation.sanitized),
      });

      const updated = response.transaction;
      state.transactions[index] = updated;

      return {
        success: true,
        transaction: { ...updated },
      };
    } catch (error) {
      return {
        success: false,
        errors: [error.message || 'Could not update transaction.'],
      };
    }
  }

  async function deleteTransaction(id) {
    const index = state.transactions.findIndex((tx) => tx.id === id);

    if (index === -1) {
      return {
        success: false,
        error: `Transaction "${id}" not found.`,
      };
    }

    try {
      await request(`/transactions/${id}`, {
        method: 'DELETE',
      });

      const [deleted] = state.transactions.splice(index, 1);

      return {
        success: true,
        deleted: { ...deleted },
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Could not delete transaction.',
      };
    }
  }

  // Read budgets from in-memory state.
  function getMonthlyBudget(monthKey) {
    return cloneBudgetEntry(state.budgets[monthKey]);
  }

  function getAllBudgets() {
    const copy = {};

    for (const [monthKey, entry] of Object.entries(state.budgets)) {
      copy[monthKey] = cloneBudgetEntry(entry);
    }

    return copy;
  }

  // Save monthly budget to PostgreSQL.
  async function setMonthlyBudget(monthKey, amount, options = {}) {
    const validation = validateBudgetInput(monthKey, amount, options);

    if (!validation.valid) {
      return { success: false, errors: validation.errors };
    }

    const { sanitized } = validation;

    try {
      const response = await request(
        `/budgets/${sanitized.monthKey}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            total_amount: sanitized.amount,
          }),
        }
      );

      const current = cloneBudgetEntry(
        state.budgets[sanitized.monthKey]
      );

      current.total = Number(response.total);
      state.budgets[sanitized.monthKey] = current;

      return {
        success: true,
        budget: cloneBudgetEntry(current),
      };
    } catch (error) {
      return {
        success: false,
        errors: [error.message || 'Could not save monthly budget.'],
      };
    }
  }

  // Save category budget to PostgreSQL.
  async function setCategoryBudget(monthKey, category, amount, options = {}) {
    const validation = validateBudgetInput(monthKey, amount, options);
    const errors = [...validation.errors];

    const trimmedCategory =
      typeof category === 'string' ? category.trim() : '';

    if (!CATEGORIES.expense.includes(trimmedCategory)) {
      errors.push(`Invalid expense category: "${category}".`);
    }

    if (errors.length > 0) {
      return { success: false, errors };
    }

    const { sanitized } = validation;

    try {
      await request(
        `/budgets/${sanitized.monthKey}/categories/${encodeURIComponent(trimmedCategory)}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            amount: sanitized.amount,
          }),
        }
      );

      const current = cloneBudgetEntry(
        state.budgets[sanitized.monthKey]
      );

      current.categories[trimmedCategory] = sanitized.amount;
      state.budgets[sanitized.monthKey] = current;

      return {
        success: true,
        budget: cloneBudgetEntry(current),
      };
    } catch (error) {
      return {
        success: false,
        errors: [error.message || 'Could not save category budget.'],
      };
    }
  }

  // Delete monthly budget from PostgreSQL.
  async function deleteMonthlyBudget(monthKey) {
    return {
      success: false,
      error: 'Monthly budget not found.'
    };

    try {
      await request(`/budgets/${monthKey}`, {
        method: 'DELETE',
      });

      const current = cloneBudgetEntry(state.budgets[monthKey]);
      current.total = 0;

      if (Object.keys(current.categories).length === 0) {
        delete state.budgets[monthKey];
      } else {
        state.budgets[monthKey] = current;
      }

      return { success: true };
    } catch (error) {
      console.error('Could not delete monthly budget:', error);
      return { success: false, error: error.message };
    }
  }

  // Delete category budget from PostgreSQL.
  async function deleteCategoryBudget(monthKey, category) {
    if (!isValidMonthKey(monthKey) || !state.budgets[monthKey]) {
      return { success: false };
    }

    const current = cloneBudgetEntry(state.budgets[monthKey]);

    if (!(category in current.categories)) {
      return { success: false };
    }

    try {
      await request(
        `/budgets/${monthKey}/categories/${encodeURIComponent(category)}`,
        {
          method: 'DELETE',
        }
      );

      delete current.categories[category];

      if (
        current.total === 0 &&
        Object.keys(current.categories).length === 0
      ) {
        delete state.budgets[monthKey];
      } else {
        state.budgets[monthKey] = current;
      }

      return { success: true };
    } catch (error) {
      console.error('Could not delete category budget:', error);
      return { success: false, error: error.message };
    }
  }

  function getSelectedBudgetMonth() {
    return state.selectedBudgetMonth;
  }

  function setSelectedBudgetMonth(monthKey) {
    if (isValidMonthKey(monthKey)) {
      state.selectedBudgetMonth = monthKey;
    }

    return state.selectedBudgetMonth;
  }

  function getFilters() {
    return { ...state.filters };
  }

  function updateFilters(partialFilters = {}) {
    state.filters = {
      ...state.filters,
      ...partialFilters,
    };

    return getFilters();
  }

  function resetFilters() {
    state.filters = { ...DEFAULT_FILTERS };
    return getFilters();
  }

  function getAnalyticsFilters() {
    return { ...state.analyticsFilters };
  }

  function updateAnalyticsFilters(partialFilters = {}) {
    state.analyticsFilters = {
      ...state.analyticsFilters,
      ...partialFilters,
    };

    return getAnalyticsFilters();
  }

  function getReportPeriod() {
    return { ...state.reportPeriod };
  }

  function setReportPeriod(partialPeriod = {}) {
    state.reportPeriod = {
      ...state.reportPeriod,
      ...partialPeriod,
    };

    return getReportPeriod();
  }

  function resetState() {
    // Reset only in-memory state. Do not delete PostgreSQL data.
    state.transactions = [];
    state.budgets = {};
    state.filters = { ...DEFAULT_FILTERS };
    state.selectedBudgetMonth = getMonthKey();
    state.analyticsFilters = getDefaultAnalyticsFilters();
    state.reportPeriod = getDefaultMonthPeriod();
  }

  RupeeFlow.state = {
    CATEGORIES,
    initState,
    getState,
    getCategories,
    getTransactions,
    getTransactionById,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    getMonthlyBudget,
    getAllBudgets,
    setMonthlyBudget,
    setCategoryBudget,
    deleteMonthlyBudget,
    deleteCategoryBudget,
    getSelectedBudgetMonth,
    setSelectedBudgetMonth,
    getFilters,
    updateFilters,
    resetFilters,
    getAnalyticsFilters,
    updateAnalyticsFilters,
    getReportPeriod,
    setReportPeriod,
    resetState,
  };

})(window.RupeeFlow = window.RupeeFlow || {});
