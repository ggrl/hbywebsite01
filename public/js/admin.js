// Feedback while a form is being sent. Photos over a phone connection can take a
// while, and a second tap on the button would upload them twice.
for (const form of document.querySelectorAll('form')) {
  form.addEventListener('submit', () => {
    const button = form.querySelector('button[type="submit"]');
    if (!button || button.disabled) return;
    const uploading = [...form.querySelectorAll('input[type="file"]')].some((input) => input.files.length > 0);
    button.dataset.label = button.innerHTML;
    button.textContent = uploading ? 'Wird hochgeladen, bitte warten …' : 'Bitte warten …';
    // Disabled only after the browser has taken the submission.
    setTimeout(() => {
      button.disabled = true;
    }, 0);
    if (uploading) {
      const status = document.createElement('p');
      status.className = 'upload-status';
      status.setAttribute('role', 'status');
      status.textContent = 'Die Fotos werden übertragen. Bitte lassen Sie diese Seite geöffnet, das kann bei vielen Fotos eine Minute dauern.';
      button.closest('.form-actions')?.after(status);
    }
  });
}

// Coming back with the browser's back button can show the page as it was left.
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  for (const button of document.querySelectorAll('button[data-label]')) {
    button.innerHTML = button.dataset.label;
    button.disabled = false;
  }
  for (const status of document.querySelectorAll('.upload-status')) status.remove();
});
