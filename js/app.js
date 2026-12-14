/**
 * app.js
 * Application entry point: connects user events, state management,
 * financial calculations, monthly budgets, charts, reports, and DOM rendering.
 */
(function (RupeeFlow) {
  'use strict';

  const { utils, state, calculations, charts, ui } = RupeeFlow;

  let editingTransactionId = null;
  let pendingDelete = null;
  let activeBudgetModalTarget = null; // 'overall' | 'category'

  function renderApp() {
    const allTransactions = state.getTransactions();
    const filters = state.getFilters();

    const summary = calculations.calculateDashboardSummary(allTransactions);
    const filtered = calculations.filterTransactions(allTransactions, filters);
    const sorted = calculations.sortTransactions(filtered, filters.sortBy);

    const selectedMonth = state.getSelectedBudgetMonth();
    const monthBudgetConfig = state.getMonthlyBudget(selectedMonth);
    const budgetSummary = calculations.calculateMonthlyBudgetSummary(
      allTransactions,
      selectedMonth,
      monthBudgetConfig,
      state.getCategories('expense')
    );

    const analyticsFilters = state.getAnalyticsFilters();
    const availableYears = calculations.getAvailableYears(allTransactions);
    if (!availableYears.includes(analyticsFilters.year)) {
      state.updateAnalyticsFilters({ year: availableYears[0] });
    }
    const activeAnalyticsFilters = state.getAnalyticsFilters();
    const analyticsData = calculations.calculateAnalyticsData(
      allTransactions,
      activeAnalyticsFilters
    );

    const reportPeriod = state.getReportPeriod();
    if (!availableYears.includes(reportPeriod.year)) {
      state.setReportPeriod({ year: availableYears[0] });
    }
    const activeReportPeriod = state.getReportPeriod();
    const reportMonthKey = `${activeReportPeriod.year}-${activeReportPeriod.month}`;
    const reportData = calculations.calculateMonthlyReport(
      allTransactions,
      reportMonthKey,
      state.getMonthlyBudget(reportMonthKey)
    );

    ui.renderSummaryCards(summary);
    ui.renderBudgetsSection(budgetSummary);
    ui.populateAnalyticsFilterOptions({
      years: availableYears,
      expenseCategories: state.getCategories('expense'),
      filters: activeAnalyticsFilters,
    });
    ui.renderAnalyticsSummary(analyticsData);
    charts.renderAllCharts(analyticsData, ui.getChartDomMap());
    ui.renderTransactionsTable(sorted, allTransactions.length);
    ui.populateReportPeriodOptions({
      years: availableYears,
      period: activeReportPeriod,
    });
    ui.renderMonthlyReport(reportData);
  }

  function handleOpenAddModal() {
    editingTransactionId = null;
    ui.openTransactionModal({
      mode: 'add',
      categoriesByType: state.getCategories(),
    });
  }

  function handleResetFilters() {
    const defaults = state.resetFilters();
    ui.syncFilterInputs(defaults);
    renderApp();
  }

  async function handleTransactionFormSubmit(event) {
    event.preventDefault();
    const elements = ui.getElements();
    const formData = new FormData(elements.transactionForm);

    const payload = {
      type: formData.get('type'),
      amount: formData.get('amount'),
      category: formData.get('category'),
      description: formData.get('description') || '',
      date: formData.get('date'),
    };
    const result = editingTransactionId
      ? await state.updateTransaction(editingTransactionId, payload)
      : await state.addTransaction(payload);
    if (!result.success) {
      ui.showFormErrors(result.errors);
      return;
    }

    const wasEditing = Boolean(editingTransactionId);
    editingTransactionId = null;
    ui.closeTransactionModal();
    renderApp();
    ui.showToast(wasEditing ? 'Transaction updated.' : 'Transaction added.', 'success');
  }

  function handleTableActionClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) {
      return;
    }

    const { action, id } = button.dataset;
    const transaction = state.getTransactionById(id);
    if (!transaction) {
      return;
    }

    if (action === 'edit') {
      editingTransactionId = id;
      ui.openTransactionModal({
        mode: 'edit',
        transaction,
        categoriesByType: state.getCategories(),
      });
    } else if (action === 'delete') {
      pendingDelete = { kind: 'transaction', id };
      ui.openDeleteModal(transaction);
    }
  }

  function handleOpenBudgetModal(target, category = '') {
    const monthKey = state.getSelectedBudgetMonth();
    const budgetConfig = state.getMonthlyBudget(monthKey);
    const expenseCategories = state.getCategories('expense');

    activeBudgetModalTarget = target;

    if (target === 'overall') {
      ui.openBudgetModal({
        target: 'overall',
        monthKey,
        currentLimit: budgetConfig.total || 0,
      });
      return;
    }

    const initialCategory = category || expenseCategories[0];
    ui.openBudgetModal({
      target: 'category',
      monthKey,
      category: initialCategory,
      currentLimit: budgetConfig.categories[initialCategory] || 0,
      expenseCategories,
    });
  }


  async function handleBudgetFormSubmit(event) {
    event.preventDefault();

    const elements = ui.getElements();
    const monthKey = state.getSelectedBudgetMonth();
    const amount = elements.budgetAmount.value;

    let result;

    try {
      if (activeBudgetModalTarget === 'overall') {
        result = await state.setMonthlyBudget(
          monthKey,
          amount,
          { allowZero: false }
        );
      } else {
        const category = elements.budgetCategorySelect.value;

        result = await state.setCategoryBudget(
          monthKey,
          category,
          amount,
          { allowZero: false }
        );
      }

      if (!result.success) {
        ui.showBudgetErrors(result.errors);
        return;
      }

      const wasOverall = activeBudgetModalTarget === 'overall';

      activeBudgetModalTarget = null;
      ui.closeBudgetModal();
      renderApp();

      ui.showToast(
        wasOverall ? 'Monthly budget saved.' : 'Category budget saved.',
        'success'
      );

    } catch (error) {
      console.error('Budget save failed:', error);
      ui.showToast('Could not save budget. Please try again.', 'error');
    }
  }


  function handleCategoryBudgetClick(event) {
    const button = event.target.closest('button[data-budget-action]');
    if (!button) {
      return;
    }

    const { budgetAction, category } = button.dataset;
    const monthKey = state.getSelectedBudgetMonth();

    if (budgetAction === 'edit') {
      handleOpenBudgetModal('category', category);
    } else if (budgetAction === 'delete') {
      pendingDelete = { kind: 'category-budget', monthKey, category };
      const monthLabel = utils.formatMonthLabel(monthKey) || monthKey;
      ui.openDeleteConfirmModal({
        title: 'Delete Category Budget?',
        message: `Are you sure you want to remove the "${category}" budget limit for ${monthLabel}?`,
      });
    }
  }

  function bindEvents() {
    const elements = ui.getElements();

    // Open Add Transaction Modal
    elements.openAddModalBtn.addEventListener('click', handleOpenAddModal);

    // Empty state CTA (either Add Transaction or Clear Filters)
    elements.emptyStateActionBtn.addEventListener('click', () => {
      const action = elements.emptyStateActionBtn.dataset.emptyAction;
      if (action === 'reset') {
        handleResetFilters();
      } else {
        handleOpenAddModal();
      }
    });

    // Dynamic category list when switching Income / Expense radio buttons
    elements.transactionForm.addEventListener('change', (event) => {
      if (event.target.name === 'type') {
        const selectedType = event.target.value;
        ui.populateFormCategories(state.getCategories(selectedType));
      }
    });

    // Submit Add / Edit Transaction form
    elements.transactionForm.addEventListener('submit', handleTransactionFormSubmit);

    // Close Add / Edit Transaction modal
    const closeTxModal = () => {
      editingTransactionId = null;
      ui.closeTransactionModal();
    };
    elements.closeTransactionModalBtn.addEventListener('click', closeTxModal);
    elements.cancelTransactionModalBtn.addEventListener('click', closeTxModal);
    elements.transactionModal.addEventListener('click', (event) => {
      if (event.target === elements.transactionModal) {
        closeTxModal();
      }
    });

    // Table row actions (Edit / Delete)
    elements.transactionTbody.addEventListener('click', handleTableActionClick);

    // Budgets Month Navigation & Controls
    elements.budgetMonthPicker.addEventListener('change', (event) => {
      if (utils.isValidMonthKey(event.target.value)) {
        state.setSelectedBudgetMonth(event.target.value);
        renderApp();
      } else {
        elements.budgetMonthPicker.value = state.getSelectedBudgetMonth();
      }
    });

    elements.prevBudgetMonthBtn.addEventListener('click', () => {
      const prevMonth = utils.shiftMonthKey(state.getSelectedBudgetMonth(), -1);
      state.setSelectedBudgetMonth(prevMonth);
      renderApp();
    });

    elements.nextBudgetMonthBtn.addEventListener('click', () => {
      const nextMonth = utils.shiftMonthKey(state.getSelectedBudgetMonth(), 1);
      state.setSelectedBudgetMonth(nextMonth);
      renderApp();
    });

    elements.editOverallBudgetBtn.addEventListener('click', () => {
      handleOpenBudgetModal('overall');
    });

    elements.deleteOverallBudgetBtn.addEventListener('click', () => {
      const monthKey = state.getSelectedBudgetMonth();
      const monthLabel = utils.formatMonthLabel(monthKey) || monthKey;
      pendingDelete = { kind: 'overall-budget', monthKey };
      ui.openDeleteConfirmModal({
        title: 'Delete Monthly Budget?',
        message: `Are you sure you want to remove the overall monthly budget limit for ${monthLabel}?`,
      });
    });

    elements.openCategoryBudgetBtn.addEventListener('click', () => {
      handleOpenBudgetModal('category');
    });

    elements.emptyAddCategoryBudgetBtn.addEventListener('click', () => {
      handleOpenBudgetModal('category');
    });

    elements.categoryBudgetsGrid.addEventListener('click', handleCategoryBudgetClick);

    elements.budgetCategorySelect.addEventListener('change', (event) => {
      const monthKey = state.getSelectedBudgetMonth();
      const budgetConfig = state.getMonthlyBudget(monthKey);
      const existingLimit = budgetConfig.categories[event.target.value] || 0;
      elements.budgetAmount.value = existingLimit > 0 ? existingLimit : '';
    });

    elements.budgetForm.addEventListener('submit', handleBudgetFormSubmit);

    const closeBgtModal = () => {
      activeBudgetModalTarget = null;
      ui.closeBudgetModal();
    };
    elements.closeBudgetModalBtn.addEventListener('click', closeBgtModal);
    elements.cancelBudgetModalBtn.addEventListener('click', closeBgtModal);
    elements.budgetModal.addEventListener('click', (event) => {
      if (event.target === elements.budgetModal) {
        closeBgtModal();
      }
    });

    // Delete confirmation modal
    const closeDelModal = () => {
      pendingDelete = null;
      ui.closeDeleteModal();
    };
    elements.closeDeleteModalBtn.addEventListener('click', closeDelModal);
    elements.cancelDeleteBtn.addEventListener('click', closeDelModal);
    elements.deleteModal.addEventListener('click', (event) => {
      if (event.target === elements.deleteModal) {
        closeDelModal();
      }
    });



    elements.confirmDeleteBtn.addEventListener('click', async () => {
      let message = '';

      // Prevent multiple clicks during deletion.
      elements.confirmDeleteBtn.disabled = true;

      try {
        if (pendingDelete?.kind === 'transaction') {
          const result = await state.deleteTransaction(pendingDelete.id);

          if (!result.success) {
            ui.showToast(result.error || 'Could not delete transaction.', 'error');
            return;
          }

          message = 'Transaction deleted.';

        } else if (pendingDelete?.kind === 'overall-budget') {
          const result = await state.deleteMonthlyBudget(pendingDelete.monthKey);

          if (!result.success) {
            ui.showToast(result.error || 'Could not delete monthly budget.', 'error');
            return;
          }

          message = 'Monthly budget removed.';

        } else if (pendingDelete?.kind === 'category-budget') {
          const result = await state.deleteCategoryBudget(
            pendingDelete.monthKey,
            pendingDelete.category
          );

          if (!result.success) {
            ui.showToast(result.error || 'Could not delete category budget.', 'error');
            return;
          }

          message = `${pendingDelete.category} budget removed.`;
        }

        closeDelModal();
        renderApp();

        if (message) {
          ui.showToast(message, 'info');
        }

      } catch (error) {
        console.error('Delete operation failed:', error);
        ui.showToast('Could not complete deletion. Please try again.', 'error');

      } finally {
        // Always re-enable the button, even if deletion fails.
        elements.confirmDeleteBtn.disabled = false;
      }
    });


    // Escape key closes open modals
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (!elements.transactionModal.hidden) {
        closeTxModal();
      }
      if (!elements.budgetModal.hidden) {
        closeBgtModal();
      }
      if (!elements.deleteModal.hidden) {
        closeDelModal();
      }
    });

    // Search, Filters & Sort
    elements.filterSearch.addEventListener('input', (event) => {
      state.updateFilters({ search: event.target.value });
      renderApp();
    });

    elements.filterType.addEventListener('change', (event) => {
      state.updateFilters({ type: event.target.value });
      renderApp();
    });

    elements.filterCategory.addEventListener('change', (event) => {
      state.updateFilters({ category: event.target.value });
      renderApp();
    });

    elements.filterDateFrom.addEventListener('change', (event) => {
      state.updateFilters({ dateFrom: event.target.value });
      renderApp();
    });

    elements.filterDateTo.addEventListener('change', (event) => {
      state.updateFilters({ dateTo: event.target.value });
      renderApp();
    });

    elements.sortTransactions.addEventListener('change', (event) => {
      state.updateFilters({ sortBy: event.target.value });
      renderApp();
    });

    elements.resetFiltersBtn.addEventListener('click', handleResetFilters);

    // Analytics Filters
    elements.analyticsMonthSelect.addEventListener('change', (event) => {
      state.updateAnalyticsFilters({ month: event.target.value });
      renderApp();
    });

    elements.analyticsYearSelect.addEventListener('change', (event) => {
      state.updateAnalyticsFilters({ year: event.target.value });
      renderApp();
    });

    elements.analyticsCategorySelect.addEventListener('change', (event) => {
      state.updateAnalyticsFilters({ category: event.target.value });
      renderApp();
    });

    // Shared CSV export helper
    const exportCsvRecords = (records, filename, emptyMessage) => {
      if (!records.length) {
        ui.showToast(emptyMessage, 'warning');
        return;
      }
      const csvContent = utils.buildTransactionsCsv(records);
      utils.downloadCsvFile(csvContent, filename);
      const label = records.length === 1 ? 'transaction' : 'transactions';
      ui.showToast(`Exported ${records.length} ${label} to CSV.`, 'success');
    };

    elements.exportTransactionsCsvBtn.addEventListener('click', () => {
      const filters = state.getFilters();
      const visible = calculations.sortTransactions(
        calculations.filterTransactions(state.getTransactions(), filters),
        filters.sortBy
      );
      exportCsvRecords(
        visible,
        `rupeeflow-transactions-${utils.getTodayDateString()}.csv`,
        'No matching transactions to export.'
      );
    });

    // Monthly Reports Period & Export / Print
    elements.reportMonthSelect.addEventListener('change', (event) => {
      state.setReportPeriod({ month: event.target.value });
      renderApp();
    });

    elements.reportYearSelect.addEventListener('change', (event) => {
      state.setReportPeriod({ year: event.target.value });
      renderApp();
    });

    elements.exportReportCsvBtn.addEventListener('click', () => {
      const period = state.getReportPeriod();
      const monthKey = `${period.year}-${period.month}`;
      const reportTransactions = state
        .getTransactions()
        .filter((tx) => typeof tx?.date === 'string' && tx.date.startsWith(`${monthKey}-`));

      exportCsvRecords(
        reportTransactions,
        `rupeeflow-report-${monthKey}.csv`,
        `No transactions recorded for ${utils.formatMonthLabel(monthKey)}.`
      );
    });

    elements.printReportBtn.addEventListener('click', () => {
      window.print();
    });

    // Close mobile sidebar drawer and highlight active link on click
    elements.sidebarLinks.forEach((link) => {
      link.addEventListener('click', () => {
        elements.sidebarLinks.forEach((item) => {
          item.classList.remove('active');
          item.removeAttribute('aria-current');
        });
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');

        if (elements.sidebarToggle) {
          elements.sidebarToggle.checked = false;
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      await state.initState();

      ui.renderCurrentMonthLabel();
      ui.populateFilterCategories(state.getCategories());
      ui.syncFilterInputs(state.getFilters());

      bindEvents();
      renderApp();

      console.log('RupeeFlow initialized successfully!');
    } catch (error) {
      console.error('Failed to initialize RupeeFlow:', error);
      ui.showToast('Could not connect to the database. Please check the backend server.', 'error');
    }
  });
})(window.RupeeFlow = window.RupeeFlow || {});
