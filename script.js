const elModal = document.getElementById('modal');
const elTenor = document.getElementById('jangka-waktu');
const elBunga = document.getElementById('suku-bunga');
const elTanggal = document.getElementById('tanggal');
const btnHitung = document.getElementById('btn-hitung');

const STORAGE_RIWAYAT = 'simulasi_kredit_riwayat_v1';
const STORAGE_DRAFT = 'simulasi_kredit_draft_v1';

const NF_ID = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const NF_PCT = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const MODE_CONFIG = {
  flat: {
    file: 'Bungaflat.html',
    labelPendek: 'Bunga Flat',
    labelBank: 'Flat / Tetap',
    judulTabel: 'TABEL ANGSURAN BUNGA FLAT'
  },
  efektif: {
    file: 'Bungaefektif.html',
    labelPendek: 'Bunga Efektif',
    labelBank: 'Efektif',
    judulTabel: 'TABEL ANGSURAN BUNGA EFEKTIF'
  },
  anuitas: {
    file: 'Bungaanuitas.html',
    labelPendek: 'Bunga Anuitas',
    labelBank: 'Anuitas',
    judulTabel: 'TABEL ANGSURAN BUNGA ANUITAS'
  },
  konversi: {
    file: 'Bungakonversi.html',
    labelPendek: 'Konversi Bunga',
    labelBank: 'Konversi Flat',
    judulTabel: 'TABEL PERBANDINGAN & KONVERSI'
  }
};

let hasilTerakhir = null;

function getMode() {
  return document.body.dataset.mode || 'flat';
}

function getModeCfg(mode = getMode()) {
  return MODE_CONFIG[mode] || MODE_CONFIG.flat;
}

function ambilAngka(teks) {
  const bersih = String(teks || '').replace(/[^\d]/g, '');
  return bersih ? Number(bersih) : 0;
}

function formatRupiah(nilai) {
  return 'Rp ' + NF_ID.format(Math.round(nilai));
}

function formatPersen(nilai) {
  return NF_PCT.format(nilai) + '%';
}

