document.addEventListener("DOMContentLoaded", () => {
  const flashMessages = document.querySelectorAll(".flash-message");
  flashMessages.forEach((message) => {
    setTimeout(() => {
      message.style.opacity = "0";
      message.style.transition = "opacity 0.3s ease";
      setTimeout(() => message.remove(), 300);
    }, 4000);
  });
});
