// Footer year
document.getElementById('year').textContent = new Date().getFullYear();

// Mobile nav toggle
const navToggle = document.getElementById('navToggle');
const mobileNav = document.getElementById('mobileNav');

navToggle.addEventListener('click', () => {
  const isOpen = document.body.classList.toggle('nav-open');
  navToggle.setAttribute('aria-expanded', String(isOpen));
});

mobileNav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    document.body.classList.remove('nav-open');
    navToggle.setAttribute('aria-expanded', 'false');
  });
});

// Reveal-on-scroll
document.querySelectorAll('.what-item, .step, .benefit-card').forEach((el) => {
  el.classList.add('reveal');
});

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 }
);

document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// Contact form
// NOTE: this has no backend wired up yet. It opens the visitor's email
// client with the message prefilled to hello@nahtlos.com. Swap this out
// for a real form endpoint (e.g. Formspree, Netlify Forms, a serverless
// function) once one is available.
const CONTACT_EMAIL = 'hello@nahtlos.com';
const form = document.getElementById('contactForm');
const status = document.getElementById('formStatus');

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const name = form.name.value.trim();
  const email = form.email.value.trim();
  const listing = form.listing.value.trim();
  const message = form.message.value.trim();

  if (!name || !email || !message) {
    status.textContent = 'Please fill in your name, email, and message.';
    status.className = 'form-status error';
    return;
  }

  const bodyLines = [
    `Name: ${name}`,
    `Email: ${email}`,
    listing ? `Listing URL: ${listing}` : null,
    '',
    message,
  ].filter((line) => line !== null);

  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `New inquiry from ${name}`
  )}&body=${encodeURIComponent(bodyLines.join('\n'))}`;

  window.location.href = mailto;

  status.textContent = "Opening your email client to send this message...";
  status.className = 'form-status success';
});
