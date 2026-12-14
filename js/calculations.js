/**
 * calculations.js
 * Pure financial math, filtering, sorting, and analytics aggregation utilities.
 * Operates strictly on transaction arrays without mutating them or touching the DOM.
 */
(function (RupeeFlow) {
  'use strict';

  const { shiftMonthKey } = RupeeFlow.utils;

  function roundTwoDecimals(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function calculateDashboardSummary(transactions = []) {
    let rawIncome = 0;
    let rawExpenses = 0;

    for (const tx of transactions) {
      const amount = Number(tx?.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        continue;
      }

      if (tx.type === 'income') {
        rawIncome += amount;
      } else if (tx.type === 'expense') {
        rawExpenses += amount;
      }
    }

    const totalIncome = roundTwoDecimals(rawIncome);
    const totalExpenses = roundTwoDecimals(rawExpenses);
    const netBalance = roundTwoDecimals(totalIncome - totalExpenses);

    let savingsRate = 0;
    if (totalIncome > 0) {
      savingsRate = Math.round(((netBalance / totalIncome) * 100) * 10) / 10;
    }

    return {
      totalIncome,
      totalExpenses,
      netBalance,
      savingsRate,
      count: transactions.length,
    };
  }

  function filterTransactions(transactions = [], filters = {}) {
    const {
      search = '',
      type = 'all',
      category = 'all',
      dateFrom = '',
      dateTo = '',
    } = filters;

    const normalizedSearch = search.trim().toLowerCase();

    return transactions.filter((tx) => {
      if (type !== 'all' && tx.type !== type) {
        return false;
      }

      if (category !== 'all' && tx.category !== category) {
        return false;
      }

      if (dateFrom && tx.date < dateFrom) {
        return false;
      }

      if (dateTo && tx.date > dateTo) {
        return false;
      }

      if (normalizedSearch) {
        const descriptionMatch = (tx.description || '').toLowerCase().includes(normalizedSearch);
        const categoryMatch = (tx.category || '').toLowerCase().includes(normalizedSearch);
        if (!descriptionMatch && !categoryMatch) {
          return false;
        }
      }

      return true;
    });
  }

  function sortTransactions(transactions = [], sortBy = 'newest') {
    const copy = [...transactions];

    copy.sort((a, b) => {
      if (sortBy === 'oldest') {
        if (a.date !== b.date) {
          return a.date.localeCompare(b.date);
        }
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      }

      if (sortBy === 'amount-desc') {
        if (b.amount !== a.amount) {
          return b.amount - a.amount;
        }
        return b.date.localeCompare(a.date);
      }

      if (sortBy === 'amount-asc') {
        if (a.amount !== b.amount) {
          return a.amount - b.amount;
        }
        return b.date.localeCompare(a.date);
      }

      if (a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    return copy;
  }

  function getBudgetStatus(rawPercent, hasLimit) {
    if (!hasLimit) {
      return 'neutral';
    }
    if (rawPercent >= 100) {
      return 'danger';
    }
    if (rawPercent >= 80) {
      return 'warning';
    }
    return 'success';
  }

  function formatUtilizationPercent(rawPercent) {
    if (rawPercent < 80 || (rawPercent >= 80 && rawPercent < 100)) {
      return Math.floor(rawPercent * 10) / 10;
    }
    return Math.round(rawPercent * 10) / 10;
  }

  function calculateMonthlyBudgetSummary(
    transactions = [],
    monthKey = '',
    budgetConfig = {},
    expenseCategoryOrder = []
  ) {
    let rawTotalExpenses = 0;
    const rawCategorySpending = {};

    for (const tx of transactions) {
      if (tx?.type !== 'expense') {
        continue;
      }
      if (typeof tx.date !== 'string' || !tx.date.startsWith(`${monthKey}-`)) {
        continue;
      }

      const amount = Number(tx.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        continue;
      }

      rawTotalExpenses += amount;
      rawCategorySpending[tx.category] = (rawCategorySpending[tx.category] || 0) + amount;
    }

    const totalExpenses = roundTwoDecimals(rawTotalExpenses);
    const spendingByCategory = {};
    for (const [cat, total] of Object.entries(rawCategorySpending)) {
      spendingByCategory[cat] = roundTwoDecimals(total);
    }

    const overallLimit = roundTwoDecimals(Number(budgetConfig?.total) || 0);
    const hasOverallBudget = overallLimit > 0;
    const overallRemaining = hasOverallBudget
      ? roundTwoDecimals(overallLimit - totalExpenses)
      : 0;
    const rawOverallPercent = hasOverallBudget
      ? (totalExpenses / overallLimit) * 100
      : 0;
    const overallUtilization = formatUtilizationPercent(rawOverallPercent);

    const configuredCategories = budgetConfig?.categories || {};
    const categoryNames = Object.keys(configuredCategories).filter(
      (name) => Number(configuredCategories[name]) > 0
    );

    categoryNames.sort((a, b) => {
      const idxA = expenseCategoryOrder.indexOf(a);
      const idxB = expenseCategoryOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) {
        return idxA - idxB;
      }
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    const categoryBudgets = categoryNames.map((category) => {
      const limit = roundTwoDecimals(Number(configuredCategories[category]));
      const spent = spendingByCategory[category] || 0;
      const remaining = roundTwoDecimals(limit - spent);
      const rawPercent = limit > 0 ? (spent / limit) * 100 : 0;

      return {
        category,
        limit,
        spent,
        remaining,
        utilization: formatUtilizationPercent(rawPercent),
        barWidth: Math.min(100, Math.max(0, rawPercent)),
        status: getBudgetStatus(rawPercent, limit > 0),
      };
    });

    return {
      monthKey,
      totalExpenses,
      overallLimit,
      hasOverallBudget,
      overallRemaining,
      overallUtilization,
      overallBarWidth: hasOverallBudget ? Math.min(100, Math.max(0, rawOverallPercent)) : 0,
      overallStatus: getBudgetStatus(rawOverallPercent, hasOverallBudget),
      spendingByCategory,
      categoryBudgets,
    };
  }

  const shortMonthFormatter = new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: '2-digit',
  });

  const monthOnlyFormatter = new Intl.DateTimeFormat('en-IN', {
    month: 'short',
  });

  function formatShortMonth(monthKey, includeYear = true) {
    const [year, month] = monthKey.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return includeYear
      ? shortMonthFormatter.format(date)
      : monthOnlyFormatter.format(date);
  }

  function getAvailableYears(transactions = [], fallbackYear = String(new Date().getFullYear())) {
    const yearSet = new Set([String(fallbackYear)]);
    for (const tx of transactions) {
      if (typeof tx?.date === 'string' && /^\d{4}-/.test(tx.date)) {
        yearSet.add(tx.date.slice(0, 4));
      }
    }
    return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  }

  function calculateAnalyticsData(transactions = [], analyticsFilters = {}) {
    const currentYear = String(new Date().getFullYear());
    const {
      year = currentYear,
      month = 'all',
      category = 'all',
    } = analyticsFilters;

    const isSingleMonth = month !== 'all';
    const targetPrefix = isSingleMonth ? `${year}-${month}-` : `${year}-`;

    const periodTransactions = transactions.filter(
      (tx) => typeof tx?.date === 'string' && tx.date.startsWith(targetPrefix)
    );

    const savingsSummary = calculateDashboardSummary(periodTransactions);

    const categoryTotals = {};
    let totalPeriodExpenses = 0;

    for (const tx of periodTransactions) {
      if (tx.type !== 'expense') {
        continue;
      }
      const amount = Number(tx.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        continue;
      }
      categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + amount;
      totalPeriodExpenses += amount;
    }

    const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    const categoryBreakdown = {
      labels: sortedCategories.map(([cat]) => cat),
      values: sortedCategories.map(([, val]) => roundTwoDecimals(val)),
      percentages: sortedCategories.map(([, val]) =>
        totalPeriodExpenses > 0 ? Math.round((val / totalPeriodExpenses) * 1000) / 10 : 0
      ),
      total: roundTwoDecimals(totalPeriodExpenses),
      selectedCategory: category,
      hasData: sortedCategories.length > 0,
    };

    let incomeVsExpenses;
    if (isSingleMonth) {
      incomeVsExpenses = {
        mode: 'single',
        labels: ['Income', 'Expenses'],
        incomeValue: savingsSummary.totalIncome,
        expenseValue: savingsSummary.totalExpenses,
        hasData: savingsSummary.totalIncome > 0 || savingsSummary.totalExpenses > 0,
      };
    } else {
      const monthKeys = Array.from({ length: 12 }, (_, idx) =>
        `${year}-${String(idx + 1).padStart(2, '0')}`
      );
      const incomeSeries = new Array(12).fill(0);
      const expenseSeries = new Array(12).fill(0);

      for (const tx of periodTransactions) {
        const monthIdx = Number(tx.date.slice(5, 7)) - 1;
        const amount = Number(tx.amount);
        if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(amount) || amount <= 0) {
          continue;
        }
        if (tx.type === 'income') {
          incomeSeries[monthIdx] += amount;
        } else if (tx.type === 'expense') {
          expenseSeries[monthIdx] += amount;
        }
      }

      const roundedIncome = incomeSeries.map(roundTwoDecimals);
      const roundedExpenses = expenseSeries.map(roundTwoDecimals);

      incomeVsExpenses = {
        mode: 'yearly',
        labels: monthKeys.map((key) => formatShortMonth(key, false)),
        incomeSeries: roundedIncome,
        expenseSeries: roundedExpenses,
        hasData:
          roundedIncome.some((val) => val > 0) || roundedExpenses.some((val) => val > 0),
      };
    }

    const trendMonthKeys = isSingleMonth
      ? Array.from({ length: 6 }, (_, idx) => shiftMonthKey(`${year}-${month}`, idx - 5))
      : Array.from({ length: 12 }, (_, idx) => `${year}-${String(idx + 1).padStart(2, '0')}`);

    const trendBuckets = {};
    for (const key of trendMonthKeys) {
      trendBuckets[key] = 0;
    }

    for (const tx of transactions) {
      if (tx?.type !== 'expense' || typeof tx.date !== 'string') {
        continue;
      }
      if (category !== 'all' && tx.category !== category) {
        continue;
      }
      const txMonthKey = tx.date.slice(0, 7);
      if (!(txMonthKey in trendBuckets)) {
        continue;
      }
      const amount = Number(tx.amount);
      if (Number.isFinite(amount) && amount > 0) {
        trendBuckets[txMonthKey] += amount;
      }
    }

    const trendValues = trendMonthKeys.map((key) => roundTwoDecimals(trendBuckets[key]));
    const spendingTrend = {
      labels: trendMonthKeys.map((key) => formatShortMonth(key, isSingleMonth)),
      values: trendValues,
      category,
      hasData: trendValues.some((val) => val > 0),
    };

    return {
      year,
      month,
      category,
      savingsSummary,
      categoryBreakdown,
      incomeVsExpenses,
      spendingTrend,
    };
  }

  function calculateMonthlyReport(
    transactions = [],
    monthKey = '',
    budgetConfig = {}
  ) {
    const periodTransactions = transactions.filter(
      (tx) => typeof tx?.date === 'string' && tx.date.startsWith(`${monthKey}-`)
    );

    const summary = calculateDashboardSummary(periodTransactions);
    const budgetSummary = calculateMonthlyBudgetSummary(
      periodTransactions,
      monthKey,
      budgetConfig
    );

    const categoryTotals = budgetSummary.spendingByCategory;
    const totalExpenses = summary.totalExpenses;
    const categoryLimits = budgetConfig?.categories || {};

    const allReportCategories = Array.from(
      new Set([...Object.keys(categoryTotals), ...Object.keys(categoryLimits)])
    );

    const categoryRows = allReportCategories
      .map((category) => {
        const spent = categoryTotals[category] || 0;
        const limit = roundTwoDecimals(Number(categoryLimits[category]) || 0);
        const hasLimit = limit > 0;
        const rawPercent = hasLimit ? (spent / limit) * 100 : 0;
        const sharePercent =
          totalExpenses > 0 ? Math.round((spent / totalExpenses) * 1000) / 10 : 0;

        return {
          category,
          spent,
          sharePercent,
          limit,
          hasLimit,
          utilization: formatUtilizationPercent(rawPercent),
          status: getBudgetStatus(rawPercent, hasLimit),
        };
      })
      .filter((row) => row.spent > 0 || row.hasLimit)
      .sort((a, b) => b.spent - a.spent || b.limit - a.limit);

    const highestRow = categoryRows.find((row) => row.spent > 0) || null;
    const highestSpendingCategory = highestRow
      ? {
          category: highestRow.category,
          amount: highestRow.spent,
          sharePercent: highestRow.sharePercent,
        }
      : null;

    return {
      monthKey,
      periodTransactions,
      totalIncome: summary.totalIncome,
      totalExpenses: summary.totalExpenses,
      netSavings: summary.netBalance,
      savingsRate: summary.savingsRate,
      transactionCount: periodTransactions.length,
      highestSpendingCategory,
      overallBudget: {
        hasLimit: budgetSummary.hasOverallBudget,
        limit: budgetSummary.overallLimit,
        remaining: budgetSummary.overallRemaining,
        utilization: budgetSummary.overallUtilization,
        status: budgetSummary.overallStatus,
      },
      categoryRows,
    };
  }

  RupeeFlow.calculations = {
    calculateDashboardSummary,
    filterTransactions,
    sortTransactions,
    getBudgetStatus,
    calculateMonthlyBudgetSummary,
    getAvailableYears,
    calculateAnalyticsData,
    calculateMonthlyReport,
  };
})(window.RupeeFlow = window.RupeeFlow || {});