function formatTanggalISO(tgl) {
  const dd = String(tgl.getDate()).padStart(2, '0');
  const mm = String(tgl.getMonth() + 1).padStart(2, '0');
  const yyyy = tgl.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function parseTanggalInput(tanggalStr) {
  if (!tanggalStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggalStr);
  if (match) {
    const tgl = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(tgl.getTime()) ? null : tgl;
  }
  const baseDate = new Date(tanggalStr + 'T00:00:00');
  return Number.isNaN(baseDate.getTime()) ? null : baseDate;
}

function buatTanggalJadwal(tanggalStr, bulanKe) {
  const baseDate = parseTanggalInput(tanggalStr);
  if (!baseDate) return `Bulan ke-${bulanKe}`;

  const tahunTarget = baseDate.getFullYear();
  const bulanTarget = baseDate.getMonth() + bulanKe;
  const hariTerakhirBulan = new Date(tahunTarget, bulanTarget + 1, 0).getDate();
  const hariTarget = Math.min(baseDate.getDate(), hariTerakhirBulan);

  return formatTanggalISO(new Date(tahunTarget, bulanTarget, hariTarget));
}

function setTextAman(id, teks) {
  const el = document.getElementById(id);
  if (el) el.textContent = teks;
}

elModal?.addEventListener('input', (e) => {
  const angka = ambilAngka(e.target.value);
  e.target.value = angka ? NF_ID.format(angka) : '';
});

function renderJadwalStandar({ judul, rows, totalPokok, totalBunga, totalAngsuran, sisaAkhir }) {
  setTextAman('judul-tabel', judul);

  const head = document.getElementById('head-tabel-angsuran');
  if (head) {
    head.innerHTML = `
      <tr>
        <th>No</th>
        <th>Tgl. Angsuran</th>
        <th>Angsuran Pokok</th>
        <th>Angsuran Bunga</th>
        <th>Total Angsuran</th>
        <th>Sisa Pinjaman</th>
      </tr>
    `;
  }

  const body = document.getElementById('body-tabel-angsuran');
  if (body) {
    body.innerHTML = rows.map((r) => `
      <tr>
        <td>${r.no}</td>
        <td>${r.tanggal}</td>
        <td>${formatRupiah(r.pokok)}</td>
        <td>${formatRupiah(r.bunga)}</td>
        <td>${formatRupiah(r.angsuran)}</td>
        <td>${formatRupiah(r.sisa)}</td>
      </tr>
    `).join('');
  }

  const foot = document.getElementById('foot-tabel-angsuran');
  if (foot) {
    foot.innerHTML = `
      <tr>
        <th colspan="2">Total</th>
        <th>${formatRupiah(totalPokok)}</th>
        <th>${formatRupiah(totalBunga)}</th>
        <th>${formatRupiah(totalAngsuran)}</th>
        <th>${formatRupiah(sisaAkhir)}</th>
      </tr>
    `;
  }
}

function siapkanKanvasTajam(canvas, tinggiLogis = 320) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const lebarLogis = canvas.clientWidth || canvas.width || 800;
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.round(lebarLogis * dpr);
  canvas.height = Math.round(tinggiLogis * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  return { ctx, w: lebarLogis, h: tinggiLogis };
}

function gambarGrafikBatang(labels, values, warnaList) {
  const canvas = document.getElementById('kanvas-grafik');
  if (!canvas) return;
  const setup = siapkanKanvasTajam(canvas, 320);
  if (!setup) return;
  const { ctx, w, h } = setup;

  ctx.clearRect(0, 0, w, h);

  const padTop = 36;
  const padBottom = 55;
  const padLeft = 110;
  const padRight = 30;
  const areaW = Math.max(120, w - padLeft - padRight);
  const areaH = Math.max(120, h - padTop - padBottom);
  const maxVal = Math.max(...values.map((v) => Number(v) || 0), 1);

  const langkah = 4;
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  for (let g = 0; g <= langkah; g++) {
    const ratio = g / langkah;
    const y = padTop + areaH - ratio * areaH;

    ctx.strokeStyle = g === 0 ? '#cbd5e1' : '#e2e8f0';
    ctx.lineWidth = g === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + areaW, y);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.fillText(formatRupiah(maxVal * ratio), padLeft - 10, y + 4);
  }

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padLeft, padTop);
  ctx.lineTo(padLeft, padTop + areaH);
  ctx.stroke();

  const slotW = areaW / Math.max(labels.length, 1);
  const barW = Math.min(104, slotW * 0.55);

  labels.forEach((label, idx) => {
    const val = Number(values[idx]) || 0;
    const barH = (val / maxVal) * (areaH - 18);
    const x = padLeft + idx * slotW + (slotW - barW) / 2;
    const y = padTop + areaH - barH;

    ctx.fillStyle = warnaList[idx % warnaList.length] || '#6366f1';
    ctx.fillRect(x, y, barW, barH);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(formatRupiah(val), x + barW / 2, Math.max(16, y - 8));

    ctx.font = '13px sans-serif';
    ctx.fillText(label, x + barW / 2, padTop + areaH + 24);
  });
}

