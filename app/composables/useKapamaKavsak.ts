// Aktif yol kapamalarının etkilediği sinyalize kavşaklar.
//
// ADM elektrik çalışmalarında eşleşme Python tarafında (150 m) yapılıyor; yol
// kapamalarında ise tarayıcıda hesaplanır: kapamanın kesin konumlu geometrisi
// (nokta/çizgi/alan) bir kavşağa KAPAMA_KAVSAK_ESIK_M metreden yakınsa kavşak işaretlenir.
// Yaklaşık (doğrulanamamış) parçalar yolun tamamını kapsayabildiği için hesaba katılmaz.

import type { Closure, ClosureGeometry, Kavsak, KapamaKavsakUyari } from '~/types/closure'

export const KAPAMA_KAVSAK_ESIK_M = 50

const R = 6371008.8 // Dünya yarıçapı (m)
const RAD = Math.PI / 180

type XY = [number, number]

// Kavşak çevresinde yerel düzlem izdüşümü (50 m ölçeğinde hata ihmal edilebilir)
function projeksiyon(lat0: number, lon0: number) {
  const kx = R * RAD * Math.cos(lat0 * RAD)
  const ky = R * RAD
  return (c: unknown): XY | null => {
    if (!Array.isArray(c) || typeof c[0] !== 'number' || typeof c[1] !== 'number') return null
    return [(c[0] - lon0) * kx, (c[1] - lat0) * ky] // GeoJSON: [lon, lat]
  }
}

// Orijinden (kavşak) [a, b] doğru parçasına uzaklık
function parcaUzaklik(a: XY, b: XY): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / l2)) : 0
  return Math.hypot(a[0] + t * dx, a[1] + t * dy)
}

function cizgiUzaklik(nokta: unknown, p: ReturnType<typeof projeksiyon>): number {
  if (!Array.isArray(nokta)) return Infinity
  const xy = nokta.map(p).filter((v): v is XY => !!v)
  if (xy.length === 1) return Math.hypot(xy[0]![0], xy[0]![1])
  let min = Infinity
  for (let i = 1; i < xy.length; i++) min = Math.min(min, parcaUzaklik(xy[i - 1]!, xy[i]!))
  return min
}

// Orijin halkanın içinde mi (ışın atma)
function halkaIcinde(halka: unknown, p: ReturnType<typeof projeksiyon>): boolean {
  if (!Array.isArray(halka)) return false
  const xy = halka.map(p).filter((v): v is XY => !!v)
  let ic = false
  for (let i = 0, j = xy.length - 1; i < xy.length; j = i++) {
    const [xi, yi] = xy[i]!
    const [xj, yj] = xy[j]!
    if (yi > 0 !== yj > 0 && 0 < ((xj - xi) * -yi) / (yj - yi) + xi) ic = !ic
  }
  return ic
}

function poligonUzaklik(halkalar: unknown, p: ReturnType<typeof projeksiyon>): number {
  if (!Array.isArray(halkalar) || !halkalar.length) return Infinity
  if (halkaIcinde(halkalar[0], p) && !halkalar.slice(1).some((h) => halkaIcinde(h, p))) return 0
  return Math.min(...halkalar.map((h) => cizgiUzaklik(h, p)))
}

function geometriUzaklik(g: ClosureGeometry, p: ReturnType<typeof projeksiyon>): number {
  const c = g.coordinates as unknown[] | undefined
  switch (g.type) {
    case 'Point': {
      const xy = p(c)
      return xy ? Math.hypot(xy[0], xy[1]) : Infinity
    }
    case 'MultiPoint':
    case 'LineString':
      return g.type === 'MultiPoint'
        ? Math.min(Infinity, ...(c ?? []).map((n) => geometriUzaklik({ type: 'Point', coordinates: n }, p)))
        : cizgiUzaklik(c, p)
    case 'MultiLineString':
      return Math.min(Infinity, ...(c ?? []).map((l) => cizgiUzaklik(l, p)))
    case 'Polygon':
      return poligonUzaklik(c, p)
    case 'MultiPolygon':
      return Math.min(Infinity, ...(c ?? []).map((pl) => poligonUzaklik(pl, p)))
    case 'GeometryCollection':
      return Math.min(Infinity, ...(g.geometries ?? []).map((alt) => geometriUzaklik(alt, p)))
    default:
      return Infinity
  }
}

