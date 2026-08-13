document.addEventListener("DOMContentLoaded", () => {
  const stats = document.querySelectorAll(".stat-card");
  stats.forEach((card, index) => {
    card.style.animationDelay = `${index * 120}ms`;
    card.style.animation = "fadeIn 0.5s ease forwards";
  });
});
