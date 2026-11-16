// GET /api/goruntuisleme/analizler?limit=50&offset=0
// Kaydedilmiş analizlerin ÖZET listesi (büyük JSON alanları hariç). gi_analyses tablosunu
// service_role ile okur; tarayıcı veritabanına doğrudan erişmez.

const OZET_ALANLAR =
  'id,name,video_name,model,mode,frame_step,frame_count,processed_frames,duration_sec,processing_sec,total_transitions,totals,created_at'

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const limit = Math.min(Math.max(Number(q.limit) || 50, 1), 200)
  const offset = Math.max(Number(q.offset) || 0, 0)

  const { data, error, count } = await useSupabaseGoruntu()
    .from('gi_analyses')
    .select(OZET_ALANLAR, { count: 'exact' })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) throw goruntuDbHatasi(error)
  return { items: data ?? [], total: count ?? data?.length ?? 0, host: goruntuHost() }
})
