import { requireNativeModule } from 'expo'

/** Paket prekey publik yang diunggah ke server (semua byte dalam base64). */
export type PaketPrekey = {
  deviceId: number
  regId: number
  identitas: string
  signedPreKey: { id: number; pub: string; sig: string }
  kyber: { id: number; pub: string; sig: string }
  oneTime: { id: number; pub: string }[]
}

/** Prekey lawan bicara dari server untuk memulai sesi (satu prekey sekali-pakai atau null). */
export type BundleLawan = Omit<PaketPrekey, 'oneTime'> & { nama: string; oneTime: { id: number; pub: string } | null }

export type Ciphertext = { jenis: number; isi: string }

type Native = {
  versi(): string
  /** Keamanan perangkat: root/jailbreak, mode pengembang & debug USB (dua terakhir khusus Android). */
  periksaPerangkat(): { root: boolean; modePengembang: boolean; debugUsb: boolean }
  /** Bukti integritas: Android → token Play Integrity (nonce = tantangan); iOS → App Attest (keyId + attestation base64). */
  buktiIntegritas(tantangan: string, nomorProyek: number): Promise<{ token?: string; keyId?: string; attestation?: string }>
  ada(): boolean
  daftar(jumlahOtp: number): Promise<PaketPrekey>
  buatPrekeyBaru(jumlah: number): Promise<{ id: number; pub: string }[]>
  jumlahPrekey(): number
  punyaSesi(dengan: string): boolean
  mulaiSesi(bundle: BundleLawan): Promise<void>
  enkripsi(untuk: string, teks: string): Promise<Ciphertext>
  dekripsi(dari: string, jenis: number, isi: string): Promise<string>
  buatKunciGrup(idGrup: string): Promise<string>
  terimaKunciGrup(dari: string, kunci: string): Promise<void>
  enkripsiGrup(idGrup: string, teks: string): Promise<string>
  dekripsiGrup(dari: string, isi: string): Promise<string>
  /** Token push perangkat ini: token FCM (Android) atau "apns:<hex>" (iOS). */
  tokenPush(): Promise<string>
  tujuanNotifikasi(): string | null
  /** Membuat saluran notifikasi pesan bersuara dering HKBP (Android 8+). */
  siapkanSaluranPesan(): void
  /** Brankas terenkripsi (Android Keystore) untuk data aplikasi. */
  simpan(nama: string, nilai: string): Promise<void>
  baca(nama: string): Promise<string | null>
  hapusSemua(): Promise<void>
  /** Enkripsi AES-256-GCM per 64 KB lalu unggah blob ke gateway. */
  unggahBerkas(sumber: string, url: string, token: string): Promise<{ id: string; kunci: string; iv: string; ukuran: number }>
  /** Unduh blob, dekripsi, simpan di penyimpanan privat aplikasi; mengembalikan jalur berkas. */
  unduhBerkas(url: string, token: string, kunci: string, iv: string, namaFile: string): Promise<string>
  /** JPEG kecil (data URI) dari foto/video. */
  thumbnail(sumber: string, video: boolean, maks: number): Promise<string | null>
  /** Ubah foto HEIC/HEIF ke JPEG; mengembalikan jalur berkas JPEG baru atau null bila gagal. */
  keJpeg(sumber: string): Promise<string | null>
  /** Simpan ke galeri (foto/video) atau folder Unduhan (dokumen), subfolder "Apa Kabar"; true bila berhasil. */
  simpanKeGaleri(sumber: string, nama: string, mime: string): Promise<boolean>
  /** Jumlah halaman PDF (0 bila gagal dibuka). */
  pdfJumlah(sumber: string): Promise<number>
  /** Render satu halaman PDF menjadi JPEG di cache. */
  pdfHalaman(sumber: string, indeks: number, lebar: number): Promise<{ uri: string; w: number; h: number } | null>
  ukuranBerkas(sumber: string): number
  /** Menghapus berkas di folder media aplikasi / cache (tidak ada di build lama). */
  hapusBerkas?(jalur: string): Promise<boolean>
  /** Salinan JPEG foto bertanda air (nama · nomor · waktu · kode pelacak); jalur tanpa file://, null bila gagal. */
  tandaiGambar(sumber: string, teks: string): Promise<string | null>
  /** Isi berkas sebagai base64 (untuk menandai PDF di JS). */
  bacaBase64(sumber: string): Promise<string>
  /** Tulis base64 ke berkas sementara bernama `nama`; mengembalikan jalur tanpa file://. */
  tulisBase64(data: string, nama: string): Promise<string>
  /** Khusus iOS: salinan berkas bernama asli (jalur tanpa file://) untuk lembar Bagikan. */
  salinDenganNama?(sumber: string, nama: string): Promise<string>
  /** Isi yang dibagikan dari aplikasi lain lewat menu Bagikan (dibaca sekali); uri kosong = berkas gagal disalin/terlalu besar. */
  bagikanMasuk(): Promise<{ teks: string; berkas: { uri: string; nama: string; mime: string; ukuran: number }[] } | null>
  /** Khusus iOS: layar sedang direkam / ditayangkan (AirPlay, mirroring). */
  sedangDirekam?(): Promise<boolean>
  /** Khusus iOS: `tangkapanLayar` (sesudah pengguna memotret layar) dan `perekamanLayar` (rekam/tayang layar mulai/berhenti). */
  addListener(nama: 'tangkapanLayar', f: () => void): { remove(): void }
  addListener(nama: 'perekamanLayar', f: (e: { direkam: boolean }) => void): { remove(): void }
}

export default requireNativeModule<Native>('SignalProtocol')
