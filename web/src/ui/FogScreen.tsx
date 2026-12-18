import { useMemo, useRef, useState } from 'react'
import { createBrowserVoice } from '../adapters/voice'
import { adviceFor, bandLabel } from '../core/advice'
import { FOG_POSTED_LIMIT_KMH, useFogCamera, type FogSource } from './useFogCamera'

/**
 * UC1 fog camera: the phone looks at the road, estimates the visibility band
 * on the device and speaks a safe speed. Frames come from the fog simulator,
 * the live rear camera, or a recorded clip.
 */
export function FogScreen() {
  const [source, setSource] = useState<FogSource>({ kind: 'sim' })
  // A new key per source remounts the view, so no reading carries over between sources.
  const key = source.kind === 'file' ? source.url : source.kind
  return <FogView key={key} source={source} onSource={setSource} />
}

function FogView({
  source,
  onSource: setSource,
}: {
  source: FogSource
  onSource: (s: FogSource) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const voice = useMemo(() => createBrowserVoice(), [])
  const view = useFogCamera(source, canvasRef, videoRef, voice)
  const advice = view.band ? adviceFor(view.band, false, FOG_POSTED_LIMIT_KMH) : null

  return (
    <main className={`drive drive--${advice?.state ?? 'clear'}`}>
      <header className="drive__header">
        <span className="drive__vehicle">Fog camera</span>
        <span className="drive__place">On-device haze estimate</span>
      </header>

      <div className="fog__preview">
        <canvas ref={canvasRef} hidden={source.kind !== 'sim'} />
        <video ref={videoRef} playsInline muted hidden={source.kind === 'sim'} />
        {view.blocked && <p className="fog__blocked">Camera blocked: keeping the last reading</p>}
      </div>

      {view.error ? (
        <p className="drive__notice">{view.error}</p>
      ) : (
        <section className="advice">
          <p className="advice__label">Safe speed</p>
          <p className="advice__speed">{advice?.safeSpeedKmh ?? '--'}</p>
          <p className="advice__unit">km/h</p>
          <p className="advice__band">
            {view.band ? `Visibility ${bandLabel(view.band)}` : 'Looking at the road…'}
          </p>
        </section>
      )}

      <nav className="fog__sources">
        <button onClick={() => setSource({ kind: 'sim' })} aria-pressed={source.kind === 'sim'}>
          Simulated fog
        </button>
        <button
          onClick={() => setSource({ kind: 'camera' })}
          aria-pressed={source.kind === 'camera'}
        >
          Live camera
        </button>
        <label className="fog__file" aria-pressed={source.kind === 'file'}>
          Video file
          <input
            type="file"
            accept="video/*"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) setSource({ kind: 'file', url: URL.createObjectURL(file) })
            }}
          />
        </label>
      </nav>

      <footer className="drive__footer">
        <span>Haze score {view.score === null ? '--' : view.score.toFixed(2)}</span>
        {view.trueVisibilityM !== null && (
          <span>Simulator is drawing {Math.round(view.trueVisibilityM)} m visibility</span>
        )}
      </footer>
    </main>
  )
}
