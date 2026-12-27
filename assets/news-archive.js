/* The archive shares NEWS and item markup with Home, but never its expiry. */
function renderNewsArchive() {
  const host = $("#newsarchive");
  if (!host || host.dataset.ready) return;
  host.dataset.ready = "1";
  const items = publishedNews();
  const more = $("#newsmore");
  const count = $("#newscount");
  $("#newsempty").hidden = items.length > 0;
  let shown = 0;
  const chunk = 12;
  function add(amount = chunk, focus = false) {
    const next = items.slice(shown, shown + amount);
    let first;
    for (const item of next) {
      const year = item.day.getFullYear();
      let group = document.getElementById("news-year-" + year);
      if (!group) {
        host.insertAdjacentHTML("beforeend", '<section class="news-year" id="news-year-' + year +
          '" aria-labelledby="news-year-title-' + year + '"><h2 class="h3 news-year__title" id="news-year-title-' +
          year + '">' + year + '</h2><ol class="news__list"></ol></section>');
        group = document.getElementById("news-year-" + year);
      }
      const list = $("ol", group);
      list.insertAdjacentHTML("beforeend", newsItemMarkup(item, true));
      first ||= list.lastElementChild;
    }
    shown += next.length;
    more.hidden = shown >= items.length;
    count.innerHTML = items.length ? localized({
      en: shown + " of " + items.length + " news items",
      ko: "전체 " + items.length + "건 중 " + shown + "건",
    }) : "";
    if (focus && first) first.focus();
  }
  more.addEventListener("click", () => add(chunk, true));
  window.addEventListener("beforeprint", () => add(items.length));
  add();
}
