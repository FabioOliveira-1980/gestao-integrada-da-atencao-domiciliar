(() => {
  const aside = document.querySelector("aside"); let t;
  const aviso = (x) => { document.querySelector(".demo-aviso")?.remove(); clearTimeout(t); const d = document.createElement("div"); d.className = "demo-aviso"; d.setAttribute("role", "status"); d.textContent = x; document.body.append(d); t = setTimeout(() => d.remove(), 4000); };
  const menu = (a) => { aside.classList.toggle("hidden", !a); aside.classList.toggle("flex", a); };
  const MSG = "Isto só funciona no sistema completo. Aqui nada é salvo.";
  document.addEventListener("submit", (e) => { e.preventDefault(); aviso(MSG); }, true);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button, a[data-demo]");
    if (!b) { if (aside && !e.target.closest("aside")) menu(false); return; }
    const r = b.getAttribute("aria-label") || "";
    if (r === "Abrir menu") return menu(true);
    if (r === "Fechar menu") return menu(false);
    e.preventDefault(); aviso(b.matches("a") ? "Esta parte não está na demonstração." : MSG);
  }, true);
})();