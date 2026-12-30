// DESIGN ONLY. The real sign-up is not connected yet: nothing is sent or saved, and the visitor is told so.
// To connect it, replace the body of the submit handler (and give the input a name if the service needs one).
export function startNewsletter({ t }) {
  const form = document.getElementById("newsletter-form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    document.getElementById("newsletter-status").textContent = t.soon;
    form.reset();
  });
}
