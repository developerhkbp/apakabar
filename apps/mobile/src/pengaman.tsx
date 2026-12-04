import { Component, type ReactNode } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'

type Props = { children: ReactNode; judul?: string; kembali: () => void }
type State = { galat: Error | null }

/**
 * Penangkap galat tampilan: bila satu layar gagal digambar, aplikasi tidak tertutup paksa.
 * Pesan teknis ditampilkan agar bisa difoto dan dilaporkan.
 */
export class PengamanLayar extends Component<Props, State> {
  state: State = { galat: null }

  static getDerivedStateFromError(galat: Error): State {
    return { galat }
  }

  componentDidCatch(galat: Error, info: { componentStack?: string | null }) {
    console.error('Layar gagal:', galat, info.componentStack)
    this.setState({ galat: Object.assign(galat, { tumpukan: info.componentStack ?? '' }) })
  }

  render() {
    const g = this.state.galat
    if (!g) return this.props.children
    const tumpukan = ((g as Error & { tumpukan?: string }).tumpukan ?? '').trim().split('\n').slice(0, 12).join('\n')
    return (
      <View style={{ flex: 1, backgroundColor: '#F2F5F9', paddingTop: 70 }}>
        <ScrollView contentContainerStyle={{ padding: 22, gap: 12 }}>
          <Text style={{ fontSize: 21, fontWeight: '700', color: '#111B21' }}>{this.props.judul ?? 'Layar gagal dibuka'}</Text>
          <Text style={{ fontSize: 14.5, color: '#4A5A66', lineHeight: 21 }}>
            Mohon foto layar ini dan kirimkan ke admin ApaKabaR. Pesan Anda tetap aman di perangkat ini.
          </Text>
          <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 12, gap: 6 }}>
            <Text selectable style={{ fontSize: 13, color: '#B3261E', fontWeight: '700' }}>{g.name}: {g.message}</Text>
            {tumpukan ? <Text selectable style={{ fontSize: 11, color: '#4A5A66', fontFamily: 'Courier' }}>{tumpukan}</Text> : null}
          </View>
          <Pressable
            onPress={() => { this.setState({ galat: null }); this.props.kembali() }}
            style={{ backgroundColor: '#0B4F8A', borderRadius: 24, paddingVertical: 14, alignItems: 'center', marginTop: 6 }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Kembali</Text>
          </Pressable>
        </ScrollView>
      </View>
    )
  }
}
