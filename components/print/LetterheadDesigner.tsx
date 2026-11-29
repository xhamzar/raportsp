'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import {
  Building2,
  Check,
  ImagePlus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  applyLetterheadPreset,
  DEFAULT_LETTERHEAD_CONFIG,
  LETTERHEAD_PRESET_OPTIONS,
  resolveLetterheadLines,
  type LetterheadBorderStyle,
  type LetterheadConfig,
  type LetterheadFontStyle,
  type LetterheadPresetKey,
  type LetterheadScale,
  type LetterheadTextAlign,
} from '@/lib/letterhead';
import { KopSekolah, type PrintSchoolInfo } from '@/components/print/RaporDocumentSheets';
import { Button, Input, Select, ToggleSwitch } from '@/components/ui/Primitives';

interface LetterheadDesignerProps {
  mode: 'full' | 'compact';
  school: PrintSchoolInfo;
  config: LetterheadConfig;
  showLetterhead: boolean;
  canUpdateSchool: boolean;
  onChangeConfig: (next: LetterheadConfig) => void;
  onToggleShowLetterhead?: (next: boolean) => void;
  onSaveConfig?: (config: LetterheadConfig) => Promise<void> | void;
  onUploadLogo?: (type: 'regional_logo' | 'school_logo', file: File | null) => Promise<void>;
  onDeleteLogo?: (type: 'regional_logo' | 'school_logo') => Promise<void>;
  assetBusy?: string | null;
  savingConfig?: boolean;
  assetVersion?: number;
  onClose?: () => void;
}

