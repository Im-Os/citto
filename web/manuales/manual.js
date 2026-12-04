// Índice: marca el tema que se está leyendo.
(function () {
  var enlaces = Array.prototype.slice.call(document.querySelectorAll(".indice a"));
  var temas = enlaces.map(function (a) { return document.querySelector(a.getAttribute("href")); });
  if (!("IntersectionObserver" in window)) return;
  var obs = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      if (!e.isIntersecting) return;
      enlaces.forEach(function (a) { a.classList.toggle("activo", a.getAttribute("href") === "#" + e.target.id); });
    });
  }, { rootMargin: "-90px 0px -70% 0px" });
  temas.forEach(function (t) { if (t) obs.observe(t); });
})();
