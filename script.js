const elModal = document.getElementById('modal');
const elTenor = document.getElementById('jangka-waktu');
const elBunga = document.getElementById('suku-bunga');
const elTanggal = document.getElementById('tanggal');
const elMetode = document.getElementById('metode-bayar');
const btnHitung = document.getElementById('btn-hitung');

const STORAGE_RIWAYAT = 'simulasi_kredit_riwayat_v1';
const STORAGE_DRAFT = 'simulasi_kredit_draft_v1';

let hasilTerakhir = null;

function ambilAngka(teks) {
  const bersih = String(teks || '').replace(/[^\d]/g, '');
  return bersih ? Number(bersih) : 0;
}

function formatRupiah(nilai) {
  return 'Rp ' + new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0
  }).format(Math.round(nilai));
}

function formatPersen(nilai) {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(nilai) + '%';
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

  const tgl = new Date(tahunTarget, bulanTarget, hariTarget);
  return formatTanggalISO(tgl);
}

elModal?.addEventListener('input', (e) => {
  const angka = ambilAngka(e.target.value);
  e.target.value = angka ? new Intl.NumberFormat('id-ID').format(angka) : '';
});

function setTextAman(id, teks) {
  const el = document.getElementById(id);
  if (el) el.textContent = teks;
}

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
    const nilaiGrid = maxVal * ratio;

    ctx.strokeStyle = g === 0 ? '#cbd5e1' : '#e2e8f0';
    ctx.lineWidth = g === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + areaW, y);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.fillText(formatRupiah(nilaiGrid), padLeft - 10, y + 4);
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
  const wBunga = barW - wPokok;

  ctx.fillStyle = '#6366f1';
  ctx.fillRect(x, y, wPokok, barH);

  ctx.fillStyle = '#ec4899';
  ctx.fillRect(x + wPokok, y, wBunga, barH);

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

  const lines = [];
  if (hasilTerakhir.tipe === 'konversi') {
    lines.push(['Skema', 'Bunga / Tahun', 'Angsuran Bulan 1', 'Total Bunga', 'Total Pembayaran']);
    hasilTerakhir.rows.forEach((r) => lines.push(r));
  } else {
    lines.push(['No', 'Tgl. Angsuran', 'Angsuran Pokok', 'Angsuran Bunga', 'Total Angsuran', 'Sisa Pinjaman']);
    hasilTerakhir.rows.forEach((r) => {
      lines.push([
        r.no,
        r.tanggal,
        Math.round(r.pokok),
        Math.round(r.bunga),
        Math.round(r.angsuran),
        Math.round(r.sisa)
      ]);
    });
  }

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
  localStorage.setItem(STORAGE_RIWAYAT, JSON.stringify(list.slice(0, 20)));
  updateBadgeRiwayat();
}

function updateBadgeRiwayat() {
  const badge = document.getElementById('badge-riwayat');
  if (badge) badge.textContent = String(ambilRiwayat().length);
}

function namaFileMode(mode) {
  if (mode === 'efektif') return 'Bungaefektif.html';
  if (mode === 'anuitas') return 'Bungaanuitas.html';
  if (mode === 'konversi') return 'Bungakonversi.html';
  return 'Bungaflat.html';
}

function labelModePendek(mode) {
  if (mode === 'efektif') return 'Bunga Efektif';
  if (mode === 'anuitas') return 'Bunga Anuitas';
  if (mode === 'konversi') return 'Konversi Bunga';
  return 'Bunga Flat';
}

