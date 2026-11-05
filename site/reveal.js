// Cards slide up as they scroll into view. The page hides them only once this script runs, so
// without it, or with reduced motion, everything simply shows.
const items = document.querySelectorAll('.reveal');

if (items.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('reveal-armed');
  const observer = new IntersectionObserver((entries) => {
    let n = 0;
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.style.animationDelay = `${n * 70}ms`;
        n += 1;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -10% 0px' });
  items.forEach((item) => observer.observe(item));
}
