// The way back to the top. Its border fills with the page's moving colours as you read down.
const button = document.querySelector(".to-top");
let waiting = false;
function update() {
  waiting = false;
  const room = document.documentElement.scrollHeight - innerHeight;
  button.style.setProperty("--read", room > 0 ? Math.min(1, scrollY / room).toFixed(4) : 0);
  button.classList.toggle("show", scrollY > innerHeight * 0.8);
}
const later = () => {
  if (!waiting) requestAnimationFrame(update);
  waiting = true;
};
addEventListener("scroll", later, { passive: true });
addEventListener("resize", later);
update();