// Kapamanın kesin konumlu geometrileri
function kesinGeometriler(c: Closure): ClosureGeometry[] {
  const parcalar = c.geocode_result?.parcalar
  if (parcalar?.length) {
    return parcalar.filter((p) => p.geometry && p.kesinlik === 'kesin').map((p) => p.geometry!)
  }
  if (c.geometry && c.geocode_result?.tam_eslesme !== false) return [c.geometry]
  return []
}

const tarihFormat = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul' })

function kapamaTarih(c: Closure): string {
  if (c.start_date && c.end_date) {
    const bas = tarihFormat.format(new Date(c.start_date))
    const bit = tarihFormat.format(new Date(c.end_date))
    return bas === bit ? bas : `${bas} – ${bit}`
  }
  return c.tarih_raw
}

export interface KapamaKavsakEslesme {
  // Kavşak kodu -> o kavşağı etkileyen kapamalar
  kavsagaGore: Record<string, KapamaKavsakUyari[]>
  // Kapama id -> etkilediği kavşaklar
  kapamayaGore: Record<number, KapamaKavsakUyari[]>
}

export function kapamaKavsakEslesmesi(
  closures: Closure[],
  kavsaklar: Kavsak[],
  esik = KAPAMA_KAVSAK_ESIK_M
): KapamaKavsakEslesme {
  const sonuc: KapamaKavsakEslesme = { kavsagaGore: {}, kapamayaGore: {} }
  if (!closures.length || !kavsaklar.length) return sonuc

  // Kaba ön eleme için eşiği derece cinsine çevir (enlem ~37°)
  const dLat = (esik / (R * RAD)) * 1.05
  const adaylar = closures
    .map((c) => ({ c, geos: kesinGeometriler(c) }))
    .filter((x) => x.geos.length)
    .map((x) => ({ ...x, kutu: sinirKutusu(x.geos) }))

  for (const k of kavsaklar) {
    if (!Number.isFinite(k.latitude) || !Number.isFinite(k.longitude)) continue
    const dLon = dLat / Math.cos(k.latitude * RAD)
    const p = projeksiyon(k.latitude, k.longitude)
    for (const { c, geos, kutu } of adaylar) {
      if (
        kutu &&
        (k.latitude < kutu.minLat - dLat || k.latitude > kutu.maxLat + dLat ||
          k.longitude < kutu.minLon - dLon || k.longitude > kutu.maxLon + dLon)
      ) continue
      const mesafe = Math.min(...geos.map((g) => geometriUzaklik(g, p)))
      if (mesafe > esik) continue
      const u: KapamaKavsakUyari = {
        closure_id: c.id,
        kavsak_kod: k.kod,
        kavsak_ad: k.ad,
        guzergah: c.guzergah_raw,
        neden: c.kapanma_nedeni_raw,
        tarih: kapamaTarih(c),
        mesafe_m: Math.round(mesafe)
      }
      ;(sonuc.kavsagaGore[k.kod] ??= []).push(u)
      ;(sonuc.kapamayaGore[c.id] ??= []).push(u)
    }
  }
  for (const liste of Object.values(sonuc.kapamayaGore)) liste.sort((a, b) => a.mesafe_m - b.mesafe_m)
  return sonuc
}

function sinirKutusu(geos: ClosureGeometry[]) {
  const kutu = { minLat: Infinity, maxLat: -Infinity, minLon: Infinity, maxLon: -Infinity }
  const gez = (v: unknown) => {
    if (!Array.isArray(v)) return
    if (typeof v[0] === 'number' && typeof v[1] === 'number') {
      kutu.minLon = Math.min(kutu.minLon, v[0])
      kutu.maxLon = Math.max(kutu.maxLon, v[0])
      kutu.minLat = Math.min(kutu.minLat, v[1])
      kutu.maxLat = Math.max(kutu.maxLat, v[1])
      return
    }
    v.forEach(gez)
  }
  const gezGeo = (g: ClosureGeometry) => {
    gez(g.coordinates)
    g.geometries?.forEach(gezGeo)
  }
  geos.forEach(gezGeo)
  return Number.isFinite(kutu.minLat) ? kutu : null
}
