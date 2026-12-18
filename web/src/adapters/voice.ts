/**
 * Spoken alerts. For now this uses the browser's built-in speech so the demo
 * works offline; the plan is pre-generated Polly clips (and recorded clips for
 * languages Polly lacks) served from S3.
 * TODO(akanksha): switch to Polly clips from S3, see docs/tech-debt.md.
 */
export interface Voice {
  /** Speaks a line. Urgent lines cut off whatever is being said. */
  say(text: string, urgent?: boolean): void
}

export function createBrowserVoice(lang = 'en-IN'): Voice {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  return {
    say(text, urgent = false) {
      if (!synth) return
      if (urgent) synth.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = lang
      utterance.rate = 1.05
      synth.speak(utterance)
    },
  }
}

/** A voice that stays silent, for muted demo panes. */
export const silentVoice: Voice = { say() {} }
