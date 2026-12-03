
const DATA_URL =
  "https://raw.githubusercontent.com/luap-lasty3143/bank_marketing_analysis/main/data/bank%20marketing%20UCI.csv";

const formatNumber = (value) =>
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2
  }).format(value);

const average = (values) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const correlation = (x, y) => {
  const meanX = average(x);
  const meanY = average(y);

  let numerator = 0;
  let denominatorX = 0;
  let denominatorY = 0;

  for (let i = 0; i < x.length; i++) {
    numerator += (x[i] - meanX) * (y[i] - meanY);
    denominatorX += (x[i] - meanX) ** 2;
    denominatorY += (y[i] - meanY) ** 2;
  }

  const denominator = Math.sqrt(denominatorX * denominatorY);

  return denominator === 0 ? 0 : numerator / denominator;
};

function loadDashboard(rows) {
  const total = rows.length;
  const subscribers = rows.filter(row => row.y === "yes").length;
  const nonSubscribers = total - subscribers;
  const balances = rows.map(row => Number(row.balance));

  const meanBalance = average(balances);

  document.getElementById("totalCustomers").textContent =
    formatNumber(total);

  document.getElementById("totalSubscribers").textContent =
    formatNumber(subscribers);

  document.getElementById("subscriptionRate").textContent =
    ((subscribers / total) * 100).toFixed(2) + "%";

  document.getElementById("averageBalance").textContent =
    formatNumber(meanBalance);

  document.getElementById("dataStatus").textContent =
    "Dataset successfully loaded";

  // Subscription rate by occupation
  const jobs = [...new Set(rows.map(row => row.job))];

  const occupationRates = jobs.map(job => {
    const group = rows.filter(row => row.job === job);
    const yes = group.filter(row => row.y === "yes").length;

    return (yes / group.length) * 100;
  });

  new Chart(document.getElementById("occupationChart"), {
    type: "bar",
    data: {
      labels: jobs,
      datasets: [{
        label: "Subscription rate (%)",
        data: occupationRates,
        backgroundColor: "#38bdf8",
        borderRadius: 5
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            color: "#94a3b8",
            callback: value => value + "%"
          },
          grid: { color: "#26344b" }
        },
        x: {
          ticks: { color: "#94a3b8" },
          grid: { display: false }
        }
      }
    }
  });

  // Customer balance distribution
  const binSize = 500;
  const minBalance = Math.floor(Math.min(...balances) / binSize) * binSize;
  const maxBalance = Math.ceil(Math.max(...balances) / binSize) * binSize;

  const balanceLabels = [];
  const balanceCounts = [];

  for (let start = minBalance; start < maxBalance; start += binSize) {
    const count = balances.filter(
      value => value >= start && value < start + binSize
    ).length;

    balanceLabels.push(`${start} to ${start + binSize}`);
    balanceCounts.push(count);
  }

  new Chart(document.getElementById("balanceChart"), {
    type: "bar",
    data: {
      labels: balanceLabels,
      datasets: [{
        label: "Customers",
        data: balanceCounts,
        backgroundColor: "#34d399"
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          ticks: {
            color: "#94a3b8",
            maxTicksLimit: 8
          },
          grid: { display: false }
        },
        y: {
          beginAtZero: true,
          ticks: { color: "#94a3b8" },
          grid: { color: "#26344b" }
        }
      }
    }
  });

  // Subscription status
  new Chart(document.getElementById("subscriptionChart"), {
    type: "doughnut",
    data: {
      labels: ["Subscribed", "Not subscribed"],
      datasets: [{
        data: [subscribers, nonSubscribers],
        backgroundColor: ["#34d399", "#64748b"],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom",
          labels: { color: "#f1f5f9" }
        }
      }
    }
  });

  // Correlation matrix for numerical variables
  const numericColumns = [
    "age", "balance", "day", "duration", "campaign",
    "pdays", "previous"
  ];

  const matrix = numericColumns.map(column => {
    return rows.map(row => Number(row[column]));
  });

  const correlationValues = matrix.map((values, i) =>
    matrix.map((other, j) =>
      correlation(values, other)
    )
  );

  const table = document.createElement("table");

  table.innerHTML = `
    <thead>
      <tr>
        <th>Variable</th>
        ${numericColumns.map(name => `<th>${name}</th>`).join("")}
      </tr>
    </thead>
    <tbody>
      ${numericColumns.map((name, i) => `
        <tr>
          <th>${name}</th>
          ${correlationValues[i].map(value =>
            `<td>${value.toFixed(2)}</td>`
          ).join("")}
        </tr>
      `).join("")}
    </tbody>
  `;

  document.getElementById("correlationTable").replaceChildren(table);

  // Data-driven business insights
  const bestJobIndex = occupationRates.indexOf(
    Math.max(...occupationRates)
  );

  const bestJob = jobs[bestJobIndex];

  const insights = [
    `The dataset contains ${formatNumber(total)} customers.`,
    `${((subscribers / total) * 100).toFixed(2)}% of customers subscribed to the term deposit.`,
    `${bestJob} customers have the highest observed subscription rate at ${occupationRates[bestJobIndex].toFixed(2)}%.`,
    `The average customer account balance is ${formatNumber(meanBalance)}.`
  ];

  document.getElementById("businessInsights").innerHTML =
    insights.map(text =>
      `<div class="insight-item">${text}</div>`
    ).join("");
}

// Fetch and parse the actual dataset
fetch(DATA_URL)
  .then(response => {
    if (!response.ok) {
      throw new Error("Could not retrieve the CSV dataset.");
    }
    return response.text();
  })
  .then(csv => {
    Papa.parse(csv, {
      header: true,
      skipEmptyLines: true,
      delimiter: ";",
      transformHeader: header => header.trim(),
      complete: result => {
        if (!result.data.length || !result.meta.fields.includes("y")) {
          document.getElementById("dataStatus").textContent =
            "Dataset format error: check CSV headers and delimiter.";
          return;
        }

        const rows = result.data.filter(row =>
          row.job &&
          row.y &&
          Number.isFinite(Number(row.balance))
        );

        if (!rows.length) {
          document.getElementById("dataStatus").textContent =
            "No valid customer records found.";
          return;
        }

        try {
          loadDashboard(rows);
        } catch (error) {
          console.error(error);
          document.getElementById("dataStatus").textContent =
            "Dashboard calculation error. Check browser console.";
        }
      },
      error: error => {
        document.getElementById("dataStatus").textContent =
          "CSV parsing error: " + error.message;
      }
    });
  })
  .catch(error => {
    console.error(error);
    document.getElementById("dataStatus").textContent =
      "Could not load dataset. Check the CSV URL.";
  });
