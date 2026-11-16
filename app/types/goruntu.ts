// Görüntü İşleme API'sinin (FastAPI) döndürdüğü veri şekilleri.

export interface VideoInfo {
  id: string
  name: string
  size_bytes: number
  width: number
  height: number
  fps: number
  frame_count: number
  duration_sec: number
  suggested_frame_step: number
}

export interface AreaPoly {
  name: string
  points: [number, number][]
}

export interface AreasResponse {
  frame_width: number
  frame_height: number
  areas: AreaPoly[]
}

export interface TemplateInfo {
  name: string
  frame_width: number | null
  frame_height: number | null
  area_count: number
}

export interface ModelInfo {
  id: string
  name: string
  custom_name: boolean
  kind: string
  size_bytes: number
  origin: string
  active: boolean
}

export interface ModelsResponse {
  models: ModelInfo[]
  active: string
  active_name: string
  path_register_enabled: boolean
}

export interface ModelClasses {
  id: string
  names: string[]
  selected: string[]
  custom: boolean
  warning: string | null
}

export type SessionState = 'starting' | 'running' | 'paused' | 'finished' | 'stopped' | 'error'

export interface SessionStatus {
  id: string
  video_id: string
  video_name: string
  mode: 'live' | 'fast'
  frame_step: number
  state: SessionState
  message: string
  warning: string | null
  frame_idx: number
  frame_count: number
  progress: number | null
  fps: number
  elapsed_sec: number
  eta_sec: number | null
  source_fps: number
  width: number
  height: number
  saved_record_id: number | null
}

export interface TransitionRow {
  from: string
  to: string
  count: number
  by_class: Record<string, number>
}

export interface ZoneVisitRow {
  area: string
  count: number
  current: number
  by_class: Record<string, number>
}

export interface Counts {
  version: number
  total?: number
  transitions: TransitionRow[]
  zone_visits: ZoneVisitRow[]
  totals: Record<string, number>
}

export interface AnalysisSummary {
  id: number
  name: string
  video_name: string | null
  model: string | null
  mode: 'live' | 'fast' | null
  frame_step: number | null
  frame_count: number | null
  processed_frames: number | null
  duration_sec: number | null
  processing_sec: number | null
  total_transitions: number
  totals: Record<string, number>
  created_at: string
}

export interface AnalysisRecord extends AnalysisSummary {
  source_fps: number | null
  width: number | null
  height: number | null
  transitions: TransitionRow[]
  zone_visits: Omit<ZoneVisitRow, 'current'>[]
  areas: AreaPoly[]
  settings: Record<string, unknown>
}

export interface StorageInfo {
  kind: 'supabase'
  label: string
}

export interface ExportJob {
  state: 'idle' | 'running' | 'done' | 'error'
  model?: string
  format?: string
  message?: string
  output?: string
}

export interface SettingsResponse {
  settings: {
    count_conf: number
    iou: number
    tracker: string
    mode: string
    fps_limit: number
    realtime_sync: boolean
    brightness: number
    min_frames_in_zone: number
    trace_length: number
    device: string
    half: boolean
    allowed_classes: string[]
    stream_max_width: number
    jpeg_quality: number
  }
  choices: { tracker: string[], mode: string[], device: string[] }
}
