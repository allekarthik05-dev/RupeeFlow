/**
 * ui.js
 * DOM rendering and modal management for KPI cards, budgets, analytics,
 * Transaction History, Monthly Reports, and toast notifications.
 * Uses safe DOM creation (textContent) for user-entered values.
 */
(function (RupeeFlow) {
  'use strict';

  const {
    formatCurrency,
    formatDate,
    formatMonthLabel,
    getTodayDateString,
  } = RupeeFlow.utils;

  const monthLabelFormatter = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const BUDGET_STATUS_LABELS = Object.freeze({
    neutral: 'Not Set',
    success: 'On Track',
    warning: 'Near Limit',
    danger: 'Over Budget',
  });

  function getElements() {
    return {
      currentMonthLabel: document.getElementById('current-month-label'),
      openAddModalBtn: document.getElementById('open-add-modal-btn'),
      sidebarToggle: document.getElementById('sidebar-toggle'),
      sidebarLinks: document.querySelectorAll('.sidebar-nav .nav-link'),

      // KPI elements
      kpiBalance: document.getElementById('kpi-balance'),
      kpiBalanceMeta: document.getElementById('kpi-balance-meta'),
      kpiIncome: document.getElementById('kpi-income'),
      kpiExpense: document.getElementById('kpi-expense'),
      kpiSavingsRate: document.getElementById('kpi-savings-rate'),
      kpiSavingsMeta: document.getElementById('kpi-savings-meta'),

      // Transaction toolbar & table
      transactionCountBadge: document.getElementById('transaction-count-badge'),
      filterSearch: document.getElementById('filter-search'),
      filterType: document.getElementById('filter-type'),
      filterCategory: document.getElementById('filter-category'),
      filterDateFrom: document.getElementById('filter-date-from'),
      filterDateTo: document.getElementById('filter-date-to'),
      sortTransactions: document.getElementById('sort-transactions'),
      resetFiltersBtn: document.getElementById('reset-filters-btn'),
      tableWrapper: document.getElementById('transaction-table-wrapper'),
      transactionTbody: document.getElementById('transaction-tbody'),
      emptyState: document.getElementById('transactions-empty-state'),
      emptyStateTitle: document.getElementById('empty-state-title'),
      emptyStateDesc: document.getElementById('empty-state-desc'),
      emptyStateActionBtn: document.getElementById('empty-state-action-btn'),

      // Add / Edit Modal
      transactionModal: document.getElementById('transaction-modal'),
      transactionModalTitle: document.getElementById('transaction-modal-title'),
      closeTransactionModalBtn: document.getElementById('close-transaction-modal-btn'),
      cancelTransactionModalBtn: document.getElementById('cancel-transaction-modal-btn'),
      transactionForm: document.getElementById('transaction-form'),
      txAmount: document.getElementById('tx-amount'),
      txDate: document.getElementById('tx-date'),
      txCategory: document.getElementById('tx-category'),
      txDescription: document.getElementById('tx-description'),
      txFormErrors: document.getElementById('tx-form-errors'),
      saveTransactionBtn: document.getElementById('save-transaction-btn'),

      // Delete Modal
      deleteModal: document.getElementById('delete-modal'),
      deleteModalTitle: document.getElementById('delete-modal-title'),
      closeDeleteModalBtn: document.getElementById('close-delete-modal-btn'),
      cancelDeleteBtn: document.getElementById('cancel-delete-btn'),
      confirmDeleteBtn: document.getElementById('confirm-delete-btn'),
      deleteTxSummary: document.getElementById('delete-tx-summary'),

      // Budgets Section
      prevBudgetMonthBtn: document.getElementById('prev-budget-month-btn'),
      nextBudgetMonthBtn: document.getElementById('next-budget-month-btn'),
      budgetMonthPicker: document.getElementById('budget-month-picker'),
      openCategoryBudgetBtn: document.getElementById('open-category-budget-btn'),
      emptyAddCategoryBudgetBtn: document.getElementById('empty-add-category-budget-btn'),
      overallBudgetMonthLabel: document.getElementById('overall-budget-month-label'),
      overallBudgetStatusBadge: document.getElementById('overall-budget-status-badge'),
      overallBudgetSubtitle: document.getElementById('overall-budget-subtitle'),
      editOverallBudgetBtn: document.getElementById('edit-overall-budget-btn'),
      deleteOverallBudgetBtn: document.getElementById('delete-overall-budget-btn'),
      overallBudgetLimit: document.getElementById('overall-budget-limit'),
      overallBudgetSpent: document.getElementById('overall-budget-spent'),
      overallBudgetRemaining: document.getElementById('overall-budget-remaining'),
      overallBudgetUtilization: document.getElementById('overall-budget-utilization'),
      overallBudgetProgress: document.getElementById('overall-budget-progress'),
      categoryBudgetCountBadge: document.getElementById('category-budget-count-badge'),
      categoryBudgetsGrid: document.getElementById('category-budgets-grid'),
      categoryBudgetsEmpty: document.getElementById('category-budgets-empty'),

      // Budget Modal
      budgetModal: document.getElementById('budget-modal'),
      budgetModalTitle: document.getElementById('budget-modal-title'),
      budgetModalSubtitle: document.getElementById('budget-modal-subtitle'),
      closeBudgetModalBtn: document.getElementById('close-budget-modal-btn'),
      cancelBudgetModalBtn: document.getElementById('cancel-budget-modal-btn'),
      budgetForm: document.getElementById('budget-form'),
      budgetCategoryGroup: document.getElementById('budget-category-group'),
      budgetCategorySelect: document.getElementById('budget-category-select'),
      budgetAmount: document.getElementById('budget-amount'),
      budgetFormErrors: document.getElementById('budget-form-errors'),
      saveBudgetBtn: document.getElementById('save-budget-btn'),

      // Analytics Section
      analyticsMonthSelect: document.getElementById('analytics-month-select'),
      analyticsYearSelect: document.getElementById('analytics-year-select'),
      analyticsCategorySelect: document.getElementById('analytics-category-select'),
      analyticsPeriodSubtitle: document.getElementById('analytics-period-subtitle'),
      analyticsIncome: document.getElementById('analytics-income'),
      analyticsExpenses: document.getElementById('analytics-expenses'),
      analyticsSavings: document.getElementById('analytics-savings'),
      analyticsSavingsRate: document.getElementById('analytics-savings-rate'),
      incomeExpenseSubtitle: document.getElementById('income-expense-subtitle'),
      incomeExpenseBadge: document.getElementById('income-expense-badge'),
      incomeExpenseWrap: document.getElementById('income-expense-wrap'),
      incomeExpenseChart: document.getElementById('income-expense-chart'),
      incomeExpenseEmpty: document.getElementById('income-expense-empty'),
      categoryChartSubtitle: document.getElementById('category-chart-subtitle'),
      categoryChartBadge: document.getElementById('category-chart-badge'),
      categoryExpenseWrap: document.getElementById('category-expense-wrap'),
      categoryExpenseChart: document.getElementById('category-expense-chart'),
      categoryExpenseEmpty: document.getElementById('category-expense-empty'),
      trendChartSubtitle: document.getElementById('trend-chart-subtitle'),
      trendChartBadge: document.getElementById('trend-chart-badge'),
      spendingTrendWrap: document.getElementById('spending-trend-wrap'),
      spendingTrendChart: document.getElementById('spending-trend-chart'),
      spendingTrendEmpty: document.getElementById('spending-trend-empty'),

      // Export & Reports Section
      exportTransactionsCsvBtn: document.getElementById('export-transactions-csv-btn'),
      reportMonthSelect: document.getElementById('report-month-select'),
      reportYearSelect: document.getElementById('report-year-select'),
      exportReportCsvBtn: document.getElementById('export-report-csv-btn'),
      printReportBtn: document.getElementById('print-report-btn'),
      reportPeriodHeading: document.getElementById('report-period-heading'),
      reportEntryCount: document.getElementById('report-entry-count'),
      reportGeneratedDate: document.getElementById('report-generated-date'),
      reportTotalIncome: document.getElementById('report-total-income'),
      reportTotalExpenses: document.getElementById('report-total-expenses'),
      reportNetSavings: document.getElementById('report-net-savings'),
      reportSavingsRate: document.getElementById('report-savings-rate'),
      reportTopCategory: document.getElementById('report-top-category'),
      reportTopCategorySub: document.getElementById('report-top-category-sub'),
      reportBudgetUtilization: document.getElementById('report-budget-utilization'),
      reportBudgetSub: document.getElementById('report-budget-sub'),
      reportCategoryCount: document.getElementById('report-category-count'),
      reportTableWrapper: document.getElementById('report-table-wrapper'),
      reportCategoryTbody: document.getElementById('report-category-tbody'),
      reportEmptyState: document.getElementById('report-empty-state'),

      // Toast Feedback
      toastContainer: document.getElementById('toast-container'),
    };
  }

  function renderCurrentMonthLabel() {
    const { currentMonthLabel } = getElements();
    if (currentMonthLabel) {
      currentMonthLabel.textContent = monthLabelFormatter.format(new Date());
    }
  }

  function renderSummaryCards(summary) {
    const {
      kpiBalance,
      kpiBalanceMeta,
      kpiIncome,
      kpiExpense,
      kpiSavingsRate,
      kpiSavingsMeta,
    } = getElements();

    kpiBalance.textContent =
      summary.netBalance < 0
        ? `-${formatCurrency(Math.abs(summary.netBalance))}`
        : formatCurrency(summary.netBalance);
    kpiBalance.classList.remove('kpi-value--positive-hero', 'kpi-value--negative-hero');
    if (summary.netBalance > 0) {
      kpiBalance.classList.add('kpi-value--positive-hero');
      kpiBalanceMeta.textContent = 'Positive net balance';
    } else if (summary.netBalance < 0) {
      kpiBalance.classList.add('kpi-value--negative-hero');
      kpiBalanceMeta.textContent = 'Expenses exceed income';
    } else {
      kpiBalanceMeta.textContent = 'Net available funds';
    }

    kpiIncome.textContent = formatCurrency(summary.totalIncome);
    kpiExpense.textContent = formatCurrency(summary.totalExpenses);

    kpiSavingsRate.textContent = `${summary.savingsRate.toFixed(1)}%`;
    kpiSavingsRate.classList.remove('kpi-value--income', 'kpi-value--expense');
    if (summary.totalIncome === 0) {
      kpiSavingsMeta.textContent = 'Record income to calculate';
    } else if (summary.savingsRate >= 0) {
      kpiSavingsRate.classList.add('kpi-value--income');
      kpiSavingsMeta.textContent = 'Share of income saved';
    } else {
      kpiSavingsRate.classList.add('kpi-value--expense');
      kpiSavingsMeta.textContent = 'Spending exceeds income';
    }
  }

  function populateFilterCategories(allCategories) {
    const { filterCategory } = getElements();
    const uniqueCategories = Array.from(
      new Set([...allCategories.expense, ...allCategories.income])
    );

    filterCategory.innerHTML = '';
    const defaultOption = document.createElement('option');
    defaultOption.value = 'all';
    defaultOption.textContent = 'All Categories';
    filterCategory.appendChild(defaultOption);

    for (const cat of uniqueCategories) {
      const option = document.createElement('option');
      option.value = cat;
      option.textContent = cat;
      filterCategory.appendChild(option);
    }
  }

  function populateFormCategories(categories, selectedCategory = '') {
    const { txCategory } = getElements();
    txCategory.innerHTML = '';

    for (const cat of categories) {
      const option = document.createElement('option');
      option.value = cat;
      option.textContent = cat;
      if (cat === selectedCategory) {
        option.selected = true;
      }
      txCategory.appendChild(option);
    }
  }

  function createActionButton(action, id, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `table-action-btn table-action-btn--${action}`;
    button.dataset.action = action;
    button.dataset.id = id;
    button.setAttribute('aria-label', label);
    button.title = action === 'edit' ? 'Edit' : 'Delete';

    if (action === 'edit') {
      button.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
        </svg>
      `;
    } else {
      button.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
          <path d="M10 11v6"></path>
          <path d="M14 11v6"></path>
          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
        </svg>
      `;
    }

    return button;
  }

  function renderTransactionsTable(visibleTransactions, totalTransactionsCount) {
    const {
      transactionCountBadge,
      tableWrapper,
      transactionTbody,
      emptyState,
      emptyStateTitle,
      emptyStateDesc,
      emptyStateActionBtn,
    } = getElements();

    const totalLabel = totalTransactionsCount === 1 ? 'Entry' : 'Entries';
    if (visibleTransactions.length !== totalTransactionsCount) {
      transactionCountBadge.textContent = `${visibleTransactions.length} of ${totalTransactionsCount} ${totalLabel}`;
    } else {
      transactionCountBadge.textContent = `${totalTransactionsCount} ${totalLabel}`;
    }

    transactionTbody.innerHTML = '';

    if (visibleTransactions.length === 0) {
      tableWrapper.hidden = true;
      emptyState.hidden = false;

      if (totalTransactionsCount === 0) {
        emptyStateTitle.textContent = 'No Transactions Yet';
        emptyStateDesc.textContent =
          'Add your first income or expense entry to start tracking your finances in ₹.';
        emptyStateActionBtn.textContent = '+ Add Transaction';
        emptyStateActionBtn.dataset.emptyAction = 'add';
      } else {
        emptyStateTitle.textContent = 'No Matching Transactions';
        emptyStateDesc.textContent =
          'No entries matched your current search or filter settings.';
        emptyStateActionBtn.textContent = 'Clear Filters';
        emptyStateActionBtn.dataset.emptyAction = 'reset';
      }
      return;
    }

    tableWrapper.hidden = false;
    emptyState.hidden = true;

    const fragment = document.createDocumentFragment();

    for (const tx of visibleTransactions) {
      const tr = document.createElement('tr');

      const dateTd = document.createElement('td');
      dateTd.className = 'cell-date';
      dateTd.textContent = formatDate(tx.date);

      const descTd = document.createElement('td');
      descTd.className = 'cell-description';
      descTd.textContent = tx.description || '—';

      const catTd = document.createElement('td');
      const catBadge = document.createElement('span');
      catBadge.className = 'category-badge';
      catBadge.textContent = tx.category;
      catTd.appendChild(catBadge);

      const typeTd = document.createElement('td');
      const typeBadge = document.createElement('span');
      typeBadge.className = `type-badge type-badge--${tx.type}`;
      typeBadge.textContent = tx.type === 'income' ? 'Income' : 'Expense';
      typeTd.appendChild(typeBadge);

      const amountTd = document.createElement('td');
      amountTd.className = `text-right cell-amount cell-amount--${tx.type}`;
      const sign = tx.type === 'income' ? '+' : '-';
      amountTd.textContent = `${sign}${formatCurrency(tx.amount)}`;

      const actionsTd = document.createElement('td');
      actionsTd.className = 'text-right cell-actions';
      const actionGroup = document.createElement('div');
      actionGroup.className = 'table-actions';
      const labelTarget = tx.description || tx.category;
      actionGroup.appendChild(
        createActionButton('edit', tx.id, `Edit ${labelTarget}`)
      );
      actionGroup.appendChild(
        createActionButton('delete', tx.id, `Delete ${labelTarget}`)
      );
      actionsTd.appendChild(actionGroup);

      tr.append(dateTd, descTd, catTd, typeTd, amountTd, actionsTd);
      fragment.appendChild(tr);
    }

    transactionTbody.appendChild(fragment);
  }

  function syncFilterInputs(filters) {
    const {
      filterSearch,
      filterType,
      filterCategory,
      filterDateFrom,
      filterDateTo,
      sortTransactions,
    } = getElements();

    filterSearch.value = filters.search;
    filterType.value = filters.type;
    filterCategory.value = filters.category;
    filterDateFrom.value = filters.dateFrom;
    filterDateTo.value = filters.dateTo;
    sortTransactions.value = filters.sortBy;
  }

  function renderErrorsInto(container, errors) {
    container.innerHTML = '';

    const list = document.createElement('ul');
    for (const message of errors) {
      const li = document.createElement('li');
      li.textContent = message;
      list.appendChild(li);
    }

    container.appendChild(list);
    container.hidden = false;
  }

  function clearErrorsIn(container) {
    container.innerHTML = '';
    container.hidden = true;
  }

  function showFormErrors(errors) {
    renderErrorsInto(getElements().txFormErrors, errors);
  }

  function clearFormErrors() {
    clearErrorsIn(getElements().txFormErrors);
  }

  function openTransactionModal({ mode, transaction = null, categoriesByType }) {
    const {
      transactionModal,
      transactionModalTitle,
      transactionForm,
      txAmount,
      txDate,
      txDescription,
      saveTransactionBtn,
    } = getElements();

    clearFormErrors();
    transactionForm.reset();

    const isEdit = mode === 'edit' && transaction;
    const activeType = isEdit ? transaction.type : 'expense';

    const typeRadio = transactionForm.querySelector(`input[name="type"][value="${activeType}"]`);
    if (typeRadio) {
      typeRadio.checked = true;
    }

    populateFormCategories(
      categoriesByType[activeType],
      isEdit ? transaction.category : ''
    );

    if (isEdit) {
      transactionModalTitle.textContent = 'Edit Transaction';
      saveTransactionBtn.textContent = 'Update Transaction';
      txAmount.value = transaction.amount;
      txDate.value = transaction.date;
      txDescription.value = transaction.description || '';
    } else {
      transactionModalTitle.textContent = 'Add Transaction';
      saveTransactionBtn.textContent = 'Save Transaction';
      txDate.value = getTodayDateString();
    }

    transactionModal.hidden = false;
    txAmount.focus();
  }

  function closeTransactionModal() {
    const { transactionModal, transactionForm } = getElements();
    transactionModal.hidden = true;
    transactionForm.reset();
    clearFormErrors();
  }

  function openDeleteConfirmModal({ title = 'Delete Item?', message }) {
    const { deleteModal, deleteModalTitle, deleteTxSummary } = getElements();
    deleteModalTitle.textContent = title;
    deleteTxSummary.textContent = message;
    deleteModal.hidden = false;
  }

  function openDeleteModal(transaction) {
    const label = transaction.description
      ? `${transaction.description} (${transaction.category})`
      : transaction.category;
    openDeleteConfirmModal({
      title: 'Delete Transaction?',
      message: `Are you sure you want to delete "${label}" for ${formatCurrency(
        transaction.amount
      )} on ${formatDate(transaction.date)}?`,
    });
  }

  function closeDeleteModal() {
    const { deleteModal, deleteTxSummary } = getElements();
    deleteModal.hidden = true;
    deleteTxSummary.textContent = '';
  }

  function formatRemainingText(remaining) {
    if (remaining >= 0) {
      return `${formatCurrency(remaining)} left`;
    }
    return `${formatCurrency(Math.abs(remaining))} over`;
  }

  function renderBudgetsSection(summary) {
    const {
      budgetMonthPicker,
      overallBudgetMonthLabel,
      overallBudgetStatusBadge,
      overallBudgetSubtitle,
      editOverallBudgetBtn,
      deleteOverallBudgetBtn,
      overallBudgetLimit,
      overallBudgetSpent,
      overallBudgetRemaining,
      overallBudgetUtilization,
      overallBudgetProgress,
      categoryBudgetCountBadge,
      categoryBudgetsGrid,
      categoryBudgetsEmpty,
    } = getElements();

    const monthLabel = formatMonthLabel(summary.monthKey) || summary.monthKey;
    budgetMonthPicker.value = summary.monthKey;
    overallBudgetMonthLabel.textContent = monthLabel;

    overallBudgetStatusBadge.className = `budget-status-badge budget-status-badge--${summary.overallStatus}`;
    overallBudgetStatusBadge.textContent = BUDGET_STATUS_LABELS[summary.overallStatus];

    overallBudgetSpent.textContent = formatCurrency(summary.totalExpenses);

    if (summary.hasOverallBudget) {
      editOverallBudgetBtn.textContent = 'Edit Limit';
      deleteOverallBudgetBtn.hidden = false;
      overallBudgetLimit.textContent = formatCurrency(summary.overallLimit);
      overallBudgetRemaining.textContent =
        summary.overallRemaining >= 0
          ? formatCurrency(summary.overallRemaining)
          : `-${formatCurrency(Math.abs(summary.overallRemaining))}`;
      overallBudgetRemaining.className = `budget-metric-value ${
        summary.overallRemaining < 0 ? 'kpi-value--expense' : 'kpi-value--income'
      }`;
      overallBudgetUtilization.textContent = `${summary.overallUtilization.toFixed(1)}%`;

      if (summary.overallStatus === 'danger') {
        overallBudgetSubtitle.textContent = `You have exceeded your ${monthLabel} budget by ${formatCurrency(
          Math.abs(summary.overallRemaining)
        )}.`;
      } else if (summary.overallStatus === 'warning') {
        overallBudgetSubtitle.textContent = `Approaching your ${monthLabel} spending limit (${summary.overallUtilization.toFixed(
          1
        )}% used).`;
      } else {
        overallBudgetSubtitle.textContent = `Spending is well within your ${monthLabel} limit.`;
      }
    } else {
      editOverallBudgetBtn.textContent = 'Set Monthly Limit';
      deleteOverallBudgetBtn.hidden = true;
      overallBudgetLimit.textContent = 'Not Set';
      overallBudgetRemaining.textContent = '—';
      overallBudgetRemaining.className = 'budget-metric-value';
      overallBudgetUtilization.textContent = '0.0%';
      overallBudgetSubtitle.textContent = `Set a spending limit for ${monthLabel} to track monthly utilization.`;
    }

    overallBudgetProgress.className = `progress-fill progress-fill--${summary.overallStatus}`;
    overallBudgetProgress.style.width = `${summary.overallBarWidth}%`;

    const count = summary.categoryBudgets.length;
    categoryBudgetCountBadge.textContent = `${count} ${count === 1 ? 'Category' : 'Categories'}`;
    categoryBudgetsGrid.innerHTML = '';

    if (count === 0) {
      categoryBudgetsGrid.hidden = true;
      categoryBudgetsEmpty.hidden = false;
      return;
    }

    categoryBudgetsGrid.hidden = false;
    categoryBudgetsEmpty.hidden = true;

    const fragment = document.createDocumentFragment();

    for (const item of summary.categoryBudgets) {
      const card = document.createElement('article');
      card.className = 'category-budget-card';

      const topRow = document.createElement('div');
      topRow.className = 'category-budget-top';

      const titleGroup = document.createElement('div');
      titleGroup.className = 'category-budget-title-group';

      const nameEl = document.createElement('h4');
      nameEl.className = 'category-budget-name';
      nameEl.textContent = item.category;

      const badge = document.createElement('span');
      badge.className = `budget-status-badge budget-status-badge--${item.status}`;
      badge.textContent = `${item.utilization.toFixed(1)}%`;

      titleGroup.append(nameEl, badge);

      const actions = document.createElement('div');
      actions.className = 'table-actions';

      const editBtn = createActionButton('edit', item.category, `Edit ${item.category} budget`);
      editBtn.dataset.budgetAction = 'edit';
      editBtn.dataset.category = item.category;
      delete editBtn.dataset.action;
      delete editBtn.dataset.id;

      const deleteBtn = createActionButton('delete', item.category, `Delete ${item.category} budget`);
      deleteBtn.dataset.budgetAction = 'delete';
      deleteBtn.dataset.category = item.category;
      delete deleteBtn.dataset.action;
      delete deleteBtn.dataset.id;

      actions.append(editBtn, deleteBtn);
      topRow.append(titleGroup, actions);

      const track = document.createElement('div');
      track.className = 'progress-track';
      const fill = document.createElement('div');
      fill.className = `progress-fill progress-fill--${item.status}`;
      fill.style.width = `${item.barWidth}%`;
      track.appendChild(fill);

      const footer = document.createElement('div');
      footer.className = 'category-budget-footer';

      const spentEl = document.createElement('span');
      spentEl.className = 'category-budget-spent';
      spentEl.textContent = `${formatCurrency(item.spent)} / ${formatCurrency(item.limit)}`;

      const remainingEl = document.createElement('span');
      remainingEl.className = `category-budget-remaining ${
        item.remaining < 0 ? 'cell-amount--expense' : ''
      }`;
      remainingEl.textContent = formatRemainingText(item.remaining);

      footer.append(spentEl, remainingEl);

      card.append(topRow, track, footer);
      fragment.appendChild(card);
    }

    categoryBudgetsGrid.appendChild(fragment);
  }

  function showBudgetErrors(errors) {
    renderErrorsInto(getElements().budgetFormErrors, errors);
  }

  function clearBudgetErrors() {
    clearErrorsIn(getElements().budgetFormErrors);
  }

  function openBudgetModal({
    target,
    monthKey,
    category = '',
    currentLimit = 0,
    expenseCategories = [],
  }) {
    const {
      budgetModal,
      budgetModalTitle,
      budgetModalSubtitle,
      budgetForm,
      budgetCategoryGroup,
      budgetCategorySelect,
      budgetAmount,
      saveBudgetBtn,
    } = getElements();

    clearBudgetErrors();
    budgetForm.reset();

    const monthLabel = formatMonthLabel(monthKey) || monthKey;
    budgetModalSubtitle.textContent = `For ${monthLabel}`;

    if (target === 'overall') {
      budgetModalTitle.textContent =
        currentLimit > 0 ? 'Edit Monthly Budget' : 'Set Monthly Budget';
      saveBudgetBtn.textContent = 'Save Monthly Limit';
      budgetCategoryGroup.hidden = true;
      budgetCategorySelect.disabled = true;
    } else {
      const isEdit = Boolean(category && currentLimit > 0);
      budgetModalTitle.textContent = isEdit
        ? 'Edit Category Budget'
        : 'Set Category Budget';
      saveBudgetBtn.textContent = isEdit ? 'Update Category Limit' : 'Save Category Limit';
      budgetCategoryGroup.hidden = false;
      budgetCategorySelect.disabled = false;

      budgetCategorySelect.innerHTML = '';
      for (const cat of expenseCategories) {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        if (cat === category) {
          option.selected = true;
        }
        budgetCategorySelect.appendChild(option);
      }
    }

    budgetAmount.value = currentLimit > 0 ? currentLimit : '';
    budgetModal.hidden = false;
    budgetAmount.focus();
  }

  function closeBudgetModal() {
    const { budgetModal, budgetForm, budgetCategorySelect } = getElements();
    budgetModal.hidden = true;
    budgetForm.reset();
    budgetCategorySelect.disabled = false;
    clearBudgetErrors();
  }

  function populateYearSelect(selectEl, years, selectedYear) {
    selectEl.innerHTML = '';
    for (const year of years) {
      const option = document.createElement('option');
      option.value = year;
      option.textContent = year;
      selectEl.appendChild(option);
    }
    selectEl.value = years.includes(selectedYear) ? selectedYear : years[0];
  }

  function applySignedCurrencyMetric(element, value, baseClass = 'budget-metric-value') {
    element.textContent =
      value < 0 ? `-${formatCurrency(Math.abs(value))}` : formatCurrency(value);
    element.className = baseClass;
    if (value > 0) {
      element.classList.add('kpi-value--income');
    } else if (value < 0) {
      element.classList.add('kpi-value--expense');
    }
  }

  function populateAnalyticsFilterOptions({ years, expenseCategories, filters }) {
    const {
      analyticsYearSelect,
      analyticsMonthSelect,
      analyticsCategorySelect,
    } = getElements();

    populateYearSelect(analyticsYearSelect, years, filters.year);

    analyticsCategorySelect.innerHTML = '';
    const allOption = document.createElement('option');
    allOption.value = 'all';
    allOption.textContent = 'All Categories';
    analyticsCategorySelect.appendChild(allOption);

    for (const cat of expenseCategories) {
      const option = document.createElement('option');
      option.value = cat;
      option.textContent = cat;
      analyticsCategorySelect.appendChild(option);
    }

    analyticsMonthSelect.value = filters.month;
    analyticsCategorySelect.value = filters.category;
  }

  function renderAnalyticsSummary(analyticsData) {
    const {
      analyticsPeriodSubtitle,
      analyticsIncome,
      analyticsExpenses,
      analyticsSavings,
      analyticsSavingsRate,
      incomeExpenseSubtitle,
      incomeExpenseBadge,
      categoryChartBadge,
      trendChartSubtitle,
      trendChartBadge,
    } = getElements();

    const isSingleMonth = analyticsData.month !== 'all';
    const periodLabel = isSingleMonth
      ? formatMonthLabel(`${analyticsData.year}-${analyticsData.month}`)
      : `Full Year ${analyticsData.year}`;

    analyticsPeriodSubtitle.textContent = `Financial breakdown for ${periodLabel}`;

    const { totalIncome, totalExpenses, netBalance, savingsRate } = analyticsData.savingsSummary;

    analyticsIncome.textContent = formatCurrency(totalIncome);
    analyticsExpenses.textContent = formatCurrency(totalExpenses);

    applySignedCurrencyMetric(analyticsSavings, netBalance);

    analyticsSavingsRate.textContent = `${savingsRate.toFixed(1)}%`;
    analyticsSavingsRate.className = 'budget-metric-value';
    if (totalIncome > 0 && savingsRate >= 0) {
      analyticsSavingsRate.classList.add('kpi-value--income');
    } else if (savingsRate < 0) {
      analyticsSavingsRate.classList.add('kpi-value--expense');
    }

    incomeExpenseSubtitle.textContent = isSingleMonth
      ? `Comparison for ${periodLabel}`
      : `Month-by-month comparison across ${analyticsData.year}`;
    incomeExpenseBadge.textContent = isSingleMonth ? periodLabel : analyticsData.year;

    categoryChartBadge.textContent = formatCurrency(analyticsData.categoryBreakdown.total);

    trendChartSubtitle.textContent = isSingleMonth
      ? `6-month trend ending ${periodLabel}`
      : `Monthly trend across ${analyticsData.year}`;
    trendChartBadge.textContent =
      analyticsData.category === 'all' ? 'All Categories' : analyticsData.category;
  }

  function getChartDomMap() {
    const elements = getElements();
    return {
      incomeExpense: {
        canvas: elements.incomeExpenseChart,
        wrap: elements.incomeExpenseWrap,
        empty: elements.incomeExpenseEmpty,
      },
      category: {
        canvas: elements.categoryExpenseChart,
        wrap: elements.categoryExpenseWrap,
        empty: elements.categoryExpenseEmpty,
      },
      trend: {
        canvas: elements.spendingTrendChart,
        wrap: elements.spendingTrendWrap,
        empty: elements.spendingTrendEmpty,
      },
    };
  }

  function populateReportPeriodOptions({ years, period }) {
    const { reportYearSelect, reportMonthSelect } = getElements();
    populateYearSelect(reportYearSelect, years, period.year);
    reportMonthSelect.value = period.month;
  }

  function renderMonthlyReport(reportData) {
    const {
      reportPeriodHeading,
      reportEntryCount,
      reportGeneratedDate,
      reportTotalIncome,
      reportTotalExpenses,
      reportNetSavings,
      reportSavingsRate,
      reportTopCategory,
      reportTopCategorySub,
      reportBudgetUtilization,
      reportBudgetSub,
      reportCategoryCount,
      reportTableWrapper,
      reportCategoryTbody,
      reportEmptyState,
    } = getElements();

    const monthLabel = formatMonthLabel(reportData.monthKey) || reportData.monthKey;
    reportPeriodHeading.textContent = `${monthLabel} Financial Summary`;
    reportEntryCount.textContent = `${reportData.transactionCount} ${
      reportData.transactionCount === 1 ? 'Transaction' : 'Transactions'
    }`;
    reportGeneratedDate.textContent = `Generated ${formatDate(getTodayDateString())}`;

    reportTotalIncome.textContent = formatCurrency(reportData.totalIncome);
    reportTotalExpenses.textContent = formatCurrency(reportData.totalExpenses);
    applySignedCurrencyMetric(reportNetSavings, reportData.netSavings);

    reportSavingsRate.textContent = `${reportData.savingsRate.toFixed(1)}%`;
    reportSavingsRate.className = 'budget-metric-value';
    if (reportData.totalIncome > 0 && reportData.savingsRate >= 0) {
      reportSavingsRate.classList.add('kpi-value--income');
    } else if (reportData.savingsRate < 0) {
      reportSavingsRate.classList.add('kpi-value--expense');
    }

    if (reportData.highestSpendingCategory) {
      const top = reportData.highestSpendingCategory;
      reportTopCategory.textContent = top.category;
      reportTopCategorySub.textContent = `${formatCurrency(top.amount)} (${top.sharePercent.toFixed(
        1
      )}% of expenses)`;
    } else {
      reportTopCategory.textContent = 'No expenses';
      reportTopCategorySub.textContent = '—';
    }

    const budget = reportData.overallBudget;
    reportBudgetUtilization.className = 'budget-metric-value';
    if (budget.hasLimit) {
      reportBudgetUtilization.textContent = `${budget.utilization.toFixed(1)}%`;
      if (budget.status === 'danger') {
        reportBudgetUtilization.classList.add('kpi-value--expense');
      } else if (budget.status === 'success') {
        reportBudgetUtilization.classList.add('kpi-value--income');
      }
      reportBudgetSub.textContent = `Limit: ${formatCurrency(budget.limit)} (${formatRemainingText(
        budget.remaining
      )})`;
    } else {
      reportBudgetUtilization.textContent = 'Not Set';
      reportBudgetSub.textContent = 'No overall monthly budget set';
    }

    const rowCount = reportData.categoryRows.length;
    reportCategoryCount.textContent = `${rowCount} ${
      rowCount === 1 ? 'Category' : 'Categories'
    }`;
    reportCategoryTbody.innerHTML = '';

    if (rowCount === 0) {
      reportTableWrapper.hidden = true;
      reportEmptyState.hidden = false;
      return;
    }

    reportTableWrapper.hidden = false;
    reportEmptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    for (const row of reportData.categoryRows) {
      const tr = document.createElement('tr');

      const catTd = document.createElement('td');
      const catBadge = document.createElement('span');
      catBadge.className = 'category-badge';
      catBadge.textContent = row.category;
      catTd.appendChild(catBadge);

      const spentTd = document.createElement('td');
      spentTd.className = 'text-right cell-amount';
      spentTd.textContent = formatCurrency(row.spent);

      const shareTd = document.createElement('td');
      shareTd.className = 'text-right';
      shareTd.textContent = `${row.sharePercent.toFixed(1)}%`;

      const limitTd = document.createElement('td');
      limitTd.className = 'text-right cell-date';
      limitTd.textContent = row.hasLimit ? formatCurrency(row.limit) : '—';

      const utilTd = document.createElement('td');
      utilTd.className = 'text-right';
      if (row.hasLimit) {
        const badge = document.createElement('span');
        badge.className = `budget-status-badge budget-status-badge--${row.status}`;
        badge.textContent = `${row.utilization.toFixed(1)}%`;
        utilTd.appendChild(badge);
      } else {
        utilTd.textContent = '—';
      }

      tr.append(catTd, spentTd, shareTd, limitTd, utilTd);
      fragment.appendChild(tr);
    }

    reportCategoryTbody.appendChild(fragment);
  }

  function showToast(message, variant = 'success') {
    const { toastContainer } = getElements();
    if (!toastContainer) {
      return;
    }

    const toast = document.createElement('div');
    toast.className = `toast toast--${variant}`;
    toast.setAttribute('role', 'status');

    const text = document.createElement('span');
    text.textContent = message;
    toast.appendChild(text);

    toastContainer.appendChild(toast);

    window.setTimeout(() => {
      toast.classList.add('toast--leaving');
      window.setTimeout(() => {
        toast.remove();
      }, 220);
    }, 3000);
  }

  RupeeFlow.ui = {
    getElements,
    renderCurrentMonthLabel,
    renderSummaryCards,
    populateFilterCategories,
    populateFormCategories,
    renderTransactionsTable,
    syncFilterInputs,
    showFormErrors,
    clearFormErrors,
    openTransactionModal,
    closeTransactionModal,
    openDeleteConfirmModal,
    openDeleteModal,
    closeDeleteModal,
    renderBudgetsSection,
    showBudgetErrors,
    clearBudgetErrors,
    openBudgetModal,
    closeBudgetModal,
    populateAnalyticsFilterOptions,
    renderAnalyticsSummary,
    getChartDomMap,
    populateReportPeriodOptions,
    renderMonthlyReport,
    showToast,
  };
})(window.RupeeFlow = window.RupeeFlow || {});
