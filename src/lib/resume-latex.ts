/**
 * LaTeX resume generated from the live profile settings (Ft: "LaTeX
 * made"). Pure string builder — admin downloads resume.tex, compiles
 * anywhere (Overleaf), uploads the PDF back or links Drive.
 */

export interface ResumeProfile {
  name?: string
  occupation?: string
  company?: string
  email?: string
  phone?: string
  location?: string
  bio?: string
  aboutSummary?: string
  githubUrl?: string
  linkedinUrl?: string
  websiteUrl?: string
  skills?: string
  certifications?: string
}

const esc = (v: string) =>
  v.replace(/\\/g, '\\textbackslash{}').replace(/([&%$#_{}])/g, '\\$1').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}')

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

function skillLines(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((entry) => {
      if (typeof entry === 'string') return [entry]
      if (entry && typeof entry === 'object') {
        const category = str((entry as Record<string, unknown>).category)
        const skills = (entry as Record<string, unknown>).skills
        const list = Array.isArray(skills) ? skills.filter((x): x is string => typeof x === 'string') : []
        if (list.length) return [category ? `\\textbf{${esc(category)}:} ${list.map(esc).join(', ')}` : list.map(esc).join(', ')]
      }
      return []
    })
  } catch {
    return []
  }
}

function certLines(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((c) =>
      c && typeof c === 'object' && typeof (c as Record<string, unknown>).name === 'string'
        ? [esc((c as Record<string, string>).name)]
        : [],
    )
  } catch {
    return []
  }
}

export function buildResumeLatex(p: ResumeProfile): string {
  const name = esc(str(p.name) || 'Gokul Saraswat')
  const role = esc([str(p.occupation), str(p.company)].filter(Boolean).join(' — '))
  const contact = [str(p.email), str(p.phone), str(p.location), str(p.githubUrl), str(p.linkedinUrl), str(p.websiteUrl)]
    .filter(Boolean).map(esc).join(' \\textbar\\ ')
  const summary = esc(str(p.aboutSummary) || str(p.bio))
  const skills = skillLines(str(p.skills))
  const certs = certLines(str(p.certifications))
  return `\\documentclass[11pt,a4paper]{article}
\\usepackage[margin=1.8cm]{geometry}
\\usepackage{hyperref}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\hypersetup{colorlinks=true,urlcolor=teal}
\\titleformat{\\section}{\\large\\bfseries}{}{0em}{}[\\titlerule]
\\pagestyle{empty}
\\begin{document}
\\begin{center}
{\\LARGE \\textbf{${name}}}\\\\[2pt]
${role ? `{\\large ${role}}\\\\[2pt]\n` : ''}${contact ? `{\\small ${contact}}\n` : ''}\\end{center}
${summary ? `\\section*{Summary}\n${summary}\n` : ''}${skills.length ? `\\section*{Skills}\n\\begin{itemize}[leftmargin=*,itemsep=1pt]\n${skills.map((s) => `\\item ${s}`).join('\n')}\n\\end{itemize}\n` : ''}${certs.length ? `\\section*{Certifications}\n\\begin{itemize}[leftmargin=*,itemsep=1pt]\n${certs.map((c) => `\\item ${c}`).join('\n')}\n\\end{itemize}\n` : ''}\\end{document}
`
}