export function LetterheadDesigner({
  mode,
  school,
  config,
  showLetterhead,
  canUpdateSchool,
  onChangeConfig,
  onToggleShowLetterhead,
  onSaveConfig,
  onUploadLogo,
  onDeleteLogo,
  assetBusy,
  savingConfig,
  assetVersion,
  onClose,
}: LetterheadDesignerProps) {
  const regionalInputRef = useRef<HTMLInputElement>(null);
  const schoolLogoInputRef = useRef<HTMLInputElement>(null);

  const autoLines = resolveLetterheadLines(school, {
    ...config,
    customLine1: '',
    customSubLine: '',
    customSchoolName: '',
    customAddress: '',
    customContact: '',
  });

  const previewSchool: PrintSchoolInfo = {
    ...school,
    showLetterhead,
    letterheadConfigOverride: config,
  };

  const handlePresetClick = (presetKey: LetterheadPresetKey) => {
    onChangeConfig(applyLetterheadPreset(presetKey, config));
  };

  const handleReset = () => {
    onChangeConfig({ ...DEFAULT_LETTERHEAD_CONFIG });
  };

  const regionalPreviewSrc = school.regionalLogoPath
    ? `/api/school/assets?type=regional_logo&v=${encodeURIComponent(
        String(assetVersion || school.regionalLogoPath)
      )}`
    : null;
  const schoolLogoPreviewSrc = school.schoolLogoPath
    ? `/api/school/logo?v=${encodeURIComponent(
        String(assetVersion || school.schoolLogoPath)
      )}`
    : `/api/school/logo${assetVersion ? `?v=${assetVersion}` : ''}`;

  return (
    <div
      className={
        mode === 'full'
          ? 'bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5'
          : 'bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-4'
      }
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#0F2942] dark:text-blue-400 shrink-0" />
            {mode === 'full'
              ? 'Kop Surat Resmi (Permendagri No. 1 Tahun 2023 & Kustom)'
              : 'Pengaturan Cepat Kop Surat'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-3xl leading-relaxed">
            {mode === 'full'
              ? 'Diterapkan ke seluruh dokumen ber-kop (Biodata, Daftar Penerima Rapor, Jurnal Mengajar, Buku Tamu, Presensi Guru, dan Laporan TPP). Matikan saklar bila mencetak di atas kertas kop surat fisik.'
              : 'Sesuaikan preset, teks instansi, logo, dan garis pembatas kop surat secara langsung pada pratinjau dokumen cetak.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onToggleShowLetterhead && (
            <ToggleSwitch
              size={mode === 'compact' ? 'sm' : 'md'}
              checked={showLetterhead}
              disabled={(mode === 'full' && !canUpdateSchool) || assetBusy === 'toggle'}
              onChange={onToggleShowLetterhead}
              label={showLetterhead ? 'On' : 'Off'}
            />
          )}
          {mode === 'compact' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel kop surat"
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dual Logo Upload Section (Full Mode in Pengaturan) */}
      {mode === 'full' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
          {/* Lambang Daerah (Kiri) */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 bg-slate-50/50 dark:bg-slate-900/30">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Lambang Daerah / Pemda (Sisi Kiri)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Logo Pemerintah Provinsi/Kabupaten/Kota atau Yayasan sesuai Permendagri 2023.
                </p>
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Posisi Kiri
              </span>
            </div>

            <div className="h-24 rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1424] flex items-center justify-center p-2">
              {regionalPreviewSrc ? (
                <img
                  src={regionalPreviewSrc}
                  alt="Lambang Daerah"
                  referrerPolicy="no-referrer"
                  className="max-h-20 max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400 text-center px-3">
                  Belum ada Lambang Daerah. Unggah logo Pemda PNG/JPG/WebP (maks. 2 MB).
                </span>
              )}
            </div>

            {canUpdateSchool && onUploadLogo && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={regionalInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = '';
                    void onUploadLogo('regional_logo', file);
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={assetBusy === 'regional_logo'}
                  onClick={() => regionalInputRef.current?.click()}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {school.regionalLogoPath ? 'Ganti Lambang Daerah' : 'Unggah Lambang Daerah'}
                </Button>
                {school.regionalLogoPath && onDeleteLogo && (
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={assetBusy === 'regional_logo'}
                    onClick={() => void onDeleteLogo('regional_logo')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Logo Sekolah (Kanan) */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 bg-slate-50/50 dark:bg-slate-900/30">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Logo Sekolah (Sisi Kanan)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Logo resmi satuan pendidikan. Otomatis dipakai juga pada sampul rapor dan piagam.
                </p>
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Posisi Kanan
              </span>
            </div>

            <div className="h-24 rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1424] flex items-center justify-center p-2">
              <img
                src={schoolLogoPreviewSrc}
                alt="Logo Sekolah"
                referrerPolicy="no-referrer"
                className="max-h-20 max-w-full object-contain"
              />
            </div>

            {canUpdateSchool && onUploadLogo && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={schoolLogoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = '';
                    void onUploadLogo('school_logo', file);
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={assetBusy === 'school_logo'}
                  onClick={() => schoolLogoInputRef.current?.click()}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Ganti Logo Sekolah
                </Button>
                {school.schoolLogoPath && onDeleteLogo && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={assetBusy === 'school_logo'}
                    onClick={() => void onDeleteLogo('school_logo')}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Logo Bawaan
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Preset Selection */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Pilih Preset Tata Letak Kop Surat
          </span>
          {mode === 'compact' && (
            <Link
              href="/pengaturan?tab=dokumen"
              className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
            >
              Unggah Lambang Daerah & Logo Sekolah →
            </Link>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {LETTERHEAD_PRESET_OPTIONS.map((opt) => {
            const active = config.preset === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => handlePresetClick(opt.key)}
                className={`text-left rounded-md border px-3 py-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1D4ED8] bg-blue-50/70 dark:bg-blue-950/30 dark:border-blue-500'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {opt.label}
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Text & Style Controls */}
      <div className="space-y-4 pt-1 border-t border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-3">
          <Input
            label="Baris 1 (Instansi / Pemda / Yayasan)"
            value={config.customLine1}
            placeholder={autoLines.line1}
            onChange={(e) =>
              onChangeConfig({ ...config, customLine1: e.target.value })
            }
          />
          <Input
            label="Baris 1b Opsional (Mis. Dinas Pendidikan)"
            value={config.customSubLine}
            placeholder="Kosongkan agar langsung Nama Sekolah"
            onChange={(e) =>
              onChangeConfig({ ...config, customSubLine: e.target.value })
            }
          />
          <Input
            label="Baris 2 (Nama Sekolah Kustom)"
            value={config.customSchoolName}
            placeholder={autoLines.schoolName}
            onChange={(e) =>
              onChangeConfig({ ...config, customSchoolName: e.target.value })
            }
          />
          <div className="md:col-span-2 lg:col-span-2">
            <Input
              label="Baris 3 (Alamat Lengkap Kustom)"
              value={config.customAddress}
              placeholder={autoLines.addressLine}
              onChange={(e) =>
                onChangeConfig({ ...config, customAddress: e.target.value })
              }
            />
          </div>
          <Input
            label="Baris 4 (Kontak Resmi Kustom)"
            value={config.customContact}
            placeholder={autoLines.contactLine || 'Telepon ..., Faksimile ..., Laman ..., Pos-el ...'}
            onChange={(e) =>
              onChangeConfig({ ...config, customContact: e.target.value })
            }
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <Select
            label="Garis Pembatas Bawah"
            value={config.borderStyle}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                borderStyle: e.target.value as LetterheadBorderStyle,
              })
            }
          >
            <option value="permendagri_solid">Tunggal Tebal (Permendagri)</option>
            <option value="double_classic">Ganda Tebal-Tipis (Klasik)</option>
            <option value="single_thin">Tunggal Tipis</option>
            <option value="none">Tanpa Garis</option>
          </Select>

          <Select
            label="Gaya Huruf"
            value={config.fontStyle}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                fontStyle: e.target.value as LetterheadFontStyle,
              })
            }
          >
            <option value="sans">Sans-Serif Resmi</option>
            <option value="serif">Serif Klasik</option>
          </Select>

          <Select
            label="Ukuran Nama Sekolah"
            value={config.schoolNameSize}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                schoolNameSize: e.target.value as LetterheadScale,
              })
            }
          >
            <option value="sm">Ringkas</option>
            <option value="md">Standar</option>
            <option value="lg">Besar</option>
          </Select>

          <Select
            label="Ukuran Logo"
            value={config.logoSize}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                logoSize: e.target.value as LetterheadScale,
              })
            }
          >
            <option value="sm">Kecil</option>
            <option value="md">Sedang</option>
            <option value="lg">Besar</option>
          </Select>

          <Select
            label="Perataan Teks"
            value={config.textAlign}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                textAlign: e.target.value as LetterheadTextAlign,
              })
            }
          >
            <option value="center">Rata Tengah</option>
            <option value="left">Rata Kiri</option>
          </Select>
        </div>

        {/* Toggle Elements */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700 dark:text-slate-300">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showLeftLogo}
              onChange={(e) =>
                onChangeConfig({ ...config, showLeftLogo: e.target.checked })
              }
              className="rounded border-slate-300"
            />
            Logo Kiri (Daerah)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showRightLogo}
              onChange={(e) =>
                onChangeConfig({ ...config, showRightLogo: e.target.checked })
              }
              className="rounded border-slate-300"
            />
            Logo Kanan (Sekolah)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showFax}
              onChange={(e) =>
                onChangeConfig({ ...config, showFax: e.target.checked })
              }
              className="rounded border-slate-300"
            />
            Tampilkan Faksimile
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showWebsite}
              onChange={(e) =>
                onChangeConfig({ ...config, showWebsite: e.target.checked })
              }
              className="rounded border-slate-300"
            />
            Tampilkan Laman
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showEmail}
              onChange={(e) =>
                onChangeConfig({ ...config, showEmail: e.target.checked })
              }
              className="rounded border-slate-300"
            />
            Tampilkan Pos-el
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showNpsn}
              onChange={(e) =>
                onChangeConfig({ ...config, showNpsn: e.target.checked })
              }
              className="rounded border-slate-300"
            />
            Sertakan NPSN
          </label>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Button type="button" size="sm" variant="secondary" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ke Bawaan Permendagri
          </Button>
          <div className="flex items-center gap-2">
            {mode === 'compact' && !canUpdateSchool && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Perubahan berlaku untuk pratinjau & ekspor PDF sesi ini
              </span>
            )}
            {canUpdateSchool && onSaveConfig && (
              <Button
                type="button"
                size="sm"
                loading={savingConfig}
                onClick={() => void onSaveConfig(config)}
              >
                <Save className="w-3.5 h-3.5" />
                {mode === 'compact' ? 'Simpan ke Pengaturan Sekolah' : 'Simpan Desain Kop Surat'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Live Preview (Full Mode) */}
      {mode === 'full' && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pratinjau Kop Surat pada Kertas Putih A4
          </p>
          <div className="bg-white text-black border border-slate-200 rounded-md p-5">
            {showLetterhead ? (
              <KopSekolah school={previewSchool} compactPreview />
            ) : (
              <p className="text-xs text-slate-500 text-center py-3">
                Kop surat dinonaktifkan — bagian kop surat disembunyikan pada dokumen cetak ber-kop.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
