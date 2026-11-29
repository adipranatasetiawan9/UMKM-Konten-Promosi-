import { app, auth } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js";
import { getFirestore, collection, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js";

const ADMIN_EMAIL = "adipranatasetiawan9@gmail.com";
const db = getFirestore(app);

const LABEL_STATUS = {
    menunggu_pembayaran: "Pesanan Dibuat",
    menunggu_konfirmasi: "Menunggu Konfirmasi",
    diproses: "Diproses",
    dikemas: "Dikemas",
    dikirim: "Dikirim",
    selesai: "Selesai",
    dibatalkan: "Dibatalkan"
};

let berhentiDengar = null;
let statusTerakhir = {};
let returTerakhir = {};
let pertamaKali = true;

function esc(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
}

// Wadah toast di pojok kanan atas, memakai kelas toast-container milik Bootstrap.
function wadahNotifikasi() {
    let el = document.getElementById("wadahNotifikasi");
    if (!el) {
        el = document.createElement("div");
        el.id = "wadahNotifikasi";
        el.className = "toast-container position-fixed top-0 end-0 p-3";
        el.style.zIndex = "2100";
        document.body.appendChild(el);
    }
    return el;
}

function tampilkan(judul, isi) {
    const el = document.createElement("div");
    el.className = "toast show";
    el.setAttribute("role", "alert");
    el.innerHTML = '<div class="toast-header"><strong class="me-auto">' + esc(judul) + '</strong>' +
        '<button type="button" class="btn-close" data-tutup aria-label="Tutup"></button></div>' +
        '<div class="toast-body">' + esc(isi) +
        '<div class="mt-2"><button type="button" class="btn btn-success btn-sm" data-lihat>Lihat pesanan</button></div></div>';
    el.addEventListener("click", function (event) {
        if (event.target.closest("[data-tutup]")) el.remove();
        if (event.target.closest("[data-lihat]")) {
            if (typeof showPage === "function") showPage("pesanan");
            el.remove();
        }
    });
    wadahNotifikasi().appendChild(el);
    setTimeout(function () { el.remove(); }, 8000);
}

function mulai(user) {
    if (berhentiDengar) { berhentiDengar(); berhentiDengar = null; }
    statusTerakhir = {};
    returTerakhir = {};
    pertamaKali = true;
    if (!user) return;

    const admin = user.email === ADMIN_EMAIL;
    const sumber = admin
        ? collection(db, "orders")
        : query(collection(db, "orders"), where("userId", "==", user.uid));

    berhentiDengar = onSnapshot(sumber, function (snapshot) {
        snapshot.docChanges().forEach(function (perubahan) {
            const id = perubahan.doc.id;
            const o = perubahan.doc.data();
            const kode = "#" + id.slice(-6).toUpperCase();
            const statusLama = statusTerakhir[id];
            const returLama = returTerakhir[id];
            const statusReturBaru = o.retur ? o.retur.status : null;

            // Perubahan yang dibuat dari perangkat ini sendiri tidak perlu diberi notifikasi.
            const dariSaya = perubahan.doc.metadata.hasPendingWrites;

            if (!pertamaKali && !dariSaya) {
                if (admin) {
                    if (perubahan.type === "added") {
                        tampilkan("Pesanan baru", "Pesanan " + kode + " masuk dari " + (o.buyerEmail || "pembeli") + ".");
                    } else if (perubahan.type === "modified") {
                        if (o.status === "menunggu_konfirmasi" && statusLama !== o.status) {
                            tampilkan("Perlu dicek", "Bukti bayar pesanan " + kode + " sudah dikirim pembeli.");
                        }
                        if (statusReturBaru === "diajukan" && returLama !== "diajukan") {
                            tampilkan("Pengajuan retur", "Ada pengajuan retur untuk pesanan " + kode + ".");
                        }
                    }
                } else if (perubahan.type === "modified") {
                    if (statusLama && statusLama !== o.status) {
                        tampilkan("Status pesanan berubah", "Pesanan " + kode + " sekarang: " + (LABEL_STATUS[o.status] || o.status) + ".");
                    }
                    if (statusReturBaru && statusReturBaru !== returLama && statusReturBaru !== "diajukan") {
                        tampilkan("Keputusan retur", "Retur pesanan " + kode + " " + (statusReturBaru === "disetujui" ? "disetujui." : "ditolak."));
                    }
                }
            }

            statusTerakhir[id] = o.status;
            returTerakhir[id] = statusReturBaru;
        });
        pertamaKali = false;
    }, function (error) {
        console.error("Gagal memantau pesanan untuk notifikasi:", error);
    });
}

onAuthStateChanged(auth, mulai);
