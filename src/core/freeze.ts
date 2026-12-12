import { Decoder } from './decoder'
import { draw } from './composition'
import type { Files, Project, Sequence } from './model'

/** Bake one composed frame at the native dimensions, independent of monitor zoom and proxies. */
export async function freeze(p: Project, s: Sequence, files: Files, frame: number) {
  const decoder = new Decoder(p, files)
  const screen = document.createElement('canvas')
  screen.width = s.width
  screen.height = s.height
  try {
    const sources = await decoder.sources(s, frame)
    draw(screen, s, frame, sources)
    const blob = await new Promise<Blob>((resolve, reject) =>
      screen.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG'))), 'image/png'),
    )
    return new File([blob], s.name + '-' + frame + '.png', { type: 'image/png' })
  } finally {
    decoder.close()
    screen.width = 0
  }
}