function gambarGrafikKomposisi(pokok, bunga) {
  const canvas = document.getElementById('kanvas-grafik');
  if (!canvas) return;
  const setup = siapkanKanvasTajam(canvas, 250);
  if (!setup) return;
  const { ctx, w } = setup;

  const total = Math.max(pokok + bunga, 1);
  const pPokok = (pokok / total) * 100;
  const pBunga = (bunga / total) * 100;

  ctx.clearRect(0, 0, w, 250);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Proporsi Total Pembayaran: ' + formatRupiah(pokok + bunga), 24, 32);

  const x = 24;
  const y = 64;
  const barW = Math.max(120, w - 48);
  const barH = 44;
  const wPokok = (pokok / total) * barW;

  ctx.fillStyle = '#6366f1';
  ctx.fillRect(x, y, wPokok, barH);

  ctx.fillStyle = '#ec4899';
  ctx.fillRect(x + wPokok, y, barW - wPokok, barH);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, barW, barH);

  const items = [
    { label: 'Total Pokok', nilai: pokok, persen: pPokok, warna: '#6366f1' },
    { label: 'Total Bunga', nilai: bunga, persen: pBunga, warna: '#ec4899' }
  ];

  const gap = 16;
  const colW = Math.max(120, (w - 48 - gap) / 2);

  items.forEach((item, i) => {
    const cx = 24 + i * (colW + gap);
    const cy = 140;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx, cy, colW, 82);
    ctx.strokeStyle = '#e2e8f0';
    ctx.strokeRect(cx, cy, colW, 82);

    ctx.fillStyle = item.warna;
    ctx.fillRect(cx + 14, cy + 16, 12, 12);

    ctx.fillStyle = '#334155';
    ctx.font = '13px sans-serif';
    ctx.fillText(item.label, cx + 34, cy + 27);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(formatRupiah(item.nilai), cx + 14, cy + 54);

    ctx.fillStyle = '#64748b';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${formatPersen(item.persen)} dari total`, cx + 14, cy + 72);
  });
}

function tampilkanGrafikAman(renderFn) {
  try {
    renderFn();
  } catch (err) {
    console.error('Gagal menggambar grafik:', err);
  }
}

function renderKPI(items) {
  const section = document.getElementById('hasil-simulasi');
  if (!section) return;

  let grid = document.getElementById('grid-kpi-laporan');
  if (!grid) {
    grid = document.createElement('div');
    grid.id = 'grid-kpi-laporan';
    grid.className = 'grid-kpi';
    section.prepend(grid);
  }

  grid.innerHTML = items.map((it) => `
    <div class="kartu-kpi">
      <div class="label-kpi">${it.label}</div>
      <div class="nilai-kpi">${it.nilai}</div>
    </div>
  `).join('');
}

function eksporCSV() {
  if (!hasilTerakhir) return;

  const lines = hasilTerakhir.tipe === 'konversi'
    ? [
        ['Skema', 'Bunga / Tahun', 'Angsuran Bulan 1', 'Total Bunga', 'Total Pembayaran'],
        ...hasilTerakhir.rows
      ]
    : [
        ['No', 'Tgl. Angsuran', 'Angsuran Pokok', 'Angsuran Bunga', 'Total Angsuran', 'Sisa Pinjaman'],
        ...hasilTerakhir.rows.map((r) => [
          r.no,
          r.tanggal,
          Math.round(r.pokok),
          Math.round(r.bunga),
          Math.round(r.angsuran),
          Math.round(r.sisa)
        ])
      ];

  const csv = '\uFEFF' + lines
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `simulasi-${hasilTerakhir.mode || 'kredit'}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function ambilRiwayat() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_RIWAYAT) || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function simpanDaftarRiwayat(list) {
  try {
    localStorage.setItem(STORAGE_RIWAYAT, JSON.stringify(list.slice(0, 20)));
  } catch {
    // Abaikan jika penyimpanan browser diblokir
  }
  updateBadgeRiwayat();
}

function updateBadgeRiwayat() {
  const badge = document.getElementById('badge-riwayat');
  if (badge) badge.textContent = String(ambilRiwayat().length);
}

function simpanSimulasiSaatIni() {
  if (!hasilTerakhir) return;
  const list = ambilRiwayat();
  list.unshift({
    id: Date.now(),
    waktu: new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }),
    mode: hasilTerakhir.mode || getMode(),
    modal: elModal?.value || '',
    tenor: elTenor?.value || '',
    bunga: elBunga?.value || '',
    tanggal: elTanggal?.value || '',
    ringkasan: hasilTerakhir.ringkasan || ''
  });
  simpanDaftarRiwayat(list);
  renderDaftarRiwayat();
}

