/**
 * Site chrome languages (Ft): EN / HI / ES / ZH / JA fully for nav
 * chrome, plus an Indian languages section. Content (blogs/courses)
 * stays in its written language; chrome labels translate. IP in
 * India defaults to Hindi on first visit (visitor can change).
 */

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'zh', label: 'Chinese', native: '中文' },
  { code: 'ja', label: 'Japanese', native: '日本語' },
] as const

export const INDIAN_LANGUAGES = [
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'or', label: 'Odia', native: 'ଓଡ଼ିଆ' },
  { code: 'as', label: 'Assamese', native: 'অসমীয়া' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
] as const

export type LanguageCode = string

const DICT: Record<string, Record<string, string>> = {
  en: { Home: 'Home', About: 'About', Projects: 'Projects', Blog: 'Blog', Courses: 'Courses', Snippets: 'Snippets', Contact: 'Contact', More: 'More', Search: 'Search', Saved: 'Saved' },
  hi: { Home: 'होम', About: 'परिचय', Projects: 'प्रोजेक्ट्स', Blog: 'ब्लॉग', Courses: 'कोर्स', Snippets: 'स्निपेट्स', Contact: 'संपर्क', More: 'और', Search: 'खोजें', Saved: 'सहेजे हुए' },
  es: { Home: 'Inicio', About: 'Sobre mí', Projects: 'Proyectos', Blog: 'Blog', Courses: 'Cursos', Snippets: 'Fragmentos', Contact: 'Contacto', More: 'Más', Search: 'Buscar', Saved: 'Guardado' },
  zh: { Home: '首页', About: '关于', Projects: '项目', Blog: '博客', Courses: '课程', Snippets: '代码片段', Contact: '联系', More: '更多', Search: '搜索', Saved: '已保存' },
  ja: { Home: 'ホーム', About: '概要', Projects: 'プロジェクト', Blog: 'ブログ', Courses: 'コース', Snippets: 'スニペット', Contact: '連絡', More: 'その他', Search: '検索', Saved: '保存済み' },
  bn: { Home: 'হোম', About: 'পরিচিতি', Projects: 'প্রজেক্ট', Blog: 'ব্লগ', Courses: 'কোর্স', Contact: 'যোগাযোগ', More: 'আরও', Search: 'খুঁজুন' },
  ta: { Home: 'முகப்பு', About: 'பற்றி', Projects: 'திட்டங்கள்', Blog: 'வலைப்பதிவு', Courses: 'பாடங்கள்', Contact: 'தொடர்பு', More: 'மேலும்', Search: 'தேடு' },
  te: { Home: 'హోమ్', About: 'గురించి', Projects: 'ప్రాజెక్టులు', Blog: 'బ్లాగ్', Courses: 'కోర్సులు', Contact: 'సంప్రదించండి', More: 'మరిన్ని', Search: 'వెతకండి' },
  mr: { Home: 'होम', About: 'माहिती', Projects: 'प्रकल्प', Blog: 'ब्लॉग', Courses: 'कोर्स', Contact: 'संपर्क', More: 'अधिक', Search: 'शोधा' },
  ur: { Home: 'ہوم', About: 'تعارف', Projects: 'منصوبے', Blog: 'بلاگ', Courses: 'کورسز', Contact: 'رابطہ', More: 'مزید', Search: 'تلاش' },
}

export function translate(lang: string, key: string): string {
  return DICT[lang]?.[key] ?? DICT.en[key] ?? key
}

export function isKnownLanguage(code: unknown): code is string {
  return typeof code === 'string' &&
    [...LANGUAGES, ...INDIAN_LANGUAGES].some((l) => l.code === code)
}

/** First-visit default from IP country: India -> Hindi, else English. */
export function defaultLanguageForCountry(country: string | null | undefined): string {
  return country?.toUpperCase() === 'IN' ? 'hi' : 'en'
}
