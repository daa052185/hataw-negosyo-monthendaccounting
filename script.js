
"use strict";

const LOGO_URL =
  "https://daa052185.github.io/hataw-negosyo/logo.svg";

const STORAGE_KEY = "hataw-accounting-templates-v1";

const $ = id => document.getElementById(id);

const num = value => Number(value) || 0;

const money = value =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(num(value));

const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

function currentMonth() {
  const now = new Date();

  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}`;
}

function formatMonth(month) {
  return new Date(`${month}-01T12:00:00`)
    .toLocaleDateString("en-US", {
      month: "long",
      year: "numeric"
    });
}

function monthEnd() {
  const [year, month] = state.month.split("-").map(Number);
  return Date.UTC(year, month, 0);
}

function daysOverdue(dueDate) {
  const due = Date.parse(`${dueDate}T00:00:00Z`);

  if (!Number.isFinite(due)) return 0;

  return Math.max(
    0,
    Math.floor((monthEnd() - due) / 86400000)
  );
}

function agingBucket(date) {
  const days = daysOverdue(date);

  if (days === 0) return "Current";
  if (days <= 30) return "1–30 days";
  if (days <= 60) return "31–60 days";
  if (days <= 90) return "61–90 days";

  return "Over 90 days";
}

// FIELD HELPERS

const field = (
  key,
  label,
  type = "text",
  help = "",
  options = [],
  required = true
) => ({ key, label, type, help, options, required });

const cash = (key, label, help = "") =>
  field(key, label, "money", help);

const dateField = (key = "date", label = "Date") =>
  field(key, label, "date");

const reference = () =>
  field(
    "reference",
    "Document reference",
    "text",
    "Receipt, invoice or statement filename.",
    [],
    false
  );

const balance = row =>
  Math.max(0, num(row.amount) - num(row.paid));

// ACCOUNTING REPORT TEMPLATES

const templates = {

  sales: {
    title: "Monthly Sales Report",
    accounting: "Revenue Schedule",
    description: "How much did your business sell this month?",
    guide: "Use your POS or sales reports. Gross sales should exclude sales tax and tips and be before refunds and discounts. Do not count bank deposits again as sales.",

    fields: [
      field("source", "Sales source", "text",
        "Example: Square, Toast, online sales or cash sales."),
      cash("gross", "Gross sales"),
      cash("refunds", "Refunds"),
      cash("discounts", "Discounts"),
      cash("other", "Other business income"),
      cash("tax", "Sales tax collected"),
      cash("tips", "Employee tips collected"),
      reference()
    ],

    calculated: [
      ["Net sales", row =>
        num(row.gross) - num(row.refunds) - num(row.discounts)]
    ],

    totals: [
      ["Gross sales", row => num(row.gross)],
      ["Total refunds", row => num(row.refunds)],
      ["Total discounts", row => num(row.discounts)],
      ["Net sales", row =>
        num(row.gross) - num(row.refunds) - num(row.discounts)],
      ["Other business income", row => num(row.other)],
      ["Total reported revenue", row =>
        num(row.gross) - num(row.refunds) -
        num(row.discounts) + num(row.other)],
      ["Sales tax collected", row => num(row.tax)],
      ["Employee tips collected", row => num(row.tips)]
    ]
  },

  expenses: {
    title: "Monthly Expense Report",
    accounting: "Expense Detail Schedule",
    description: "What did your business spend money on?",
    guide: "Enter business purchases and operating expenses. Avoid entering the same purchase from both a receipt and a bank statement. Flag uncertain expenses for your CPA.",

    fields: [
      dateField(),
      field("vendor", "Vendor or store"),
      field("description", "What did you purchase?"),
      field("category", "Suggested expense category", "select",
        "Choose Other / Ask CPA if unsure.", [
          "Food and ingredients",
          "Packaging and supplies",
          "Rent",
          "Utilities",
          "Insurance",
          "Advertising",
          "Office supplies",
          "Software and subscriptions",
          "Repairs and maintenance",
          "Professional fees",
          "Bank and processing fees",
          "Other / Ask CPA"
        ]),
      cash("amount", "Purchase amount"),
      field("payment", "Payment method", "select", "", [
        "Cash",
        "Bank account",
        "Credit card",
        "Unpaid invoice",
        "Paid personally",
        "Other"
      ]),
      reference()
    ],

    totals: [
      ["Total recorded expenses", row => num(row.amount)]
    ]
  },

  payroll: {
    title: "Employee Payroll Report",
    accounting: "Payroll Summary",
    description: "How much did you pay your employees?",
    guide: "Copy figures from your payroll provider. Gross wages must include overtime but exclude separately reported tips. Employee withholding is not an additional employer expense.",

    fields: [
      dateField("date", "Payroll payment date"),
      field("period", "Payroll period"),
      cash("wages", "Gross wages excluding tips"),
      cash("overtime", "Overtime included in gross wages"),
      cash("tips", "Employee tips reported"),
      cash("withholding", "Employee taxes withheld"),
      cash("employerTax", "Employer payroll taxes"),
      cash("benefits", "Employer-paid benefits"),
      cash("netPay", "Net payroll paid"),
      reference()
    ],

    totals: [
      ["Total gross wages", row => num(row.wages)],
      ["Overtime included in wages", row => num(row.overtime)],
      ["Employee tips reported", row => num(row.tips)],
      ["Employee taxes withheld", row => num(row.withholding)],
      ["Employer payroll taxes", row => num(row.employerTax)],
      ["Net payroll paid", row => num(row.netPay)],
      ["Estimated employer payroll cost", row =>
        num(row.wages) + num(row.employerTax) + num(row.benefits)]
    ]
  },

  payable: {
    title: "Unpaid Vendor Bills",
    accounting: "Accounts Payable Aging Schedule",
    description: "Who does your business still owe money to?",
    guide: "Include all vendor bills outstanding at month-end, even if received in earlier months. Enter payments made through the selected month-end date only.",

    fields: [
      field("vendor", "Vendor name"),
      field("invoice", "Invoice number"),
      dateField("date", "Invoice date"),
      dateField("due", "Due date"),
      cash("amount", "Original invoice amount"),
      cash("paid", "Amount paid by month-end"),
      reference()
    ],

    calculated: [
      ["Outstanding balance", balance],
      ["Days overdue", row => daysOverdue(row.due), "number"],
      ["Aging category", row => agingBucket(row.due), "text"]
    ],

    totals: [
      ["Total outstanding bills", balance]
    ],

    aging: true
  },

  receivable: {
    title: "Outstanding Customer Payments",
    accounting: "Accounts Receivable Aging Schedule",
    description: "Who still owes money to your business?",
    guide: "Include unpaid customer invoices as of the selected month-end date. Enter payments received through that date only.",

    fields: [
      field("customer", "Customer name"),
      field("invoice", "Invoice number"),
      dateField("date", "Invoice date"),
      dateField("due", "Due date"),
      cash("amount", "Original invoice amount"),
      cash("paid", "Amount received by month-end"),
      reference()
    ],

    calculated: [
      ["Outstanding balance", balance],
      ["Days overdue", row => daysOverdue(row.due), "number"],
      ["Aging category", row => agingBucket(row.due), "text"]
    ],

    totals: [
      ["Total outstanding customer payments", balance]
    ],

    aging: true
  },

  banking: {
    title: "Bank & Credit Card Summary",
    accounting: "Cash and Credit Card Balance Schedule",
    description: "What balances appear on your statements?",
    guide: "Use actual month-end statements. Enter account nicknames instead of account numbers. This report does not perform a formal bank reconciliation.",

    fields: [
      field("account", "Account nickname"),
      field("type", "Account type", "select", "", [
        "Checking",
        "Savings",
        "Credit card",
        "Cash on hand",
        "Merchant processor"
      ]),
      dateField("date", "Statement ending date"),
      field("opening", "Beginning balance", "signed"),
      field("ending", "Ending balance", "signed",
        "For credit cards, enter amounts owed as positive."),
      field("status", "Statement status", "select", "", [
        "Statement collected",
        "Reconciled in accounting software",
        "Needs CPA review",
        "Statement missing"
      ]),
      reference()
    ],

    totals: [
      ["Reported cash and bank balances", row =>
        ["Checking", "Savings", "Cash on hand"].includes(row.type)
          ? num(row.ending) : 0],
      ["Reported credit card balances", row =>
        row.type === "Credit card" ? num(row.ending) : 0],
      ["Reported merchant processor balances", row =>
        row.type === "Merchant processor" ? num(row.ending) : 0]
    ]
  },

  inventory: {
    title: "Monthly Inventory Report",
    accounting: "Inventory Valuation Schedule",
    description: "What products or supplies remain in stock?",
    guide: "Count inventory at month-end. Use purchase cost rather than retail selling price. Your CPA will review the appropriate inventory valuation method.",

    fields: [
      field("item", "Inventory item"),
      field("category", "Category"),
      field("unit", "Unit of measurement", "text",
        "Example: pounds, bags, boxes or pieces."),
      field("quantity", "Quantity remaining", "quantity"),
      cash("cost", "Cost per unit"),
      reference()
    ],

    calculated: [
      ["Estimated inventory value", row =>
        num(row.quantity) * num(row.cost)]
    ],

    totals: [
      ["Total estimated inventory value", row =>
        num(row.quantity) * num(row.cost)]
    ]
  },

  equipment: {
    title: "Equipment Purchase Report",
    accounting: "Fixed Asset Additions Schedule",
    description: "What equipment or major improvements did you buy?",
    guide: "List equipment, furniture and major improvements. Your CPA determines whether each purchase is expensed, capitalized or depreciated.",

    fields: [
      dateField("date", "Purchase date"),
      field("vendor", "Vendor"),
      field("item", "Equipment description"),
      cash("amount", "Total purchase cost"),
      field("method", "Purchase method", "select", "", [
        "Paid in full",
        "Financed",
        "Leased",
        "Paid personally",
        "Other"
      ]),
      reference()
    ],

    totals: [
      ["Total equipment purchase cost", row => num(row.amount)]
    ]
  },

  owners: {
    title: "Owner Contributions & Withdrawals",
    accounting: "Owner's Equity Activity Schedule",
    description: "What money did you put into or take out of the business?",
    guide: "Record transfers between owners and the business. Owner withdrawals are not automatically expenses. Your CPA determines the correct equity, loan or compensation treatment.",

    fields: [
      dateField(),
      field("owner", "Owner name"),
      field("type", "Transaction type", "select", "", [
        "Owner contribution",
        "Owner withdrawal",
        "Business expense paid personally",
        "Personal expense paid by business",
        "Other / Ask CPA"
      ]),
      field("description", "Reason or description"),
      cash("amount", "Transaction amount"),
      reference()
    ],

    totals: [
      ["Owner contributions", row =>
        row.type === "Owner contribution" ? num(row.amount) : 0],
      ["Owner withdrawals", row =>
        row.type === "Owner withdrawal" ? num(row.amount) : 0],
      ["Business expenses paid personally", row =>
        row.type === "Business expense paid personally"
          ? num(row.amount) : 0],
      ["Personal expenses paid by business", row =>
        row.type === "Personal expense paid by business"
          ? num(row.amount) : 0]
    ]
  },

  loans: {
    title: "Business Loan Report",
    accounting: "Debt and Loan Activity Schedule",
    description: "How much did you borrow or repay?",
    guide: "Use lender statements. Enter one monthly summary per loan. Loan principal is generally not an operating expense. Separate principal, interest and fees.",

    fields: [
      field("lender", "Lender or loan nickname"),
      cash("opening", "Beginning loan balance"),
      cash("borrowed", "New loan proceeds"),
      cash("principal", "Principal repaid"),
      cash("interest", "Interest paid"),
      cash("fees", "Loan fees paid"),
      cash("ending", "Ending loan balance"),
      reference()
    ],

    totals: [
      ["New loan proceeds", row => num(row.borrowed)],
      ["Principal repaid", row => num(row.principal)],
      ["Interest paid", row => num(row.interest)],
      ["Fees paid", row => num(row.fees)],
      ["Total ending loan balances", row => num(row.ending)]
    ]
  },

  salesTax: {
    title: "Nevada Sales Tax Report",
    accounting: "Sales and Use Tax Summary",
    description: "Organize your sales tax information for your CPA.",
    guide: "Use your POS tax reports and filing confirmations. Nevada tax rates and filing frequencies depend on your circumstances. This worksheet records information; it does not calculate your final tax liability.",

    fields: [
      field("location", "Business location or tax jurisdiction"),
      field("period", "Tax reporting period"),
      cash("gross", "Total sales before sales tax"),
      cash("exempt", "Exempt or non-taxable sales"),
      cash("taxable", "Taxable sales per POS records"),
      cash("collected", "Sales tax collected"),
      cash("useTax", "Use tax identified, if known"),
      cash("paid", "Tax payments made"),
      field("status", "Filing status", "select", "", [
        "Not reviewed",
        "Ready for CPA",
        "Filed",
        "Filed and paid",
        "Not applicable"
      ]),
      reference()
    ],

    totals: [
      ["Total taxable sales", row => num(row.taxable)],
      ["Sales tax collected", row => num(row.collected)],
      ["Reported use tax", row => num(row.useTax)],
      ["Recorded tax payments", row => num(row.paid)]
    ]
  },

  payrollTax: {
    title: "Nevada Payroll Tax Report",
    accounting: "Payroll Tax Summary",
    description: "Prepare payroll tax information for professional review.",
    guide: "Nevada Modified Business Tax and unemployment reporting are generally quarterly. Use actual payroll and tax records. Do not treat this worksheet as a tax return or tax calculation.",

    fields: [
      field("period", "Payroll tax reporting period"),
      field("type", "Tax type", "select", "", [
        "Nevada Modified Business Tax",
        "Nevada Unemployment Insurance",
        "Federal Payroll Taxes",
        "Other Payroll Tax"
      ]),
      cash("wages", "Reported gross wages"),
      cash("taxable", "Taxable wages, if known"),
      cash("health", "Employer health benefits, if applicable"),
      cash("withheld", "Employee tax withheld, if applicable"),
      cash("employer", "Employer tax per payroll report"),
      cash("paid", "Tax payments made"),
      field("status", "Filing status", "select", "", [
        "Not reviewed",
        "Ready for CPA",
        "Filed",
        "Filed and paid",
        "Not applicable"
      ]),
      reference()
    ],

    totals: [
      ["Recorded payroll tax payments", row => num(row.paid)]
    ]
  },

  questions: {
    title: "CPA Questions & Missing Documents",
    accounting: "Open Items and Supporting Documentation Schedule",
    description: "What do you need your accountant to review?",
    guide: "Use this report for missing receipts, unusual transactions, business changes, accounting questions and documents you still need to provide.",

    fields: [
      dateField(),
      field("topic", "Topic or document"),
      field("description", "Question or explanation", "textarea"),
      field("status", "Status", "select", "", [
        "Needs CPA review",
        "Missing document",
        "Document available",
        "Resolved"
      ]),
      reference()
    ],

    totals: []
  }
};

// DATA STORAGE

function emptyState() {
  return {
    version: 1,
    business: "",
    preparedBy: "",
    month: currentMonth(),
    periods: {}
  };
}

function validState(data) {
  if (!data || data.version !== 1) return false;

  if (typeof data.business !== "string" ||
      typeof data.preparedBy !== "string") return false;

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(data.month)) {
    return false;
  }

  if (!data.periods ||
      typeof data.periods !== "object" ||
      Array.isArray(data.periods)) return false;

  for (const [month, period] of Object.entries(data.periods)) {

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return false;
    }

    if (!period || typeof period !== "object" ||
        Array.isArray(period)) return false;

    for (const [key, report] of Object.entries(period)) {

      if (!Object.hasOwn(templates, key)) return false;

      if (!report || !Array.isArray(report.rows)) return false;

      if (typeof report.notes !== "string" ||
          typeof report.documents !== "string" ||
          typeof report.noActivity !== "boolean") return false;

      if (report.noActivity && report.rows.length) return false;

      for (const row of report.rows) {

        if (!row || typeof row !== "object") return false;

        for (const f of templates[key].fields) {

          const value = row[f.key];

          if (["money", "quantity", "signed"].includes(f.type)) {

            if (typeof value !== "number" ||
                !Number.isFinite(value)) return false;

            if (f.type !== "signed" && value < 0) return false;

          } else {

            if (typeof value !== "string") return false;

            if (f.required && !value.trim()) return false;

            if (f.type === "select" &&
                !f.options.includes(value)) return false;

            if (f.type === "date" &&
                !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
          }
        }

        if (validateRecord(key, row, month)) return false;
      }
    }
  }

  return true;
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return validState(saved) ? saved : emptyState();
  } catch {
    return emptyState();
  }
}

let state = load();
let activeReport = null;
let editIndex = null;

function getReport(key) {

  if (!state.periods[state.month]) {
    state.periods[state.month] = {};
  }

  if (!state.periods[state.month][key]) {
    state.periods[state.month][key] = {
      rows: [],
      notes: "",
      documents: "",
      noActivity: false
    };
  }

  return state.periods[state.month][key];
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $("saveStatus").textContent = "Saved automatically on this device.";
  } catch {
    $("saveStatus").textContent =
      "Unable to save locally. Download a backup.";
  }
}

// TEMPLATE DIRECTORY

function renderDirectory() {

  const search = $("searchInput").value.toLowerCase().trim();

  $("templateGrid").replaceChildren();

  Object.entries(templates).forEach(([key, template], index) => {

    const searchable = [
      template.title,
      template.accounting,
      template.description
    ].join(" ").toLowerCase();

    if (!searchable.includes(search)) return;

    const data = getReport(key);

    const card = document.createElement("article");
    card.className = "template-card";

    card.innerHTML = `
      <div class="template-number">
        ${String(index + 1).padStart(2, "0")}
      </div>

      <h3>${esc(template.title)}</h3>

      <p class="accounting-title">
        (${esc(template.accounting)})
      </p>

      <p class="template-description">
        ${esc(template.description)}
      </p>

      <p class="record-count">
        ${data.noActivity
          ? "No activity reported"
          : `${data.rows.length} record(s) entered`}
      </p>
    `;

    const button = document.createElement("button");

    button.className = "secondary";
    button.textContent = "Open Report Template";

    button.addEventListener("click", () => openReport(key));

    card.append(button);
    $("templateGrid").append(card);
  });

  if (!$("templateGrid").children.length) {
    $("templateGrid").textContent = "No matching report templates.";
  }
}

$("searchInput").addEventListener("input", renderDirectory);

// REPORT EDITOR

function openReport(key) {

  activeReport = key;
  editIndex = null;

  $("directory").hidden = true;
  $("editor").hidden = false;

  const template = templates[key];
  const data = getReport(key);

  $("reportTitle").textContent = template.title;

  $("accountingTitle").textContent =
    `(${template.accounting})`;

  $("reportGuide").textContent = template.guide;

  $("cpaNotes").value = data.notes;
  $("documentNotes").value = data.documents;
  $("noActivity").checked = data.noActivity;

  renderFields();
  renderRecords();

  $("editor").scrollIntoView({ behavior: "smooth" });
}

function renderFields(values = {}) {

  $("formFields").replaceChildren();

  templates[activeReport].fields.forEach(f => {

    const label = document.createElement("label");
    label.textContent = f.label;

    let input;

    if (f.type === "select") {

      input = document.createElement("select");

      f.options.forEach(option => {
        const item = document.createElement("option");
        item.value = option;
        item.textContent = option;
        input.append(item);
      });

    } else if (f.type === "textarea") {

      input = document.createElement("textarea");
      input.rows = 3;

    } else {

      input = document.createElement("input");

      if (["money", "quantity", "signed"].includes(f.type)) {

        input.type = "number";
        input.step = f.type === "quantity" ? "0.001" : "0.01";

        if (f.type !== "signed") input.min = "0";

        input.value = "0";

      } else {

        input.type = f.type;

        if (f.type === "date") {
          input.value = `${state.month}-01`;
        }
      }
    }

    input.name = f.key;
    input.required = f.required;

    if (values[f.key] !== undefined) {
      input.value = values[f.key];
    }

    label.append(input);

    if (f.help) {
      const help = document.createElement("small");
      help.className = "field-help";
      help.textContent = f.help;
      label.append(help);
    }

    $("formFields").append(label);
  });

  $("submitRecord").textContent =
    editIndex === null ? "Add Record" : "Save Changes";

  $("cancelEdit").hidden = editIndex === null;
}

function validateRecord(key, row, month = state.month) {

  if (key === "payable" || key === "receivable") {

    if (num(row.paid) > num(row.amount)) {
      return "Payments cannot exceed the original invoice amount.";
    }

    if (row.due < row.date) {
      return "The due date cannot be earlier than the invoice date.";
    }

    const [year, m] = month.split("-").map(Number);
    const end = Date.UTC(year, m, 0);

    if (Date.parse(`${row.date}T00:00:00Z`) > end) {
      return "The invoice date is after the selected reporting month.";
    }
  }

  if (key === "payroll" &&
      num(row.overtime) > num(row.wages)) {
    return "Overtime included in wages cannot exceed gross wages.";
  }

  if (key === "salesTax" &&
      num(row.taxable) + num(row.exempt) > num(row.gross) + 0.01) {
    return "Taxable and exempt sales exceed total reported sales.";
  }

  return "";
}

$("reportForm").addEventListener("submit", event => {

  event.preventDefault();

  if (!activeReport) return;

  const formData = new FormData(event.target);
  const row = {};

  templates[activeReport].fields.forEach(f => {

    const value = formData.get(f.key);

    row[f.key] =
      ["money", "quantity", "signed"].includes(f.type)
        ? Number(value)
        : String(value ?? "").trim();
  });

  for (const f of templates[activeReport].fields) {

    const value = row[f.key];

    if (["money", "quantity", "signed"].includes(f.type)) {

      if (!Number.isFinite(value)) {
        alert(`Enter a valid number for ${f.label}.`);
        return;
      }

    } else if (f.required && !value) {

      alert(`Please complete ${f.label}.`);
      return;
    }
  }

  const error = validateRecord(activeReport, row);

  if (error) {
    alert(error);
    return;
  }

  const data = getReport(activeReport);

  if (editIndex === null) {
    data.rows.push(row);
  } else {
    data.rows[editIndex] = row;
  }

  data.noActivity = false;
  $("noActivity").checked = false;

  editIndex = null;

  save();
  renderFields();
  renderRecords();
});

$("cancelEdit").addEventListener("click", () => {
  editIndex = null;
  renderFields();
});

// TABLES AND CALCULATIONS

function displayValue(f, value) {

  if (f.type === "money" || f.type === "signed") {
    return money(value);
  }

  return String(value ?? "");
}

function calculatedValue(calculation, row) {

  const value = calculation[1](row);
  const type = calculation[2] || "money";

  return type === "money" ? money(value) : value;
}

function tableHTML(key, actions = false) {

  const template = templates[key];
  const data = getReport(key);
  const calculated = template.calculated || [];

  const headers = [
    ...template.fields.map(f => f.label),
    ...calculated.map(c => c[0])
  ];

  if (actions) headers.push("Actions");

  const rows = data.rows.map((row, index) => `

    <tr>

      ${template.fields.map(f =>
        `<td>${esc(displayValue(f, row[f.key]))}</td>`
      ).join("")}

      ${calculated.map(c =>
        `<td>${esc(calculatedValue(c, row))}</td>`
      ).join("")}

      ${actions ? `
        <td>
          <button class="secondary" data-edit="${index}">
            Edit
          </button>

          <button class="danger" data-delete="${index}">
            Delete
          </button>
        </td>
      ` : ""}

    </tr>

  `).join("");

  return `
    <thead>
      <tr>
        ${headers.map(h => `<th scope="col">${esc(h)}</th>`).join("")}
      </tr>
    </thead>

    <tbody>
      ${rows || `
        <tr>
          <td colspan="${headers.length}">
            ${data.noActivity
              ? "No activity reported for this month."
              : "No records entered."}
          </td>
        </tr>
      `}
    </tbody>
  `;
}

function totalsFor(key) {

  const data = getReport(key);
  const template = templates[key];

  const totals = template.totals.map(([label, calculation]) => [
    label,
    data.rows.reduce((sum, row) => sum + calculation(row), 0)
  ]);

  if (template.aging) {

    const buckets = [
      "Current",
      "1–30 days",
      "31–60 days",
      "61–90 days",
      "Over 90 days"
    ];

    buckets.forEach(bucket => {

      const total = data.rows.reduce((sum, row) => {

        return sum + (
          agingBucket(row.due) === bucket ? balance(row) : 0
        );

      }, 0);

      totals.push([bucket, total]);
    });
  }

  return totals;
}

function totalsHTML(key) {

  return totalsFor(key).map(([label, value]) => `
    <div class="total-line">
      <span>${esc(label)}</span>
      <strong>${money(value)}</strong>
    </div>
  `).join("");
}

function renderRecords() {

  const key = activeReport;

  $("recordsTable").innerHTML = tableHTML(key, true);
  $("reportTotals").innerHTML = totalsHTML(key);
  $("reportTotals").hidden = totalsFor(key).length === 0;

  $("recordsTable").querySelectorAll("[data-edit]")
    .forEach(button => {

      button.addEventListener("click", () => {

        editIndex = Number(button.dataset.edit);

        renderFields(getReport(key).rows[editIndex]);

        $("reportForm").scrollIntoView({ behavior: "smooth" });
      });
    });

  $("recordsTable").querySelectorAll("[data-delete]")
    .forEach(button => {

      button.addEventListener("click", () => {

        if (!confirm("Delete this record?")) return;

        getReport(key).rows.splice(
          Number(button.dataset.delete), 1
        );

        editIndex = null;

        save();
        renderFields();
        renderRecords();
      });
    });
}

// REPORT NOTES

$("cpaNotes").addEventListener("input", event => {
  getReport(activeReport).notes = event.target.value;
  save();
});

$("documentNotes").addEventListener("input", event => {
  getReport(activeReport).documents = event.target.value;
  save();
});

$("noActivity").addEventListener("change", event => {

  const data = getReport(activeReport);

  if (event.target.checked && data.rows.length) {
    alert("Remove existing records before marking no activity.");
    event.target.checked = false;
    return;
  }

  data.noActivity = event.target.checked;

  save();
  renderRecords();
});

$("clearReport").addEventListener("click", () => {

  if (!confirm("Clear this report for the selected month?")) return;

  delete state.periods[state.month][activeReport];

  save();
  openReport(activeReport);
});

$("backButton").addEventListener("click", () => {

  activeReport = null;
  editIndex = null;

  $("editor").hidden = true;
  $("directory").hidden = false;

  renderDirectory();

  $("directory").scrollIntoView({ behavior: "smooth" });
});

// PRINTABLE REPORT GENERATOR

function reportHeader(title) {

  return `
    <div class="print-header">

      <img src="${LOGO_URL}"
           class="print-logo"
           alt="Official Hataw Negosyo Logo">

      <h1>HATAW NEGOSYO</h1>

      <p>Aquino Business Solutions</p>
      <p>Month End Accounting Hustle</p>

      <h2>${esc(title)}</h2>

      <p><strong>Business:</strong>
        ${esc(state.business || "Not provided")}</p>

      <p><strong>Reporting period:</strong>
        ${esc(formatMonth(state.month))}</p>

      <p><strong>Prepared by:</strong>
        ${esc(state.preparedBy || "Not provided")}</p>

      <p><strong>Date prepared:</strong>
        ${esc(new Date().toLocaleDateString("en-US"))}</p>

    </div>
  `;
}

function reportSection(key) {

  const template = templates[key];
  const data = getReport(key);

  return `
    <section class="print-section">

      <h2>${esc(template.title)}</h2>

      <p class="accounting-title">
        (${esc(template.accounting)})
      </p>

      <table>${tableHTML(key)}</table>

      ${totalsHTML(key)}

      <h3>Supporting documents</h3>

      <p class="print-note">
        ${esc(data.documents || "None listed.")}
      </p>

      <h3>Notes for CPA</h3>

      <p class="print-note">
        ${esc(data.notes || "None provided.")}
      </p>

      <p class="print-disclaimer">
        Owner-prepared supporting schedule.
        Unaudited and subject to CPA review.
        Supporting documents must be provided separately.
      </p>

    </section>
  `;
}

function checkBusiness() {

  if (!state.business.trim()) {
    alert("Please enter your business name first.");
    $("businessName").focus();
    return false;
  }

  return true;
}

async function printDocument(html) {

  $("printArea").innerHTML = html;

  const image = $("printArea").querySelector("img");

  if (image && image.decode) {
    try {
      await Promise.race([
        image.decode(),
        new Promise(resolve => setTimeout(resolve, 2500))
      ]);
    } catch {
      // The report remains usable if the logo cannot load.
    }
  }

  window.print();
}

$("printReport").addEventListener("click", () => {

  if (!checkBusiness()) return;

  printDocument(
    reportHeader("Monthly Accounting Report") +
    reportSection(activeReport)
  );
});

$("printAll").addEventListener("click", () => {

  if (!checkBusiness()) return;

  const included = Object.keys(templates).filter(key => {

    const data = getReport(key);

    return data.rows.length ||
      data.notes.trim() ||
      data.documents.trim() ||
      data.noActivity;
  });

  if (!included.length) {
    alert("Complete at least one report before generating your package.");
    return;
  }

  const omitted = Object.keys(templates)
    .filter(key => !included.includes(key));

  const summary = `
    <h2>Monthly Report Index</h2>

    <p>This package contains the following owner-prepared worksheets:</p>

    <ol>
      ${included.map(key => `
        <li>
          ${esc(templates[key].title)}
          (${esc(templates[key].accounting)})
        </li>
      `).join("")}
    </ol>

    <h3>Templates not completed</h3>

    <p>
      ${omitted.length
        ? omitted.map(key => esc(templates[key].title)).join("; ")
        : "None"}
    </p>

    <p>
      An omitted report is not automatically inapplicable.
      Confirm required records with your CPA.
    </p>

    <p>
      These schedules may contain overlapping amounts.
      Do not combine their totals into a formal profit
      and loss statement.
    </p>
  `;

  printDocument(
    reportHeader("Monthly CPA Report Package") +
    summary +
    included.map(reportSection).join("")
  );
});

// CSV DOWNLOADS

function csvCell(value) {

  let text = String(value ?? "");

  // Reduce spreadsheet formula-injection risk.
  if (typeof value === "string" &&
      /^[\s]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function download(filename, content, type) {

  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("downloadCSV").addEventListener("click", () => {

  if (!checkBusiness()) return;

  const key = activeReport;
  const template = templates[key];
  const data = getReport(key);
  const calculated = template.calculated || [];

  const rows = [
    ["Business", state.business],
    ["Reporting month", state.month],
    ["Prepared by", state.preparedBy],
    ["Report", template.title],
    ["Accounting terminology", template.accounting],
    ["No activity", data.noActivity ? "Yes" : "No"],
    [],
    [
      ...template.fields.map(f => f.label),
      ...calculated.map(c => c[0])
    ],
    ...data.rows.map(row => [
      ...template.fields.map(f => row[f.key]),
      ...calculated.map(c => c[1](row))
    ]),
    [],
    ["Report totals"],
    ...totalsFor(key).map(([label, value]) => [
      label,
      Math.round(value * 100) / 100
    ]),
    [],
    ["Supporting documents", data.documents],
    ["CPA notes", data.notes],
    ["Owner-prepared. Subject to CPA review."]
  ];

  const csv = rows.map(row =>
    row.map(csvCell).join(",")
  ).join("\r\n");

  download(
    `hataw-${key}-${state.month}.csv`,
    "\uFEFF" + csv,
    "text/csv;charset=utf-8"
  );
});

// BACKUP AND RESTORE

$("backupData").addEventListener("click", () => {

  download(
    `hataw-accounting-backup-${currentMonth()}.json`,
    JSON.stringify(state, null, 2),
    "application/json"
  );
});

$("restoreData").addEventListener("click", () => {
  $("restoreFile").click();
});

$("restoreFile").addEventListener("change", async event => {

  const file = event.target.files[0];

  if (!file) return;

  try {

    if (file.size > 10 * 1024 * 1024) {
      throw new Error("File too large");
    }

    const restored = JSON.parse(await file.text());

    if (!validState(restored)) {
      throw new Error("Invalid backup");
    }

    if (!confirm("Replace your existing local data with this backup?")) {
      return;
    }

    state = restored;

    save();
    initializeBusiness();

    activeReport = null;
    editIndex = null;

    $("editor").hidden = true;
    $("directory").hidden = false;

    renderDirectory();

    alert("Backup restored successfully.");

  } catch {

    alert("Unable to restore this file. Select a valid Hataw accounting backup.");

  } finally {

    event.target.value = "";
  }
});

// BUSINESS INFORMATION

function initializeBusiness() {

  $("businessName").value = state.business;
  $("preparedBy").value = state.preparedBy;
  $("reportMonth").value = state.month;
}

$("businessName").addEventListener("input", event => {

  state.business = event.target.value;
  save();
});

$("preparedBy").addEventListener("input", event => {

  state.preparedBy = event.target.value;
  save();
});

$("reportMonth").addEventListener("change", event => {

  const month = event.target.value;

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    event.target.value = state.month;
    return;
  }

  state.month = month;
  editIndex = null;

  save();

  if (activeReport) {
    openReport(activeReport);
  } else {
    renderDirectory();
  }
});

// START APPLICATION

initializeBusiness();
renderDirectory();
