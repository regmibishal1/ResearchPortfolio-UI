import { CERTIFICATIONS } from './resume'
import { SKILL_CATEGORIES } from './skills'

describe('resume data', () => {
  // The resume PDF prints a certification next to the skills it covers. Under
  // another name there it would get a second line and push the PDF to two pages.
  it('names each certification the same way in the skills list', () => {
    const highlights = SKILL_CATEGORIES.map((category) => category.highlight)
    for (const { name } of CERTIFICATIONS) {
      expect(highlights).toContain(name.replace(/^AWS Certified /, 'AWS '))
    }
  })
})
