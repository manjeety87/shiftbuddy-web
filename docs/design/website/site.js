// The mockup's only behaviour: two pages in one file, the look switch, and links that go nowhere yet.
{
  const root = document.documentElement;
  const pages = [...document.querySelectorAll("main")];
  const toast = document.getElementById("toast");
  let timer;

  // #schedule-scanner is the feature page; anything else is on the home page
  const show = () => {
    const name = location.hash.slice(1);
    const page = pages.find((one) => one.id === name) ?? pages[0];
    for (const one of pages) one.hidden = one !== page;
    const part = page.id !== name && document.getElementById(name);
    if (part) part.scrollIntoView();
    else scrollTo(0, 0);
  };
  addEventListener("hashchange", show);
  if (location.hash) show();

  const looks = [...document.querySelectorAll("[data-look]")];
  const press = () => looks.forEach((one) => one.setAttribute("aria-pressed", String(one.dataset.look === (root.dataset.theme ?? ""))));
  for (const one of looks)
    one.addEventListener("click", () => {
      if (one.dataset.look) root.dataset.theme = one.dataset.look;
      else delete root.dataset.theme;
      press();
    });
  press();

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) return;
    document.querySelector(".menu").open = false;
    if (!link.matches("[data-off]")) {
      if (link.hash === location.hash) show(); // the same link twice: no hashchange
      return;
    }
    event.preventDefault();
    toast.textContent = `“${link.textContent.trim()}” isn’t in this mockup.`;
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (toast.hidden = true), 2500);
  });
}
