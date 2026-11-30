import { app, auth } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js";

const ADMIN_EMAIL = "adipranatasetiawan9@gmail.com";
const db = getFirestore(app);
const SEHARI = 24 * 60 * 60 * 1000;

let arsip = {};
let pesananSekarang = [];
let arsipSiap = false;
let sedangMenulis = new Set();
let berhentiPesanan = null;
let berhentiArsip = null;
let kartu = null;

function esc(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
}

function rupiah(price) {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(price);
}

function orderItems(order) {
    if (Array.isArray(order.items) && order.items.length > 0) return order.items;
    return [{ productId: order.productId, name: order.productName, price: order.productPrice, qty: order.quantity || 1 }];
}

// Kunci tanggal berbentuk 2026-11-30, dipakai untuk mengelompokkan penjualan per hari.
function kunciHari(ms) {
    const d = new Date(ms);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// Mengubah satu pesanan selesai menjadi catatan arsip yang ringkas dan tetap tersimpan.
function bentukArsip(id, order) {
    const items = orderItems(order).map(function (i) { return { name: i.name, qty: i.qty, price: i.price }; });
    const subtotal = typeof order.subtotal === "number"
        ? order.subtotal
        : items.reduce(function (sum, i) { return sum + i.qty * i.price; }, 0);
    const total = typeof order.totalPrice === "number" ? order.totalPrice : subtotal;
    return {
        orderId: id,
        tanggal: order.statusUpdatedAt || order.createdAt || Date.now(),
        dibuat: order.createdAt || null,
        buyerEmail: order.buyerEmail || "",
        items: items,
        subtotal: subtotal,
        diskon: order.diskon || 0,
        voucherKode: order.voucherKode || null,
        total: total,
        metode: order.paymentMethod || "",
        kurir: order.courier || "",
        retur: order.retur ? order.retur.status : null
    };
}

// Mengarsipkan pesanan selesai yang belum tercatat, dan memperbarui status retur kalau berubah.
function sinkronArsip() {
    if (!arsipSiap) return;
    pesananSekarang.forEach(function (d) {
        const order = d.data();
        if (order.status !== "selesai") return;
        const id = d.id;
        if (sedangMenulis.has(id)) return;
        const statusRetur = order.retur ? order.retur.status : null;
        const ada = arsip[id];
        if (!ada) {
            sedangMenulis.add(id);
            setDoc(doc(db, "sales", id), bentukArsip(id, order))
                .catch(function (error) { console.error("Gagal mengarsipkan penjualan:", error); })
                .finally(function () { sedangMenulis.delete(id); });
        } else if ((ada.retur || null) !== statusRetur) {
            sedangMenulis.add(id);
            setDoc(doc(db, "sales", id), { retur: statusRetur }, { merge: true })
                .catch(function (error) { console.error("Gagal memperbarui retur di arsip:", error); })
                .finally(function () { sedangMenulis.delete(id); });
        }
    });
}

// Memasang kartu laporan (dapat dilipat) di halaman Pesanan admin, di atas daftar pesanan.
function pasangKartu() {
    if (kartu) return;
    const daftar = document.getElementById("adminOrdersList");
    if (!daftar) return;
    kartu = document.createElement("div");
    kartu.className = "card border-0 shadow-sm mb-3";
    kartu.id = "laporanAdmin";
    kartu.innerHTML = '<div class="card-body">' +
        '<button class="btn btn-success btn-sm" type="button" data-bs-toggle="collapse" data-bs-target="#laporanIsi" aria-expanded="false" aria-controls="laporanIsi">📊 Laporan Penjualan</button>' +
        '<div class="collapse mt-3" id="laporanIsi">' +
        '<div class="row g-2 align-items-end mb-3">' +
        '<div class="col-12 col-md-4"><label for="lapPeriode" class="form-label small mb-0">Periode</label>' +
        '<select id="lapPeriode" class="form-select form-select-sm">' +
        '<option value="semua">Semua data</option><option value="hari">Hari ini</option><option value="7">7 hari terakhir</option>' +
        '<option value="30">30 hari terakhir</option><option value="bulan">Bulan ini</option><option value="kustom">Pilih tanggal</option></select></div>' +
        '<div class="col-6 col-md-3 lap-kustom" style="display:none;"><label for="lapDari" class="form-label small mb-0">Dari</label><input type="date" id="lapDari" class="form-control form-control-sm"></div>' +
        '<div class="col-6 col-md-3 lap-kustom" style="display:none;"><label for="lapSampai" class="form-label small mb-0">Sampai</label><input type="date" id="lapSampai" class="form-control form-control-sm"></div>' +
        '<div class="col-12 col-md-2"><button type="button" class="btn btn-outline-success btn-sm w-100" id="lapUnduh">⬇️ CSV</button></div>' +
        '</div>' +
        '<div id="laporanHasil"></div>' +
        '<div class="small text-muted mt-2">Data diarsipkan otomatis dari pesanan Selesai, jadi tetap ada walau pesanannya sudah dibersihkan.</div>' +
        '</div></div>';
    daftar.insertAdjacentElement("beforebegin", kartu);

    kartu.addEventListener("change", function (event) {
        if (event.target.id === "lapPeriode") {
            const tampil = event.target.value === "kustom";
            kartu.querySelectorAll(".lap-kustom").forEach(function (el) { el.style.display = tampil ? "block" : "none"; });
        }
        if (["lapPeriode", "lapDari", "lapSampai"].indexOf(event.target.id) !== -1) render();
    });
    kartu.addEventListener("click", function (event) {
        if (event.target.closest("#lapUnduh")) unduhCsv();
    });
}

// Menentukan batas waktu awal dan akhir sesuai pilihan periode.
function rentangWaktu() {
    const pilihan = document.getElementById("lapPeriode").value;
    const sekarang = new Date();
    const awalHari = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate()).getTime();
    if (pilihan === "hari") return [awalHari, Infinity];
    if (pilihan === "7") return [awalHari - 6 * SEHARI, Infinity];
    if (pilihan === "30") return [awalHari - 29 * SEHARI, Infinity];
    if (pilihan === "bulan") return [new Date(sekarang.getFullYear(), sekarang.getMonth(), 1).getTime(), Infinity];
    if (pilihan === "kustom") {
        const dari = document.getElementById("lapDari").value;
        const sampai = document.getElementById("lapSampai").value;
        return [dari ? new Date(dari + "T00:00:00").getTime() : 0, sampai ? new Date(sampai + "T23:59:59").getTime() : Infinity];
    }
    return [0, Infinity];
}

