"use strict";

// Preserve the channel on emails visitors choose to send. Unrecognized values are ignored.
const channelNames = new Map([
  ["instagram", "인스타그램"],
  ["threads", "스레드"],
  ["naver_blog", "네이버 블로그"]
]);
const channel = channelNames.get(new URLSearchParams(location.search).get("utm_source"));
if (channel) {
  for (const link of document.querySelectorAll("a[data-inquiry-email]")) {
    const email = new URL(link.href);
    const subject = email.searchParams.get("subject");
    if (subject) {
      email.searchParams.set("subject", subject + " · " + channel);
      link.href = email.toString().replaceAll("+", "%20");
    }
  }
}
