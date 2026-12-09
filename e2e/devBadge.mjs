// `next dev` draws its badge bottom-left, over the sidebar's account button and the
// bottom of sheets, and it takes the click. Production has no badge; the tests hide it.
// (Errors still fail the tests: every suite checks the console.) Hidden on the element
// itself, whenever it appears: a <style> added this early is removed by hydration.
export const hideDevBadge = (context) =>
  context.addInitScript(() => {
    const hide = () => document.querySelectorAll("nextjs-portal").forEach((badge) => badge.style.setProperty("display", "none", "important"));
    new MutationObserver(hide).observe(document, { childList: true, subtree: true });
  });
