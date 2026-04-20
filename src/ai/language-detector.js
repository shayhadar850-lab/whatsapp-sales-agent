export function detectLanguage(text) {
  if (!text || text.trim().length === 0) {
    return 'EN';
  }

  const hebrewRegex = /[\u0590-\u05FF]/;
  const arabicRegex = /[\u0600-\u06FF]/;

  if (hebrewRegex.test(text)) {
    return 'HE';
  }

  if (arabicRegex.test(text)) {
    return 'AR';
  }

  const englishWords = text.match(/\b[A-Za-z]{2,}\b/g) || [];
  const hebrewWords = text.match(/[\u0500-\u05FF]{2,}/g) || [];
  const arabicWords = text.match(/[\u0600-\u06FF]{2,}/g) || [];

  if (hebrewWords.length > englishWords.length) {
    return 'HE';
  }

  if (arabicWords.length > englishWords.length) {
    return 'AR';
  }

  return 'EN';
}

export function isRTL(language) {
  return language === 'AR';
}

export function getLanguageName(language) {
  const names = { HE: 'Hebrew', AR: 'Arabic', EN: 'English' };
  return names[language] || 'English';
}