function ambilData() {
    const batas = rentangWaktu();
    return Object.keys(arsip)
        .map(function (id) { return arsip[id]; })
        .filter(function (s) { return s.tanggal >= batas[0] && s.tanggal <= batas[1]; })
        .sort(function (a, b) { return a.tanggal - b.tanggal; });
}

function kartuAngka(label, nilai, kelas) {
    return '<div class="col"><div class="card border-0 bg-light py-2 text-center">' +
        '<div class="' + (kelas || "fs-5") + ' fw-bold text-success">' + nilai + '</div>' +
        '<div class="small text-muted">' + label + '</div></div></div>';
}

function render() {
    const hasil = document.getElementById("laporanHasil");
    if (!hasil) return;
    const daftar = ambilData();
    if (daftar.length === 0) {
        hasil.innerHTML = '<div class="alert alert-light border small mb-0">Belum ada data penjualan pada periode ini. Data masuk otomatis saat pesanan berstatus Selesai.</div>';
        return;
    }

    // Penjualan yang returnya disetujui tidak dihitung ke omzet.
    const sah = daftar.filter(function (s) { return s.retur !== "disetujui"; });
    const diretur = daftar.filter(function (s) { return s.retur === "disetujui"; });
    const omzet = sah.reduce(function (sum, s) { return sum + s.total; }, 0);
    const totalDiskon = sah.reduce(function (sum, s) { return sum + (s.diskon || 0); }, 0);
    const rata = sah.length > 0 ? Math.round(omzet / sah.length) : 0;
    const nilaiRetur = diretur.reduce(function (sum, s) { return sum + s.total; }, 0);

    const terlaris = {};
    const perHari = {};
    sah.forEach(function (s) {
        (s.items || []).forEach(function (i) {
            if (!terlaris[i.name]) terlaris[i.name] = { qty: 0, omzet: 0 };
            terlaris[i.name].qty += i.qty;
            terlaris[i.name].omzet += i.qty * i.price;
        });
        const kunci = kunciHari(s.tanggal);
        if (!perHari[kunci]) perHari[kunci] = { n: 0, omzet: 0, tanggal: s.tanggal };
        perHari[kunci].n++;
        perHari[kunci].omzet += s.total;
    });
    const topProduk = Object.keys(terlaris).sort(function (a, b) { return terlaris[b].qty - terlaris[a].qty; }).slice(0, 5);
    const hariUrut = Object.keys(perHari).sort();
    const terbesar = Math.max.apply(null, hariUrut.map(function (k) { return perHari[k].omzet; }).concat([1]));

    hasil.innerHTML =
        '<div class="row row-cols-2 row-cols-md-4 g-2 mb-3">' +
        kartuAngka("Transaksi", sah.length) +
        kartuAngka("Omzet bersih", rupiah(omzet), "fs-6") +
        kartuAngka("Total diskon", rupiah(totalDiskon), "fs-6") +
        kartuAngka("Rata-rata per transaksi", rupiah(rata), "fs-6") +
        '</div>' +
        (diretur.length > 0
            ? '<div class="small text-muted mb-3">Retur disetujui: ' + diretur.length + ' transaksi senilai ' + rupiah(nilaiRetur) + ' (tidak dihitung dalam omzet).</div>'
            : '') +
        (topProduk.length > 0
            ? '<h3 class="h6">Produk terlaris</h3>' +
              '<div class="table-responsive mb-3"><table class="table table-sm small mb-0"><thead><tr><th>Produk</th><th class="text-end">Terjual</th><th class="text-end">Omzet</th></tr></thead><tbody>' +
              topProduk.map(function (nama) {
                  return '<tr><td>' + esc(nama) + '</td><td class="text-end">' + terlaris[nama].qty + '</td><td class="text-end">' + rupiah(terlaris[nama].omzet) + '</td></tr>';
              }).join("") + '</tbody></table></div>'
            : '') +
        '<h3 class="h6">Penjualan per hari</h3>' +
        '<div style="max-height:260px;overflow-y:auto;">' +
        hariUrut.map(function (kunci) {
            const h = perHari[kunci];
            const persen = Math.max(2, Math.round(h.omzet / terbesar * 100));
            return '<div class="mb-2"><div class="d-flex justify-content-between small">' +
                '<span>' + new Date(h.tanggal).toLocaleDateString("id-ID") + ' · ' + h.n + ' transaksi</span><span>' + rupiah(h.omzet) + '</span></div>' +
                '<div class="progress" role="progressbar" aria-valuenow="' + persen + '" aria-valuemin="0" aria-valuemax="100" style="height:8px;"><div class="progress-bar bg-success" style="width:' + persen + '%"></div></div></div>';
        }).join("") +
        '</div>';
}

