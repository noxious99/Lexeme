/* Saying a word aloud. About half the list has a recording; the browser's
   own voice covers the rest, so the button always does something. */

let playing: HTMLAudioElement | null = null

export function hush() {
  playing?.pause()
  playing = null
  if ('speechSynthesis' in window) speechSynthesis.cancel()
}

/** Speaks text and resolves when it is finished, or straight away if this
    browser has no voice. */
export function speak(text: string, rate = 0.95): Promise<void> {
  if (!('speechSynthesis' in window)) return Promise.resolve()
  return new Promise((done) => {
    const line = new SpeechSynthesisUtterance(text)
    line.lang = 'en-US'
    line.rate = rate
    line.onend = () => done()
    line.onerror = () => done()
    speechSynthesis.speak(line)
  })
}

export async function pronounce(word: { word: string; audio: string }): Promise<void> {
  hush()
  if (word.audio) {
    const audio = new Audio(word.audio)
    playing = audio
    try {
      await audio.play()
      await new Promise<void>((done) => {
        audio.onended = audio.onpause = audio.onerror = () => done()
      })
      return
    } catch {
      /* a dead link, or no network: fall through to the voice */
      if (playing !== audio) return
    }
  }
  await speak(word.word, 0.85)
}
