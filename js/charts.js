/**
 * charts.js
 * Chart.js setup, lifecycle management, and updates for Expense Analytics.
 * Always destroys previous chart instances before creating updated ones.
 */
(function (RupeeFlow) {
  'use strict';

  const { formatCurrency } = RupeeFlow.utils;

  const CHART_PALETTE = [
    '#4f46e5', // Electric Indigo
    '#0d9488', // Deep Teal
    '#e11d48', // Crimson Rose
    '#d97706', // Warm Amber
    '#0284c7', // Ocean Blue
    '#7c3aed', // Royal Violet
    '#059669', // Emerald
    '#db2777', // Magenta
    '#0891b2', // Cyan
    '#334155', // Midnight Slate
  ];

  const chartInstances = {
    category: null,
    incomeExpense: null,
    trend: null,
  };

  function destroyChart(key) {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      chartInstances[key] = null;
    }
  }

  function destroyAllCharts() {
    destroyChart('category');
    destroyChart('incomeExpense');
    destroyChart('trend');
  }

  function formatAxisRupees(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
      return '₹0';
    }
    if (Math.abs(num) >= 100000) {
      return `₹${(num / 100000).toFixed(1)}L`;
    }
    if (Math.abs(num) >= 1000) {
      return `₹${(num / 1000).toFixed(1)}k`;
    }
    return `₹${num}`;
  }

  function toggleChartVisibility(wrapEl, emptyEl, showChart, isChartLibReady, emptyTitleDefault, emptyDescDefault) {
    wrapEl.hidden = !showChart;
    emptyEl.hidden = showChart;

    if (!showChart) {
      const titleEl = emptyEl.querySelector('.placeholder-title');
      const descEl = emptyEl.querySelector('.placeholder-desc');
      if (!isChartLibReady) {
        if (titleEl) titleEl.textContent = 'Charts Unavailable Offline';
        if (descEl) descEl.textContent = 'Connect to the internet to load Chart.js visualizations.';
      } else {
        if (titleEl) titleEl.textContent = emptyTitleDefault;
        if (descEl) descEl.textContent = emptyDescDefault;
      }
    }
  }

  function renderCategoryExpenseChart(categoryBreakdown, dom) {
    destroyChart('category');

    const isAvailable = typeof window.Chart === 'function';
    const showChart = isAvailable && categoryBreakdown.hasData;
    toggleChartVisibility(
      dom.wrap,
      dom.empty,
      showChart,
      isAvailable,
      'No Expense Data',
      'Record expenses for this period to view your category spending breakdown.'
    );

    if (!showChart) {
      return;
    }

    const { labels, values, percentages, selectedCategory } = categoryBreakdown;

    const backgroundColors = labels.map((label, idx) => {
      const baseColor = CHART_PALETTE[idx % CHART_PALETTE.length];
      if (selectedCategory !== 'all' && label !== selectedCategory) {
        return `${baseColor}38`;
      }
      return baseColor;
    });

    const legendLabels = labels.map(
      (label, idx) => `${label} (${percentages[idx].toFixed(1)}%)`
    );

    chartInstances.category = new window.Chart(dom.canvas, {
      type: 'doughnut',
      data: {
        labels: legendLabels,
        datasets: [
          {
            data: values,
            backgroundColor: backgroundColors,
            borderColor: '#ffffff',
            borderWidth: 2,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              boxHeight: 12,
              padding: 14,
              color: '#334155',
              font: {
                family: "'Inter', sans-serif",
                size: 12,
                weight: '500',
              },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label(context) {
                const idx = context.dataIndex;
                const rawName = labels[idx];
                const amount = formatCurrency(values[idx]);
                const pct = percentages[idx].toFixed(1);
                return ` ${rawName}: ${amount} (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }

  function renderIncomeExpenseChart(incomeVsExpenses, dom) {
    destroyChart('incomeExpense');

    const isAvailable = typeof window.Chart === 'function';
    const showChart = isAvailable && incomeVsExpenses.hasData;
    toggleChartVisibility(
      dom.wrap,
      dom.empty,
      showChart,
      isAvailable,
      'No Income or Expense Data',
      'Add transactions for this period to compare your income and expenses.'
    );

    if (!showChart) {
      return;
    }

    const isSingle = incomeVsExpenses.mode === 'single';

    const datasets = isSingle
      ? [
          {
            label: 'Amount (₹)',
            data: [incomeVsExpenses.incomeValue, incomeVsExpenses.expenseValue],
            backgroundColor: ['#059669', '#e11d48'],
            borderRadius: 8,
            maxBarThickness: 64,
          },
        ]
      : [
          {
            label: 'Income',
            data: incomeVsExpenses.incomeSeries,
            backgroundColor: '#059669',
            borderRadius: 6,
            maxBarThickness: 28,
          },
          {
            label: 'Expenses',
            data: incomeVsExpenses.expenseSeries,
            backgroundColor: '#e11d48',
            borderRadius: 6,
            maxBarThickness: 28,
          },
        ];

    chartInstances.incomeExpense = new window.Chart(dom.canvas, {
      type: 'bar',
      data: {
        labels: incomeVsExpenses.labels,
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: !isSingle,
            position: 'top',
            align: 'end',
            labels: {
              boxWidth: 12,
              boxHeight: 12,
              color: '#334155',
              font: {
                family: "'Inter', sans-serif",
                size: 12,
                weight: '500',
              },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label(context) {
                const prefix = isSingle ? context.label : context.dataset.label;
                return ` ${prefix}: ${formatCurrency(context.parsed.y)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              display: false,
            },
            ticks: {
              color: '#475569',
              font: { family: "'Inter', sans-serif", size: 12 },
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: {
              color: '#e2e8f0',
            },
            ticks: {
              color: '#475569',
              font: { family: "'Inter', sans-serif", size: 11 },
              callback: (value) => formatAxisRupees(value),
            },
          },
        },
      },
    });
  }

  function renderSpendingTrendChart(spendingTrend, dom) {
    destroyChart('trend');

    const isAvailable = typeof window.Chart === 'function';
    const showChart = isAvailable && spendingTrend.hasData;
    toggleChartVisibility(
      dom.wrap,
      dom.empty,
      showChart,
      isAvailable,
      'No Spending Trend Available',
      'Expense totals across recent months will appear here once expenses are recorded.'
    );

    if (!showChart) {
      return;
    }

    const seriesLabel =
      spendingTrend.category === 'all'
        ? 'Total Monthly Expenses'
        : `${spendingTrend.category} Expenses`;

    chartInstances.trend = new window.Chart(dom.canvas, {
      type: 'line',
      data: {
        labels: spendingTrend.labels,
        datasets: [
          {
            label: seriesLabel,
            data: spendingTrend.values,
            borderColor: '#4f46e5',
            backgroundColor: 'rgba(79, 70, 229, 0.12)',
            borderWidth: 2.5,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#4f46e5',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            fill: true,
            tension: 0.35,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              boxWidth: 12,
              boxHeight: 12,
              color: '#334155',
              font: {
                family: "'Inter', sans-serif",
                size: 12,
                weight: '500',
              },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label(context) {
                return ` ${seriesLabel}: ${formatCurrency(context.parsed.y)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              display: false,
            },
            ticks: {
              color: '#475569',
              font: { family: "'Inter', sans-serif", size: 12 },
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: {
              color: '#e2e8f0',
            },
            ticks: {
              color: '#475569',
              font: { family: "'Inter', sans-serif", size: 11 },
              callback: (value) => formatAxisRupees(value),
            },
          },
        },
      },
    });
  }

  function renderAllCharts(analyticsData, chartDomMap) {
    renderIncomeExpenseChart(analyticsData.incomeVsExpenses, chartDomMap.incomeExpense);
    renderCategoryExpenseChart(analyticsData.categoryBreakdown, chartDomMap.category);
    renderSpendingTrendChart(analyticsData.spendingTrend, chartDomMap.trend);
  }

  RupeeFlow.charts = {
    destroyChart,
    destroyAllCharts,
    renderCategoryExpenseChart,
    renderIncomeExpenseChart,
    renderSpendingTrendChart,
    renderAllCharts,
  };
})(window.RupeeFlow = window.RupeeFlow || {});