// Satu sel CSV: diberi tanda kutip dan diamankan supaya tidak dibaca sebagai rumus spreadsheet.
function sel(nilai) {
    let teks = String(nilai == null ? "" : nilai);
    if (/^[=+\-@]/.test(teks)) teks = "'" + teks;
    return '"' + teks.replace(/"/g, '""') + '"';
}

function unduhCsv() {
    const daftar = ambilData();
    if (daftar.length === 0) { alert("Tidak ada data penjualan pada periode ini."); return; }
    const kepala = ["Tanggal", "ID Pesanan", "Email Pembeli", "Produk", "Subtotal", "Diskon", "Voucher", "Total", "Metode Bayar", "Kurir", "Status Retur"];
    const baris = daftar.map(function (s) {
        return [
            new Date(s.tanggal).toLocaleString("id-ID"),
            String(s.orderId).slice(-6).toUpperCase(),
            s.buyerEmail,
            (s.items || []).map(function (i) { return i.name + " x" + i.qty; }).join("; "),
            s.subtotal,
            s.diskon || 0,
            s.voucherKode || "",
            s.total,
            s.metode,
            s.kurir,
            s.retur || ""
        ];
    });
    const csv = "\uFEFF" + [kepala].concat(baris).map(function (r) { return r.map(sel).join(","); }).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const tautan = document.createElement("a");
    tautan.href = url;
    tautan.download = "laporan-penjualan-" + kunciHari(Date.now()) + ".csv";
    document.body.appendChild(tautan);
    tautan.click();
    tautan.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

onAuthStateChanged(auth, function (user) {
    const admin = !!(user && user.email === ADMIN_EMAIL);
    if (berhentiPesanan) { berhentiPesanan(); berhentiPesanan = null; }
    if (berhentiArsip) { berhentiArsip(); berhentiArsip = null; }
    arsip = {};
    pesananSekarang = [];
    arsipSiap = false;
    if (!admin) return;

    pasangKartu();
    berhentiArsip = onSnapshot(collection(db, "sales"), function (snapshot) {
        arsip = {};
        snapshot.forEach(function (d) { arsip[d.id] = d.data(); });
        arsipSiap = true;
        render();
        sinkronArsip();
    }, function (error) {
        console.error("Gagal memuat arsip penjualan:", error);
    });
    berhentiPesanan = onSnapshot(collection(db, "orders"), function (snapshot) {
        pesananSekarang = snapshot.docs;
        sinkronArsip();
    }, function (error) {
        console.error("Gagal memantau pesanan untuk arsip:", error);
    });
});
