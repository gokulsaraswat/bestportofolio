// Sample content for checking the public pages. Every slug starts with "sample-".
// The blog post is an unpublished draft. Projects and courses have no published flag, so they are public until removed.
// Also create-only upserts the real GATE 2027 project (slug gate-2027-cs-da,
// source of truth src/lib/gate-project.ts): update:{} never overwrites an
// admin-edited row, and --clean never deletes it (sample- prefix only).
// Seed:   npm run db:seed
// Remove: npm run db:seed -- --clean
import { PrismaClient } from '@prisma/client'

const PREFIX = 'sample-'
const db = new PrismaClient()

async function clean() {
  const where = { slug: { startsWith: PREFIX } }
  const [blogs, projects, courses] = await Promise.all([
    db.blogPost.deleteMany({ where }),
    db.project.deleteMany({ where }),
    db.course.deleteMany({ where }),
  ])
  console.table({ blogs: blogs.count, projects: projects.count, courses: courses.count })
}

async function seed() {
  await db.blogPost.upsert({
    where: { slug: 'sample-blog' },
    update: {},
    create: {
      title: 'Sample Blog Post',
      slug: 'sample-blog',
      excerpt: 'Placeholder post for page checks.',
      content: '# Sample Blog Post\n\nPlaceholder text.\n\n## Code\n\n```ts\nconsole.log("hello")\n```',
      tags: 'sample',
      category: 'Sample',
      published: false,
    },
  })

  await db.project.upsert({
    where: { slug: 'sample-project' },
    update: {},
    create: {
      title: 'Sample Project',
      slug: 'sample-project',
      description: 'Placeholder project for page checks.',
      shortDesc: 'Placeholder project',
      stack: JSON.stringify(['TypeScript', 'Next.js']),
      process: '1. Plan\n2. Build\n3. Ship',
      results: 'Placeholder results.',
    },
  })

  // GATE 2027 CS + DA — real personal project, create-only.
  await db.project.upsert({
    where: { slug: 'gate-2027-cs-da' },
    update: {},
    create: {
      title: 'GATE 2027 CS + DA',
      slug: 'gate-2027-cs-da',
      shortDesc: 'A personal GATE prep system — syllabus tracker, PYQ/test attempts, progress and settings in one calm, glass, phone-first app.',
      description: '## GATE 2027 CS + DA — prep, tracked properly\n\nA personal study system for GATE 2027 (Computer Science + Data Science & AI), built and iterated as a shared Muse Space (`gate-2027-cs-da`, hosted by Quinxot Aert) and showcased here as a portfolio project.\n\n### Features\n\n- **Syllabus tracker** — subjects and topics for CS + DA with per-topic progress.\n- **Tests & PYQs** — level attempts and full-paper attempts with saved state.\n- **Settings A–Z** — appearance, navigation order/renames, display customisation.\n- **Phone, tablet, laptop** — responsive flow per device, dark-main soft-green glass design.\n\n**Writer:** Gokul Saraswat · **Type:** Personal · **Tags:** GATE, CS, DA, EdTech, PWA, Responsive, Glass UI',
      banner: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1200&q=80',
      downloadLink: '/projects/gate-2027-cs-da',
      stack: JSON.stringify(['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Supabase', 'Vercel', 'PWA', 'Gemini AI']),
      screenshots: JSON.stringify([
        'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80',
      ]),
      role: 'Personal · Writer & builder — Gokul Saraswat',
      process: '1. Numbered screens/parts, take / don\'t-take decisions.\n2. UI-only iterations per device, preserving features/settings/attempts.\n3. Verify live on every tab and size.',
      results: 'Live shared Space used for daily GATE 2027 CS + DA preparation.',
      featured: true,
      complexity: 4,
      contributors: JSON.stringify([{ name: 'Gokul Saraswat', role: 'Writer & builder' }]),
      showTeam: true,
    },
  })

  const course = await db.course.upsert({
    where: { slug: 'sample-course' },
    update: {},
    create: { title: 'Sample Course', slug: 'sample-course', description: 'Placeholder course for page checks.' },
  })
  const chapters = [
    { title: 'Sample Chapter One', slug: 'sample-chapter-one', content: '# Chapter One\n\nPlaceholder text.', order: 0, sectionName: 'Basics' },
    { title: 'Sample Chapter Two', slug: 'sample-chapter-two', content: '# Chapter Two\n\nPlaceholder text.', order: 1, sectionName: 'Basics' },
  ]
  for (const ch of chapters) {
    const exists = await db.courseChapter.findFirst({ where: { courseId: course.id, slug: ch.slug } })
    if (!exists) await db.courseChapter.create({ data: { ...ch, courseId: course.id } })
  }

  console.log('Seeded sample-blog (draft), sample-project, sample-course (2 chapters); GATE 2027 create-only upsert done')
}

try {
  await (process.argv.includes('--clean') ? clean() : seed())
} catch (e) {
  console.error('SEED FAILED:', e.message)
  process.exitCode = 1
} finally {
  await db.$disconnect()
}
