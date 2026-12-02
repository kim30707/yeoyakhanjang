(() => {
  "use strict";
  const visit = new URL(location.href);
  const names = {instagram: "인스타그램", threads: "스레드", naver_blog: "네이버 블로그"};
  const channel = visit.searchParams.get("utm_source");
  const campaign = visit.searchParams.get("utm_campaign");
  if (!Object.hasOwn(names, channel) || campaign !== "industry_showcase_202612") return;

  document.documentElement.dataset.inquiryChannel = names[channel];
  for (const link of document.querySelectorAll("a[href]")) {
    const url = new URL(link.href, document.baseURI);
    if (url.protocol === "mailto:" && url.pathname === "kim30707@gmail.com") {
      const subject = url.searchParams.get("subject");
      if (subject?.startsWith("[SEM-WEB-INQUIRY]")) {
        url.searchParams.set("subject", subject + " · " + names[channel]);
        link.href = url.href.replace(/\+/g, "%20");
      }
      continue;
    }
    if (url.origin !== visit.origin || !url.pathname.endsWith("/")) continue;
    if (!url.pathname.startsWith("/showcases/") && !(url.pathname === "/" && url.hash === "#inquiry")) continue;
    url.searchParams.set("utm_source", channel);
    url.searchParams.set("utm_campaign", campaign);
    link.href = url.href;
  }
})();
