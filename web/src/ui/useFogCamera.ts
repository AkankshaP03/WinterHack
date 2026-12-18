import { useEffect, useState, type RefObject } from 'react'
import type { Voice } from '../adapters/voice'
import { adviceFor } from '../core/advice'
import { HAZE_FRAME_WIDTH_PX, HAZE_SAMPLE_INTERVAL_MS } from '../core/constants'
import { createBandTracker, hazeReading, type Frame } from '../core/haze'
import type { FogBand } from '../core/types'
import { renderFogScene, simulatedVisibilityM } from '../replay/fogScene'

/** Where frames come from. The simulator needs no camera and is safe to demo anywhere. */
export type FogSource = { kind: 'sim' } | { kind: 'camera' } | { kind: 'file'; url: string }

export interface FogView {
  band: FogBand | null
  score: number | null
  blocked: boolean
  /** Only for the simulator: the visibility it is drawing, to compare with the estimate. */
  trueVisibilityM: number | null
  error: string | null
}

/** No fog advice applies above this; the demo uses an expressway limit. */
const POSTED_LIMIT_KMH = 100

/**
 * Samples frames twice a second, scores the haze on the phone and keeps a
 * steady visibility band. Speaks the advice whenever the band changes.
 * Nothing leaves the device and no frame is stored (FogLine rule 5).
 */
export function useFogCamera(
  source: FogSource,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  videoRef: RefObject<HTMLVideoElement | null>,
  voice: Voice,
): FogView {
  const [view, setView] = useState<FogView>({
    band: null,
    score: null,
    blocked: false,
    trueVisibilityM: null,
    error: null,
  })

  useEffect(() => {
    const push = createBandTracker()
    const video = videoRef.current
    const scratch = document.createElement('canvas')
    let stream: MediaStream | null = null
    let lastBand: FogBand | null = null
    let cancelled = false
    const startMs = Date.now()

    if (source.kind === 'camera' && video) {
      navigator.mediaDevices
        ?.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        .then((s) => {
          if (cancelled) return s.getTracks().forEach((t) => t.stop())
          stream = s
          video.srcObject = s
          void video.play()
        })
        .catch(() =>
          setView((v) => ({
            ...v,
            error: 'Camera not available. Allow camera access, or use the simulator.',
          })),
        )
    } else if (source.kind === 'file' && video) {
      video.srcObject = null
      video.src = source.url
      video.loop = true
      video.muted = true
      void video.play()
    }

    /** One frame, scaled to the scoring width. */
    const grab = (tS: number): { frame: Frame; trueVisibilityM: number | null } | null => {
      if (source.kind === 'sim') {
        const v = simulatedVisibilityM(tS)
        const frame = renderFogScene(v, tS)
        const canvas = canvasRef.current
        if (canvas) {
          canvas.width = frame.width
          canvas.height = frame.height
          canvas
            .getContext('2d')
            ?.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0)
        }
        return { frame, trueVisibilityM: v }
      }
      if (!video || video.readyState < 2 || !video.videoWidth) return null
      const w = HAZE_FRAME_WIDTH_PX
      const h = Math.round((w * video.videoHeight) / video.videoWidth)
      scratch.width = w
      scratch.height = h
      const ctx = scratch.getContext('2d', { willReadFrequently: true })
      if (!ctx) return null
      ctx.drawImage(video, 0, 0, w, h)
      const img = ctx.getImageData(0, 0, w, h)
      return { frame: { width: w, height: h, data: img.data }, trueVisibilityM: null }
    }

    const tick = () => {
      const tS = (Date.now() - startMs) / 1000
      const grabbed = grab(tS)
      if (!grabbed) return
      const reading = hazeReading(grabbed.frame)
      const state = push(Date.now(), reading)
      if (state.band !== lastBand) {
        const spoken = adviceFor(state.band, false, POSTED_LIMIT_KMH).spoken
        // Speak only when something changes; a clear road needs no words.
        if (spoken) voice.say(spoken)
        lastBand = state.band
      }
      setView({
        band: state.band,
        score: reading.score,
        blocked: state.blocked,
        trueVisibilityM: grabbed.trueVisibilityM,
        error: null,
      })
    }

    tick()
    const timer = window.setInterval(tick, HAZE_SAMPLE_INTERVAL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
      if (video) {
        video.pause()
        video.srcObject = null
      }
    }
  }, [source, canvasRef, videoRef, voice])

  return view
}

export const FOG_POSTED_LIMIT_KMH = POSTED_LIMIT_KMH
