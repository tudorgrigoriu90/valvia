/* global document */
// Synchronous, before any clinical HTML: a stored Children choice must not flash adult content on a deep link.
// Keep keys/semantics aligned with site/scripts/category.ts.
try {
  const saved = localStorage.getItem('valvia.category') ?? localStorage.getItem('valvia.population');
  const category = ['adult', 'paediatric', 'TEE', 'stress'].includes(saved) ? saved : 'adult';
  const storedAge = localStorage.getItem('valvia.age-group') ?? localStorage.getItem('valvia.population');
  const age =
    category === 'adult' || category === 'paediatric'
      ? category
      : storedAge === 'adult' || storedAge === 'paediatric'
        ? storedAge
        : 'unknown';
  document.documentElement.dataset.category = category;
  document.documentElement.dataset.ageGroup = age;
} catch {
  // If storage is blocked, the visible default is Adults; the user can still switch for this page.
  document.documentElement.dataset.ageGroup = 'adult';
}
