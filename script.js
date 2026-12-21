
document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const STORAGE_KEY = "geprek_history";
  const COUNTER_KEY = "geprek_counter";

  const menuData = [
    {
      category: "Ayam Geprek",
      items: [
        { id: "Ayam-Geprek", name: "Ayam Geprek + Es Teh", price: 14000 },
        { id: "Ayam-Bakar", name: "Ayam Bakar", price: 16000 },
        { id: "Cumi-Goreng", name: "Cumi Goreng", price: 17000 },
        { id: "Nasi-Bakar-Cumiasin", name: "Nasi Bakar Cumi Asin", price: 14000 },
        { id: "Udang Goreng", name: "Udang Goreng", price: 17000 }
      ]
    },
    {
      category: "Minuman",
      items: [
        { id: "es-jeruk", name: "Es Jeruk", price: 7000 },
        { id: "susu-coklat", name: "Susu Coklat Dingin", price: 8000 },
        { id: "teh-hangat", name: "Teh Hangat", price: 4000 }
      ]
    },
    {
      category: "Tambahan",
      items: [
        { id: "nasi-putih", name: "Nasi Putih", price: 5000 },
        { id: "extra-sambal", name: "Extra Sambal", price: 3000 },
      ]
    }
  ];

  let cart = {};
  let history = loadHistory();
  let orderCounter = loadCounter();

  function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(value);
  }

  function loadHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved.filter(isValidTransaction) : [];
    } catch (error) {
      console.error("Data transaksi tidak bisa dibaca:", error);
      return [];
    }
  }

  function loadCounter() {
    const stored = Number.parseInt(localStorage.getItem(COUNTER_KEY) || "1", 10);

    const highest = history.reduce((max, tx) => {
      const match = String(tx.orderNo || "").match(/(\d+)$/);
      return Math.max(max, match ? Number(match[1]) + 1 : 1);
    }, 1);

    return Number.isFinite(stored) && stored >= highest ? stored : highest;
  }

  function isValidTransaction(tx) {
    return tx && typeof tx === "object" &&
      typeof tx.orderNo === "string" &&
      typeof tx.total === "number" && Number.isFinite(tx.total) &&
      Array.isArray(tx.items) &&
      ["Tunai", "Non Tunai", "QRIS", "E-wallet"].includes(tx.paymentMethod);
  }

  function persistData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
      localStorage.setItem(COUNTER_KEY, String(orderCounter));
      return true;
    } catch (error) {
      console.error("Gagal menyimpan data:", error);
      showToast("Data gagal disimpan. Periksa ruang penyimpanan browser.");
      return false;
    }
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.style.display = "block";

    window.clearTimeout(showToast.timer);

    showToast.timer = window.setTimeout(() => {
      toast.style.display = "none";
    }, 3000);
  }

  function renderMenu() {
    const container = document.getElementById("menuContainer");

    container.innerHTML = menuData.map(group => `
      <div class="menu-group">
        <h3>${escapeHtml(group.category)}</h3>
        <div class="menu-grid">
          ${group.items.map(item => `
            <article class="menu-card">
              <h4>${escapeHtml(item.name)}</h4>
              <p class="description">${escapeHtml(group.category)}</p>
              <div class="menu-bottom">
                <span class="price">${rupiah(item.price)}</span>
                <button class="add-btn" type="button" data-add="${item.id}">+ Tambah</button>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    `).join("");

    container.addEventListener("click", event => {
      const button = event.target.closest("[data-add]");
      if (!button) return;

      changeQuantity(button.dataset.add, 1);
    });
  }

  function findMenuItem(id) {
    for (const group of menuData) {
      const found = group.items.find(item => item.id === id);
      if (found) return found;
    }

    return null;
  }

  function changeQuantity(id, delta) {
    const item = findMenuItem(id);
    if (!item) return;

    const next = (cart[id] || 0) + delta;

    if (next <= 0) {
      delete cart[id];
    } else {
      cart[id] = next;
    }

    renderCart();
  }

  function getCartTotal() {
    return Object.entries(cart).reduce((total, [id, quantity]) => {
      const item = findMenuItem(id);
      return total + (item ? item.price * quantity : 0);
    }, 0);
  }

  function renderCart() {
    const container = document.getElementById("cartItems");

    const entries = Object.entries(cart).filter(
      ([id, qty]) => findMenuItem(id) && qty > 0
    );

    if (entries.length === 0) {
      container.innerHTML = '<div class="cart-empty">Keranjang masih kosong.<br>Pilih menu untuk memulai transaksi.</div>';
    } else {
      container.innerHTML = entries.map(([id, quantity]) => {
        const item = findMenuItem(id);

        return `
          <div class="cart-row">
            <div>
              <div class="cart-name">${escapeHtml(item.name)}</div>
              <div class="cart-line-price">${rupiah(item.price)} × ${quantity} = ${rupiah(item.price * quantity)}</div>
            </div>
            <div class="cart-controls">
              <button type="button" class="qty-btn" data-change="${id}" data-delta="-1" aria-label="Kurangi ${escapeHtml(item.name)}">−</button>
              <span class="qty-num">${quantity}</span>
              <button type="button" class="qty-btn" data-change="${id}" data-delta="1" aria-label="Tambah ${escapeHtml(item.name)}">+</button>
            </div>
          </div>
        `;
      }).join("");
    }

    document.getElementById("cartTotal").textContent = rupiah(getCartTotal());
  }

  document.getElementById("cartItems").addEventListener("click", event => {
    const button = event.target.closest("[data-change]");
    if (!button) return;

    changeQuantity(button.dataset.change, Number(button.dataset.delta));
  });

  function formatDateTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function localDateString(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function renderFinance() {
    const selectedDate = document.getElementById("reportDate").value;

    const filtered = history
      .filter(tx => !selectedDate || localDateString(tx.completedAt) === selectedDate)
      .slice()
      .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

    const total = filtered.reduce((sum, tx) => sum + tx.total, 0);

    const cashIncome = filtered.reduce((sum, tx) =>
      sum + (tx.paymentMethod === "Tunai" ? tx.total : 0), 0);

    const nonCashIncome = filtered.reduce((sum, tx) =>
      sum + (["Non Tunai", "QRIS", "E-wallet"].includes(tx.paymentMethod)
        ? tx.total : 0), 0);

    document.getElementById("totalIncome").textContent = rupiah(total);
    document.getElementById("cashIncome").textContent = rupiah(cashIncome);
    document.getElementById("nonCashIncome").textContent = rupiah(nonCashIncome);
    document.getElementById("transactionCount").textContent = `${filtered.length} transaksi`;

    const tbody = document.getElementById("historyTable");

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-table">Belum ada transaksi pada tanggal ini.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(tx => {
      const itemText = tx.items.map(item =>
        `${escapeHtml(item.name)} × ${item.quantity}`
      ).join("<br>");

      const details = tx.notes
        ? `<br><span style="color:#78716c">Catatan: ${escapeHtml(tx.notes)}</span>`
        : "";

      const paymentLabel = ["QRIS", "E-wallet"].includes(tx.paymentMethod)
        ? "Non Tunai"
        : tx.paymentMethod;

      return `
        <tr>
          <td><strong>${escapeHtml(tx.orderNo)}</strong></td>
          <td>${escapeHtml(formatDateTime(tx.completedAt))}</td>
          <td>${escapeHtml(tx.customerName || "Umum")}</td>
          <td>${itemText}${details}</td>
          <td>${escapeHtml(tx.orderType)}</td>
          <td><span class="payment-tag">${escapeHtml(paymentLabel)}</span></td>
          <td class="money">${rupiah(tx.total)}</td>
        </tr>
      `;
    }).join("");
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-btn").forEach(btn =>
        btn.classList.remove("active")
      );

      document.querySelectorAll(".section").forEach(section =>
        section.classList.remove("active")
      );

      button.classList.add("active");

      document.getElementById(button.dataset.section).classList.add("active");

      if (button.dataset.section === "laporan") {
        renderFinance();
      }
    });
  });

  document.getElementById("transactionForm").addEventListener("submit", event => {
    event.preventDefault();

    const total = getCartTotal();

    if (total <= 0) {
      showToast("Keranjang masih kosong. Tambahkan menu terlebih dahulu.");
      return;
    }

    const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked')?.value;

    if (!["Tunai", "Non Tunai"].includes(paymentMethod)) {
      showToast("Pilih metode pembayaran terlebih dahulu.");
      return;
    }

    const items = Object.entries(cart).map(([id, quantity]) => {
      const item = findMenuItem(id);

      return {
        id,
        name: item.name,
        price: item.price,
        quantity
      };
    });

    const transaction = {
      orderNo: `TRX-${String(orderCounter).padStart(4, "0")}`,
      completedAt: new Date().toISOString(),
      customerName: document.getElementById("customerName").value.trim(),
      orderType: document.getElementById("orderType").value,
      paymentMethod,
      notes: document.getElementById("orderNotes").value.trim(),
      items,
      total
    };

    history.push(transaction);
    orderCounter += 1;

    if (!persistData()) {
      history.pop();
      orderCounter -= 1;
      return;
    }

    cart = {};

    document.getElementById("transactionForm").reset();

    renderCart();
    renderFinance();

    showToast(`Transaksi ${transaction.orderNo} berhasil dicatat.`);
  });

  document.getElementById("reportDate").addEventListener("change", renderFinance);

  document.getElementById("clearDateBtn").addEventListener("click", () => {
    document.getElementById("reportDate").value = "";
    renderFinance();
  });

  function getFilteredTransactions() {
    const selectedDate = document.getElementById("reportDate").value;

    return history
      .filter(tx => !selectedDate || localDateString(tx.completedAt) === selectedDate)
      .slice()
      .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  }

  function getPaymentLabel(paymentMethod) {
    return ["QRIS", "E-wallet"].includes(paymentMethod)
      ? "Non Tunai"
      : paymentMethod;
  }

  function getReportSummary(transactions) {
    const total = transactions.reduce((sum, tx) => sum + tx.total, 0);
    const cash = transactions.reduce((sum, tx) =>
      sum + (tx.paymentMethod === "Tunai" ? tx.total : 0), 0);
    const nonCash = transactions.reduce((sum, tx) =>
      sum + (["Non Tunai", "QRIS", "E-wallet"].includes(tx.paymentMethod)
        ? tx.total : 0), 0);

    return { total, cash, nonCash };
  }

  function getReportFileDate() {
    const selectedDate = document.getElementById("reportDate").value;
    return selectedDate || localDateString(new Date().toISOString());
  }

  function exportPdfReport() {
    const transactions = getFilteredTransactions();
    const summary = getReportSummary(transactions);

    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast("Fitur PDF belum tersedia. Periksa koneksi internet lalu muat ulang halaman.");
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("LAPORAN KEUANGAN", 14, 16);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("Ayam Geprek Hot Abdul Muis", 14, 23);
    doc.text(
      `Periode: ${document.getElementById("reportDate").value || "Semua tanggal"}`,
      14,
      29
    );
    doc.text(`Tanggal cetak: ${new Date().toLocaleString("id-ID")}`, 14, 35);

    doc.setFont("helvetica", "bold");
    doc.text(`Total Pendapatan: ${rupiah(summary.total)}`, 14, 45);
    doc.text(`Pembayaran Tunai: ${rupiah(summary.cash)}`, 105, 45);
    doc.text(`Pembayaran Non Tunai: ${rupiah(summary.nonCash)}`, 196, 45);

    const rows = transactions.map(tx => [
      tx.orderNo || "-",
      formatDateTime(tx.completedAt),
      tx.customerName || "Umum",
      tx.items.map(item => `${item.name} x ${item.quantity}`).join(", "),
      tx.orderType || "-",
      getPaymentLabel(tx.paymentMethod),
      rupiah(tx.total)
    ]);

    if (typeof doc.autoTable !== "function") {
      showToast("Komponen tabel PDF belum tersedia. Muat ulang halaman.");
      return;
    }

    doc.autoTable({
      startY: 53,
      head: [[
        "No. Transaksi",
        "Waktu",
        "Pelanggan",
        "Pesanan",
        "Jenis",
        "Pembayaran",
        "Total"
      ]],
      body: rows.length
        ? rows
        : [["-", "-", "-", "Belum ada transaksi", "-", "-", rupiah(0)]],
      styles: { font: "helvetica", fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [198, 40, 40] },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 35 },
        2: { cellWidth: 30 },
        3: { cellWidth: 75 },
        4: { cellWidth: 28 },
        5: { cellWidth: 30 },
        6: { cellWidth: 35 }
      },
      margin: { left: 14, right: 14 }
    });

    doc.save(`laporan-keuangan-geprek-${getReportFileDate()}.pdf`);
    showToast("Laporan PDF berhasil dibuat.");
  }

  function exportExcelReport() {
    const transactions = getFilteredTransactions();
    const summary = getReportSummary(transactions);

    if (typeof XLSX === "undefined") {
      showToast("Fitur Excel belum tersedia. Periksa koneksi internet lalu muat ulang halaman.");
      return;
    }

    const summaryRows = [
      ["LAPORAN KEUANGAN"],
      ["Ayam Geprek Hot Abdul Muis"],
      ["Periode", document.getElementById("reportDate").value || "Semua tanggal"],
      ["Tanggal Cetak", new Date().toLocaleString("id-ID")],
      [],
      ["Ringkasan Pendapatan", "Jumlah"],
      ["Total Pendapatan", summary.total],
      ["Pembayaran Tunai", summary.cash],
      ["Pembayaran Non Tunai", summary.nonCash],
      ["Jumlah Transaksi", transactions.length]
    ];

    const transactionRows = [
      [
        "No. Transaksi",
        "Waktu",
        "Pelanggan",
        "Pesanan",
        "Jenis Pesanan",
        "Pembayaran",
        "Total"
      ],
      ...transactions.map(tx => [
        tx.orderNo || "-",
        formatDateTime(tx.completedAt),
        tx.customerName || "Umum",
        tx.items.map(item => `${item.name} x ${item.quantity}`).join(", "),
        tx.orderType || "-",
        getPaymentLabel(tx.paymentMethod),
        tx.total
      ])
    ];

    const workbook = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
    const transactionSheet = XLSX.utils.aoa_to_sheet(transactionRows);

    summarySheet["!cols"] = [{ wch: 27 }, { wch: 25 }];
    transactionSheet["!cols"] = [
      { wch: 18 }, { wch: 24 }, { wch: 22 }, { wch: 48 },
      { wch: 20 }, { wch: 18 }, { wch: 18 }
    ];

    ["B7", "B8", "B9"].forEach(cell => {
      if (summarySheet[cell]) summarySheet[cell].z = '"Rp" #,##0';
    });

    for (let row = 2; row <= transactionRows.length; row++) {
      const cell = `G${row}`;
      if (transactionSheet[cell]) transactionSheet[cell].z = '"Rp" #,##0';
    }

    XLSX.utils.book_append_sheet(workbook, summarySheet, "Ringkasan");
    XLSX.utils.book_append_sheet(workbook, transactionSheet, "Riwayat Transaksi");

    XLSX.writeFile(workbook, `laporan-keuangan-geprek-${getReportFileDate()}.xlsx`);
    showToast("Laporan Excel berhasil dibuat.");
  }

  document.getElementById("exportPdfBtn").addEventListener("click", exportPdfReport);
  document.getElementById("exportExcelBtn").addEventListener("click", exportExcelReport);

  renderMenu();
  renderCart();
  renderFinance();
});