function simpanSimulasiSaatIni() {
  if (!hasilTerakhir) return;
  const list = ambilRiwayat();
  list.unshift({
    id: Date.now(),
    waktu: new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }),
    mode: hasilTerakhir.mode || document.body.dataset.mode || 'flat',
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
        <span>${labelModePendek(item.mode)}</span>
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
      const modeSekarang = document.body.dataset.mode || 'flat';
      if (target.mode !== modeSekarang) {
        window.location.href = namaFileMode(target.mode);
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
    if (elModal) elModal.value = '';
    if (elTenor) elTenor.value = '';
    if (elBunga) elBunga.value = '';
    if (elTanggal) elTanggal.value = '';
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

function tampilkanLaporanBank({ mode, pokok, bulan, bunga, tanggalStr, rows, totalPokok, totalBunga, totalAngsuran, sisaAkhir }) {
  const labelMode = {
    flat: 'Flat / Tetap',
    efektif: 'Efektif',
    anuitas: 'Anuitas',
    konversi: 'Konversi Flat'
  };

  const section = document.getElementById('hasil-simulasi');
  if (section) section.style.display = 'block';

  const tglBase = parseTanggalInput(tanggalStr);
  const tglTampil = tglBase ? formatTanggalISO(tglBase) : '-';

  setTextAman('lap-modal', ': ' + formatRupiah(pokok));
  setTextAman('lap-tenor', `: ${bulan} Bulan`);
  setTextAman('lap-bunga', `: ${bunga} % / Tahun`);
  setTextAman('lap-tanggal', ': ' + tglTampil);
  setTextAman('lap-jenis', ': ' + (labelMode[mode] || mode));

  const awal = rows[0]?.angsuran ?? 0;
  const akhir = rows[rows.length - 1]?.angsuran ?? 0;
  setTextAman('lap-awal', ': ' + formatRupiah(awal));
  setTextAman('lap-akhir', ': ' + formatRupiah(akhir));

  const judulMap = {
    flat: 'TABEL ANGSURAN BUNGA FLAT',
    efektif: 'TABEL ANGSURAN BUNGA EFEKTIF',
    anuitas: 'TABEL ANGSURAN BUNGA ANUITAS'
  };

  renderJadwalStandar({
    judul: judulMap[mode] || 'TABEL ANGSURAN',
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
    { label: 'Angsuran Bulan 1', nilai: formatRupiah(rows[0]?.angsuran ?? 0) },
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

function hitungFlat(pokok, bulan, bungaTahunan, tanggalStr) {
  const bungaBulanan = pokok * (bungaTahunan / 100) / 12;
  const pokokBulanan = pokok / bulan;
  let sisa = pokok;
  let totalPokok = 0;
  let totalBunga = 0;
  let totalAngsuran = 0;
  const rows = [];

  for (let i = 1; i <= bulan; i++) {
    const angsuran = pokokBulanan + bungaBulanan;
    rows.push({
      no: i,
      tanggal: buatTanggalJadwal(tanggalStr, i),
      pokok: pokokBulanan,
      bunga: bungaBulanan,
      angsuran,
      sisa
    });
    sisa = Math.max(0, sisa - pokokBulanan);
    totalPokok += pokokBulanan;
    totalBunga += bungaBulanan;
    totalAngsuran += angsuran;
  }

  return {
    pokokTampil: pokokBulanan,
    bungaTampil: bungaBulanan,
    angsuranTampil: pokokBulanan + bungaBulanan,
    totalPokok,
    totalBunga,
    totalAngsuran,
    sisaAkhir: sisa,
    rows
  };
}

function hitungEfektif(pokok, bulan, bungaTahunan, tanggalStr) {
  const i = (bungaTahunan / 100) / 12;
  const pokokBulanan = pokok / bulan;
  let sisa = pokok;
  let totalPokok = 0;
  let totalBunga = 0;
  let totalAngsuran = 0;
  const rows = [];

  for (let t = 1; t <= bulan; t++) {
    const bunga = sisa * i;
    const angsuran = pokokBulanan + bunga;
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
    pokokTampil: pokokBulanan,
    bungaTampil: rows[0]?.bunga ?? 0,
    angsuranTampil: rows[0]?.angsuran ?? 0,
    totalPokok,
    totalBunga,
    totalAngsuran,
    sisaAkhir: sisa,
    rows
  };
}

function hitungAnuitas(pokok, bulan, bungaTahunan, tanggalStr) {
  const i = (bungaTahunan / 100) / 12;
  const angsuranTetap = i === 0
    ? pokok / bulan
    : pokok * (i / (1 - Math.pow(1 + i, -bulan)));

  let sisa = pokok;
  let totalPokok = 0;
  let totalBunga = 0;
  let totalAngsuran = 0;
  const rows = [];

  for (let t = 1; t <= bulan; t++) {
    const bunga = sisa * i;
    const pokokBulanan = angsuranTetap - bunga;
    rows.push({
      no: t,
      tanggal: buatTanggalJadwal(tanggalStr, t),
      pokok: pokokBulanan,
      bunga,
      angsuran: angsuranTetap,
      sisa
    });
    sisa = Math.max(0, sisa - pokokBulanan);
    totalPokok += pokokBulanan;
    totalBunga += bunga;
    totalAngsuran += angsuranTetap;
  }

  return {
    pokokTampil: rows[0]?.pokok ?? 0,
    bungaTampil: rows[0]?.bunga ?? 0,
    angsuranTampil: angsuranTetap,
    totalPokok,
    totalBunga,
    totalAngsuran,
    sisaAkhir: sisa,
    rows
  };
}

function renderTabelKonversi(pokok, bulan, bungaFlatTahunan, tanggalStr) {
  const effTahunan = (bungaFlatTahunan / 100) * ((2 * bulan) / (bulan + 1)) * 100;
  const flat = hitungFlat(pokok, bulan, bungaFlatTahunan, tanggalStr);
  const efektif = hitungEfektif(pokok, bulan, effTahunan, tanggalStr);
  const anuitas = hitungAnuitas(pokok, bulan, effTahunan, tanggalStr);

  const section = document.getElementById('hasil-simulasi');
  if (section) section.style.display = 'block';

  const tglBase = parseTanggalInput(tanggalStr);
  const tglTampil = tglBase ? formatTanggalISO(tglBase) : '-';

  setTextAman('lap-modal', ': ' + formatRupiah(pokok));
  setTextAman('lap-tenor', `: ${bulan} Bulan`);
  setTextAman('lap-bunga', `: ${bungaFlatTahunan} % / Tahun (Setara: ${formatPersen(effTahunan)})`);
  setTextAman('lap-tanggal', ': ' + tglTampil);
  setTextAman('lap-jenis', ': Konversi Flat ke Efektif & Anuitas');

  setTextAman('lap-awal', ': ' + formatRupiah(flat.angsuranTampil) + ' / bulan (Flat)');
  setTextAman('lap-akhir', ': ' + formatRupiah(anuitas.angsuranTampil) + ' / bulan (Anuitas)');

  setTextAman('judul-tabel', 'TABEL PERBANDINGAN & KONVERSI');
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

  const body = document.getElementById('body-tabel-angsuran');
  if (body) {
    body.innerHTML = `
      <tr>
        <td>Bunga Flat</td>
        <td>${formatPersen(bungaFlatTahunan)}</td>
        <td>${formatRupiah(flat.angsuranTampil)}</td>
        <td>${formatRupiah(flat.totalBunga)}</td>
        <td>${formatRupiah(flat.totalAngsuran)}</td>
      </tr>
      <tr>
        <td>Bunga Efektif (Setara)</td>
        <td>${formatPersen(effTahunan)}</td>
        <td>${formatRupiah(efektif.angsuranTampil)}</td>
        <td>${formatRupiah(efektif.totalBunga)}</td>
        <td>${formatRupiah(efektif.totalAngsuran)}</td>
      </tr>
      <tr>
        <td>Bunga Anuitas (Setara)</td>
        <td>${formatPersen(effTahunan)}</td>
        <td>${formatRupiah(anuitas.angsuranTampil)}</td>
        <td>${formatRupiah(anuitas.totalBunga)}</td>
        <td>${formatRupiah(anuitas.totalAngsuran)}</td>
      </tr>
    `;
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
    rows: [
      ['Bunga Flat', formatPersen(bungaFlatTahunan), Math.round(flat.angsuranTampil), Math.round(flat.totalBunga), Math.round(flat.totalAngsuran)],
      ['Bunga Efektif (Setara)', formatPersen(effTahunan), Math.round(efektif.angsuranTampil), Math.round(efektif.totalBunga), Math.round(efektif.totalAngsuran)],
      ['Bunga Anuitas (Setara)', formatPersen(effTahunan), Math.round(anuitas.angsuranTampil), Math.round(anuitas.totalBunga), Math.round(anuitas.totalAngsuran)]
    ]
  };
}

btnHitung?.addEventListener('click', () => {
  const mode = document.body.dataset.mode || 'flat';
  const pokok = ambilAngka(elModal?.value);
  const bulan = Number(elTenor?.value);
  const bunga = Number(elBunga?.value);
  const tanggalStr = elTanggal?.value || '';

  if (pokok <= 0 || bulan <= 0 || Number.isNaN(bunga) || bunga < 0) {
    alert('Isi jumlah pinjaman, jangka waktu, dan suku bunga dengan valid.');
    return;
  }

  if (mode === 'flat') {
    const h = hitungFlat(pokok, bulan, bunga, tanggalStr);
    tampilkanLaporanBank({ mode, pokok, bulan, bunga, tanggalStr, ...h });
  } else if (mode === 'efektif') {
    const h = hitungEfektif(pokok, bulan, bunga, tanggalStr);
    tampilkanLaporanBank({ mode, pokok, bulan, bunga, tanggalStr, ...h });
  } else if (mode === 'anuitas') {
    const h = hitungAnuitas(pokok, bulan, bunga, tanggalStr);
    tampilkanLaporanBank({ mode, pokok, bulan, bunga, tanggalStr, ...h });
  } else if (mode === 'konversi') {
    renderTabelKonversi(pokok, bulan, bunga, tanggalStr);
  }
});

function tutupInfoPanel() {
  const panel = document.getElementById('panel-info-samping');
  const btn = document.querySelector('.btn-ikon-info');
  if (panel) {
    panel.classList.remove('aktif');
    panel.setAttribute('hidden', '');
  }
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleInfoPanel(event) {
  event?.stopPropagation();
  const panel = document.getElementById('panel-info-samping');
  const btn = event?.currentTarget || document.querySelector('.btn-ikon-info');
  if (!panel) return;

  const akanAktif = !panel.classList.contains('aktif');
  panel.classList.toggle('aktif', akanAktif);
  if (akanAktif) {
    panel.removeAttribute('hidden');
  } else {
    panel.setAttribute('hidden', '');
  }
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
    const modeSekarang = document.body.dataset.mode || 'flat';
    if (draft && draft.mode === modeSekarang) {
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

