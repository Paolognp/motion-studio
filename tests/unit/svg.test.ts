import { describe, expect, it } from 'vitest'
import { geometricSVG } from '../../src/core/svg'

const box = (content: string) => '<svg width="96" height="64">' + content + '</svg>'
const rect = '<rect width="96" height="64" fill="#DEF"/>'
describe('static SVG geometry import', () => {
  it('reconstructs shapes from allowlisted values only', () => {
    const source =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="96px" height="64px" viewBox="0, 0, 48, 32">' +
      '<g fill="white" opacity=".50">' +
      rect +
      '<circle cx="4" cy="4" r="2"/><line stroke="#c21" x1="1" y1="1" x2="12" y2="18"/>' +
      '<ellipse rx="4" ry="8"/><polygon points="1,1 8,1 8,8"/>' +
      '<polyline points="1,1 2,2" fill="none" stroke="blue"></polyline></g></svg>'
    const safe = geometricSVG(source)
    expect(safe.width).toBe(96)
    expect(safe.height).toBe(64)
    expect(safe.xml).toContain('fill="#def"')
    expect(safe.xml).toContain('points="1 1 8 1 8 8"')
    expect(safe.xml).toContain('opacity="0.5"')
    expect(geometricSVG(safe.xml)).toEqual(safe)
    expect(geometricSVG('<svg viewBox="0 0 20 10">' + rect + '</svg>').height).toBe(10)
  })
  it('rejects unsupported documents, attributes, references, declarations and malformed markup', () => {
    const cases = [
      '<svg><line/></svg>',
      '<svg width="2049" height="1">' + rect + '</svg>',
      '<svg width="5" width="7" height="1">' + rect + '</svg>',
      '<svg width="-1" height="1">' + rect + '</svg>',
      '<svg viewBox="0 0 3000 4">' + rect + '</svg>',
      '<svg viewBox="0,0,0,4">' + rect + '</svg>',
      '<svg xmlns="urn:other" width="1" height="1">' + rect + '</svg>',
      '<!DOCTYPE svg>' + box(rect),
      '<?xml-stylesheet?>' + box(rect),
      box(rect) + box(rect),
      box(rect) + 'tail',
      box('<!-- description -->' + rect),
      box('<svg>' + rect + '</svg>'),
      box('<line></rect>'),
      box('<g>' + rect),
      box('<rect/>'),
      box('<ellipse rx="1"/>'),
      box('<circle r="0"/>'),
      box('<polygon points="1,2,3"/>'),
      box('<polyline points="1,2,3,,4"/>'),
      box('<line stroke-width="1e7"/>'),
      box('<line stroke="url(#paint)"/>'),
      box('<line stroke="&amp;"/>'),
      box('<line stroke="red" style="display:none"/>'),
      box('<line x1="3"y1="4"/>'),
      box('<line x1="-50000"/>'),
      box('<line href="#other"/>'),
      box('<line onload=""/>'),
      box('<path d="M0 0H1"/>'),
      box('<use/>'),
      box('<image/>'),
      box('<style/>'),
      box('<animate/>'),
      box('<foreignObject/>'),
      box('<script/>'),
      box('<text>word</text>'),
      box('<g>'.repeat(8) + rect + '</g>'.repeat(8)),
      box(rect.repeat(257)),
      box('<polygon points="' + '1,2 '.repeat(257) + '"/>'),
      box(' '.repeat(262144) + rect),
      '<svg width="2048" height="2048">' + rect.repeat(40) + '</svg>',
    ]
    for (const source of cases) expect(() => geometricSVG(source), source.slice(0, 100)).toThrow()
  })
})
