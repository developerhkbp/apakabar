import { useCallback, useRef, useState } from 'react'
import { RefreshControl } from 'react-native'
import { HIJAU_TUA } from './gaya'

const jeda = (ms: number) => new Promise(r => setTimeout(r, ms))

/**
 * Tarik ke bawah untuk menyegarkan. Mengembalikan elemen `RefreshControl` untuk prop `refreshControl`
 * pada FlatList/ScrollView. Putaran tampil minimal sebentar supaya tarikan selalu terasa ada hasilnya,
 * juga untuk layar yang datanya tersimpan di HP (penyegaran cepat). Galat ditangani oleh `muat` sendiri.
 */
export function useTarikSegarkan(muat: () => unknown) {
  const [segar, setSegar] = useState(false)
  const muatRef = useRef(muat)
  muatRef.current = muat
  const jalankan = useCallback(async () => {
    setSegar(true)
    try {
      await Promise.all([Promise.resolve(muatRef.current()), jeda(700)])
    } catch { /* pesan galat ditampilkan oleh layar masing-masing */ } finally {
      setSegar(false)
    }
  }, [])
  return <RefreshControl refreshing={segar} onRefresh={jalankan} colors={[HIJAU_TUA]} tintColor={HIJAU_TUA} progressBackgroundColor="#fff" />
}