function renderDaftarRiwayat() {
  const container = document.getElementById('daftar-riwayat');
  if (!container) return;

  const list = ambilRiwayat();
  if (!list.length) {
    container.innerHTML = '<p style="font-size:13px;color:#64748b;">Belum ada riwayat tersimpan. Klik <strong>Simpan Riwayat</strong> setelah menghitung.</p>';
    return;
  }

  container.innerHTML = list.map((item) => `
    <div class="riwayat-item">
      <div class="riwayat-meta">
        <span>${getModeCfg(item.mode).labelPendek}</span>
        <span>${item.waktu}</span>
      </div>
      <div style="font-size:13px;color:#0f172a;font-weight:600;">
        Rp ${item.modal || '-'} · ${item.tenor || '-'} bln · ${item.bunga || '-'}%/thn
      </div>
      ${item.ringkasan ? `<div style="font-size:12px;color:#475569;">${item.ringkasan}</div>` : ''}
      <div class="riwayat-aksi">
        <button type="button" data-muat="${item.id}" style="background:#ec4899;color:#fff;border:none;">Muat</button>
        <button type="button" data-hapus="${item.id}" style="background:#fff;color:#334155;border:1px solid #cbd5e1;">Hapus</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('[data-muat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = ambilRiwayat().find((x) => String(x.id) === btn.dataset.muat);
      if (!target) return;
      localStorage.setItem(STORAGE_DRAFT, JSON.stringify(target));
      if (target.mode !== getMode()) {
        window.location.href = getModeCfg(target.mode).file;
        return;
      }
      terapkanDraftRiwayat(target);
      tutupPanelRiwayat();
    });
  });

  container.querySelectorAll('[data-hapus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sisa = ambilRiwayat().filter((x) => String(x.id) !== btn.dataset.hapus);
      simpanDaftarRiwayat(sisa);
      renderDaftarRiwayat();
    });
  });
}

function terapkanDraftRiwayat(draft) {
  if (!draft) return;
  if (elModal && draft.modal) elModal.value = draft.modal;
  if (elTenor && draft.tenor) elTenor.value = draft.tenor;
  if (elBunga && draft.bunga) elBunga.value = draft.bunga;
  if (elTanggal && draft.tanggal) elTanggal.value = draft.tanggal;
  btnHitung?.click();
}

function bukaPanelRiwayat() {
  renderDaftarRiwayat();
  document.getElementById('panel-riwayat-backdrop')?.classList.add('aktif');
  document.getElementById('panel-riwayat')?.classList.add('aktif');
}

function tutupPanelRiwayat() {
  document.getElementById('panel-riwayat-backdrop')?.classList.remove('aktif');
  document.getElementById('panel-riwayat')?.classList.remove('aktif');
}

function pasangTombolRiwayatTopbar() {
  const topnav = document.querySelector('.topnav');
  if (!topnav || document.getElementById('btn-buka-riwayat')) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btn-buka-riwayat';
  btn.className = 'nav-link-riwayat';
  btn.innerHTML = 'Riwayat <span id="badge-riwayat" class="badge-riwayat">0</span>';
  btn.addEventListener('click', bukaPanelRiwayat);
  topnav.prepend(btn);

  const backdrop = document.createElement('div');
  backdrop.id = 'panel-riwayat-backdrop';
  backdrop.className = 'panel-riwayat-backdrop';
  backdrop.addEventListener('click', tutupPanelRiwayat);

  const panel = document.createElement('aside');
  panel.id = 'panel-riwayat';
  panel.className = 'panel-riwayat';
  panel.setAttribute('aria-label', 'Riwayat Simulasi');
  panel.innerHTML = `
    <div class="riwayat-header">
      <strong>Riwayat Simulasi</strong>
      <button type="button" id="btn-tutup-riwayat" class="btn-tutup-panel" aria-label="Tutup">&times;</button>
    </div>
    <div id="daftar-riwayat" style="display:flex;flex-direction:column;gap:10px;"></div>
    <button type="button" id="btn-hapus-semua-riwayat" class="tombol-sekunder" style="margin-top:auto;">Hapus Semua Riwayat</button>
  `;

  document.body.append(backdrop, panel);
  panel.querySelector('#btn-tutup-riwayat')?.addEventListener('click', tutupPanelRiwayat);
  panel.querySelector('#btn-hapus-semua-riwayat')?.addEventListener('click', () => {
    simpanDaftarRiwayat([]);
    renderDaftarRiwayat();
  });

  updateBadgeRiwayat();
}

function pasangAksiTambahan() {
  const section = document.getElementById('hasil-simulasi');
  if (!section || document.getElementById('bar-aksi-tambahan')) return;

  const btnCetak = section.querySelector('.tombol-cetak');
  const bar = document.createElement('div');
  bar.id = 'bar-aksi-tambahan';
  bar.className = 'aksi-laporan';

  const btnCsv = document.createElement('button');
  btnCsv.type = 'button';
  btnCsv.className = 'tombol-sekunder';
  btnCsv.textContent = 'Unduh CSV';
  btnCsv.addEventListener('click', eksporCSV);

  const btnSimpan = document.createElement('button');
  btnSimpan.type = 'button';
  btnSimpan.className = 'tombol-sekunder';
  btnSimpan.textContent = 'Simpan Riwayat';
  btnSimpan.addEventListener('click', () => {
    simpanSimulasiSaatIni();
    const teksAsli = btnSimpan.textContent;
    btnSimpan.textContent = 'Tersimpan ✓';
    setTimeout(() => { btnSimpan.textContent = teksAsli; }, 1400);
  });

  const btnReset = document.createElement('button');
  btnReset.type = 'button';
  btnReset.className = 'tombol-sekunder';
  btnReset.textContent = 'Reset Form';
  btnReset.addEventListener('click', () => {
    [elModal, elTenor, elBunga, elTanggal].forEach((el) => {
      if (el) el.value = '';
    });
    section.style.display = 'none';
    hasilTerakhir = null;
  });

  if (btnCetak) {
    btnCetak.parentNode.insertBefore(bar, btnCetak);
    bar.append(btnCetak, btnCsv, btnSimpan, btnReset);
  } else {
    bar.append(btnCsv, btnSimpan, btnReset);
    section.appendChild(bar);
  }

  const note = document.createElement('p');
  note.className = 'catatan-edukasi';
  note.textContent = 'Catatan: Simulasi edukatif berbasis perhitungan matematis standar; belum termasuk biaya admin, provisi, pajak, atau kebijakan bank.';
  section.appendChild(note);
}

function isiRingkasanLaporan({ pokok, bulan, bungaLabel, tanggalStr, jenisLabel, awalText, akhirText }) {
  const section = document.getElementById('hasil-simulasi');
  if (section) section.style.display = 'block';

  const tglBase = parseTanggalInput(tanggalStr);
  const tglTampil = tglBase ? formatTanggalISO(tglBase) : '-';

  setTextAman('lap-modal', ': ' + formatRupiah(pokok));
  setTextAman('lap-tenor', `: ${bulan} Bulan`);
  setTextAman('lap-bunga', `: ${bungaLabel}`);
  setTextAman('lap-tanggal', ': ' + tglTampil);
  setTextAman('lap-jenis', ': ' + jenisLabel);
  setTextAman('lap-awal', ': ' + awalText);
  setTextAman('lap-akhir', ': ' + akhirText);
}

function hitungJadwal(mode, pokok, bulan, bungaTahunan, tanggalStr) {
  const rateBulanan = (bungaTahunan / 100) / 12;
  const pokokFlat = pokok / bulan;
  const anuitasTetap = mode === 'anuitas'
    ? (rateBulanan === 0 ? pokokFlat : pokok * (rateBulanan / (1 - Math.pow(1 + rateBulanan, -bulan))))
    : 0;

  let sisa = pokok;
  let totalPokok = 0;
  let totalBunga = 0;
  let totalAngsuran = 0;
  const rows = [];

  for (let t = 1; t <= bulan; t++) {
    let bunga = pokok * rateBulanan;
    let pokokBulanan = pokokFlat;

    if (mode === 'efektif') {
      bunga = sisa * rateBulanan;
    } else if (mode === 'anuitas') {
      bunga = sisa * rateBulanan;
      pokokBulanan = anuitasTetap - bunga;
    }

    const angsuran = mode === 'anuitas' ? anuitasTetap : pokokBulanan + bunga;
    rows.push({
      no: t,
      tanggal: buatTanggalJadwal(tanggalStr, t),
      pokok: pokokBulanan,
      bunga,
      angsuran,
      sisa
    });

    sisa = Math.max(0, sisa - pokokBulanan);
    totalPokok += pokokBulanan;
    totalBunga += bunga;
    totalAngsuran += angsuran;
  }

  return {
    pokokTampil: rows[0]?.pokok ?? pokokFlat,
    bungaTampil: rows[0]?.bunga ?? 0,
    angsuranTampil: rows[0]?.angsuran ?? 0,
    totalPokok,
    totalBunga,
    totalAngsuran,
    sisaAkhir: sisa,
    rows
  };
}

function tampilkanLaporanBank({ mode, pokok, bulan, bunga, tanggalStr, rows, totalPokok, totalBunga, totalAngsuran, sisaAkhir }) {
  const cfg = getModeCfg(mode);
  const awal = rows[0]?.angsuran ?? 0;
  const akhir = rows[rows.length - 1]?.angsuran ?? 0;

  isiRingkasanLaporan({
    pokok,
    bulan,
    bungaLabel: `${bunga} % / Tahun`,
    tanggalStr,
    jenisLabel: cfg.labelBank,
    awalText: formatRupiah(awal),
    akhirText: formatRupiah(akhir)
  });

  renderJadwalStandar({
    judul: cfg.judulTabel,
    rows,
    totalPokok,
    totalBunga,
    totalAngsuran,
    sisaAkhir
  });

  tampilkanGrafikAman(() => {
    setTextAman('judul-grafik', 'GRAFIK KOMPOSISI POKOK & BUNGA');
    gambarGrafikKomposisi(totalPokok, totalBunga);
  });

  pasangAksiTambahan();

  const selisihFlat = mode === 'flat'
    ? 'Rp 0'
    : formatRupiah(totalBunga - (pokok * (bunga / 100) * (bulan / 12)));

  renderKPI([
    { label: 'Angsuran Bulan 1', nilai: formatRupiah(awal) },
    { label: 'Total Bunga', nilai: formatRupiah(totalBunga) },
    { label: 'Total Pembayaran', nilai: formatRupiah(totalAngsuran) },
    { label: 'Selisih Bunga vs Flat', nilai: selisihFlat }
  ]);

  hasilTerakhir = {
    tipe: 'jadwal',
    mode,
    rows,
    ringkasan: 'Total Bunga: ' + formatRupiah(totalBunga)
  };
}

function renderTabelKonversi(pokok, bulan, bungaFlatTahunan, tanggalStr) {
  const effTahunan = (bungaFlatTahunan / 100) * ((2 * bulan) / (bulan + 1)) * 100;
  const flat = hitungJadwal('flat', pokok, bulan, bungaFlatTahunan, tanggalStr);
  const efektif = hitungJadwal('efektif', pokok, bulan, effTahunan, tanggalStr);
  const anuitas = hitungJadwal('anuitas', pokok, bulan, effTahunan, tanggalStr);

  isiRingkasanLaporan({
    pokok,
    bulan,
    bungaLabel: `${bungaFlatTahunan} % / Tahun (Setara: ${formatPersen(effTahunan)})`,
    tanggalStr,
    jenisLabel: 'Konversi Flat ke Efektif & Anuitas',
    awalText: `${formatRupiah(flat.angsuranTampil)} / bulan (Flat)`,
    akhirText: `${formatRupiah(anuitas.angsuranTampil)} / bulan (Anuitas)`
  });

  setTextAman('judul-tabel', MODE_CONFIG.konversi.judulTabel);
  const head = document.getElementById('head-tabel-angsuran');
  if (head) {
    head.innerHTML = `
      <tr>
        <th>Skema</th>
        <th>Bunga / Tahun</th>
        <th>Angsuran Bulan 1</th>
        <th>Total Bunga</th>
        <th>Total Pembayaran</th>
      </tr>
    `;
  }

  const skemaRows = [
    ['Bunga Flat', bungaFlatTahunan, flat],
    ['Bunga Efektif (Setara)', effTahunan, efektif],
    ['Bunga Anuitas (Setara)', effTahunan, anuitas]
  ];

  const body = document.getElementById('body-tabel-angsuran');
  if (body) {
    body.innerHTML = skemaRows.map(([nama, rate, h]) => `
      <tr>
        <td>${nama}</td>
        <td>${formatPersen(rate)}</td>
        <td>${formatRupiah(h.angsuranTampil)}</td>
        <td>${formatRupiah(h.totalBunga)}</td>
        <td>${formatRupiah(h.totalAngsuran)}</td>
      </tr>
    `).join('');
  }

  const foot = document.getElementById('foot-tabel-angsuran');
  if (foot) foot.innerHTML = '';

  tampilkanGrafikAman(() => {
    setTextAman('judul-grafik', 'GRAFIK PERBANDINGAN TOTAL BUNGA');
    gambarGrafikBatang(
      ['Flat', 'Efektif', 'Anuitas'],
      [flat.totalBunga, efektif.totalBunga, anuitas.totalBunga],
      ['#ec4899', '#6366f1', '#0ea5e9']
    );
  });

  pasangAksiTambahan();

  renderKPI([
    { label: 'Bunga Flat (Total)', nilai: formatRupiah(flat.totalBunga) },
    { label: 'Efektif Setara', nilai: formatPersen(effTahunan) },
    { label: 'Anuitas Bulan 1', nilai: formatRupiah(anuitas.angsuranTampil) },
    { label: 'Selisih (Flat − Efektif)', nilai: formatRupiah(flat.totalBunga - efektif.totalBunga) }
  ]);

  hasilTerakhir = {
    tipe: 'konversi',
    mode: 'konversi',
    ringkasan: 'Efektif Setara: ' + formatPersen(effTahunan),
    rows: skemaRows.map(([nama, rate, h]) => [
      nama,
      formatPersen(rate),
      Math.round(h.angsuranTampil),
      Math.round(h.totalBunga),
      Math.round(h.totalAngsuran)
    ])
  };
}

btnHitung?.addEventListener('click', () => {
  const mode = getMode();
  const pokok = ambilAngka(elModal?.value);
  const bulan = Number(elTenor?.value);
  const bunga = Number(elBunga?.value);
  const tanggalStr = elTanggal?.value || '';

  if (pokok <= 0 || bulan <= 0 || Number.isNaN(bunga) || bunga < 0) {
    alert('Isi jumlah pinjaman, jangka waktu, dan suku bunga dengan valid.');
    return;
  }

  if (mode === 'konversi') {
    renderTabelKonversi(pokok, bulan, bunga, tanggalStr);
    return;
  }

  const h = hitungJadwal(mode, pokok, bulan, bunga, tanggalStr);
  tampilkanLaporanBank({ mode, pokok, bulan, bunga, tanggalStr, ...h });
});

function tutupInfoPanel() {
  const panel = document.getElementById('panel-info-samping');
  const btn = document.querySelector('.btn-ikon-info');
  if (panel) {
    panel.classList.remove('aktif');
    panel.setAttribute('hidden', '');
  }
  btn?.setAttribute('aria-expanded', 'false');
}

function toggleInfoPanel(event) {
  event?.stopPropagation();
  const panel = document.getElementById('panel-info-samping');
  const btn = event?.currentTarget || document.querySelector('.btn-ikon-info');
  if (!panel) return;

  const akanAktif = !panel.classList.contains('aktif');
  panel.classList.toggle('aktif', akanAktif);
  panel.toggleAttribute('hidden', !akanAktif);
  btn?.setAttribute('aria-expanded', String(akanAktif));
}

document.addEventListener('click', (e) => {
  if (!e.target.closest?.('.info-anchor')) {
    tutupInfoPanel();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    tutupInfoPanel();
    tutupPanelRiwayat();
  }
});

function cekDraftRiwayat() {
  try {
    const raw = localStorage.getItem(STORAGE_DRAFT);
    if (!raw) return;
    const draft = JSON.parse(raw);
    if (draft && draft.mode === getMode()) {
      localStorage.removeItem(STORAGE_DRAFT);
      terapkanDraftRiwayat(draft);
    }
  } catch {
    localStorage.removeItem(STORAGE_DRAFT);
  }
}

function initAplikasi() {
  tutupInfoPanel();
  pasangTombolRiwayatTopbar();
  cekDraftRiwayat();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAplikasi);
} else {
  initAplikasi();
}

window.addEventListener('pageshow', () => {
  tutupInfoPanel();
  updateBadgeRiwayat();
});
window.addEventListener('pagehide', tutupInfoPanel);