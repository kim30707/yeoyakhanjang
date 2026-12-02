"use strict";

// Keep the channel on links inside the demo and in an optional production inquiry.
// The page sends no telemetry and stores no visitor data.
const incoming = new URLSearchParams(location.search);
const channels = new Map([["instagram","인스타그램"],["threads","스레드"],["naver_blog","네이버 블로그"]]);
const campaign = "industry_showcase_202612";
const source = incoming.get("utm_source");
if (channels.has(source) && incoming.get("utm_campaign") === campaign) {
  for (const link of document.querySelectorAll("a[href]")) {
    const target = new URL(link.href, document.baseURI);
    if (link.hasAttribute("data-sample-email")) {
      target.searchParams.set("subject", target.searchParams.get("subject") + " · " + channels.get(source));
      // mailto readers expect percent-encoded spaces in the query.
      link.href = target.href.replace(/\+/g,"%20");
    } else if (target.origin === location.origin && target.pathname.endsWith("/") && (target.pathname.startsWith("/showcases/") || (target.pathname === "/" && target.hash === "#inquiry"))) {
      target.searchParams.set("utm_source", source);
      target.searchParams.set("utm_campaign", campaign);
      link.href = target.href;
    }
  }
}

const page = document.querySelector("[data-showcase]");
const filterBar = document.querySelector("[data-filter]");
const search = document.querySelector("input[data-search]");
const daySelect = document.querySelector("select[data-day]");
const cards = Array.from(document.querySelectorAll("[data-entry]"));
const count = document.querySelector("[data-count]");
let activeTag = "";

function filterEntries() {
  const term = (search?.value || "").trim().toLocaleLowerCase("ko");
  const selectedDay = daySelect?.value || "";
  let shown = 0;
  for (const card of cards) {
    const visible = (!activeTag || card.dataset.tag === activeTag) &&
      (!term || card.textContent.toLocaleLowerCase("ko").includes(term)) &&
      (!selectedDay || card.dataset.day === selectedDay);
    card.hidden = !visible;
    if (visible) shown++;
  }
  if (count) count.textContent = shown ? "표시 중 " + shown + "개" : "일치하는 항목이 없습니다. 선택이나 검색어를 바꿔 보세요.";
}
if (filterBar) {
  filterBar.hidden = false;
  filterBar.addEventListener("click", event => {
    const button = event.target.closest("button[data-tag]");
    if (!button) return;
    activeTag = button.dataset.tag;
    for (const option of filterBar.querySelectorAll("button")) {
      option.setAttribute("aria-pressed", String(option === button));
    }
    filterEntries();
  });
}
for (const control of [search, daySelect]) {
  if (control) {
    control.closest("[data-enhanced]").hidden = false;
    control.addEventListener(control === search ? "input" : "change", filterEntries);
  }
}
const planner = document.querySelector("[data-planner]");
if (planner && page) {
  const data = JSON.parse(document.getElementById("planner-data").textContent);
  const result = document.querySelector("[data-result]");
  const status = document.querySelector("[data-status]");
  const download = document.querySelector("[data-download]");
  const resultHeading = result.querySelector("h3");
  const summary = result.querySelector("[data-summary]");
  const guidance = result.querySelector("[data-guidance]");
  const checklist = result.querySelector("ul");
  let memo = "";
  planner.hidden = false;
  const initial = new URLSearchParams(location.search).get("item");
  const chosen = Array.from(planner.elements.kind || []).find(input => input.value === initial);
  if (chosen) chosen.checked = true;

  planner.addEventListener("change", () => {
    if (!result.hidden) {
      result.hidden = true;
      status.textContent = "선택이 바뀌었습니다. 아래 버튼으로 준비표를 다시 만드세요.";
    }
  });
  planner.addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(planner);
    const item = data.items.find(entry => entry.id === values.get("kind"));
    const optionIndex = Number(values.get("mode"));
    if (!item || !Number.isInteger(optionIndex) || !(optionIndex in data.secondOptions)) return;
    const option = data.secondOptions[optionIndex];
    resultHeading.textContent = item.title + " · " + option;
    summary.textContent = item.result;
    guidance.textContent = data.modeTips[optionIndex];
    checklist.replaceChildren(...item.check.map(text => {
      const entry = document.createElement("li");
      entry.textContent = text;
      return entry;
    }));
    memo = ["가상 예시 · " + data.brand + " | 예약한장 제작 샘플", resultHeading.textContent, "", item.result, "", ...item.check.map(text => "□ " + text), "", guidance.textContent, "", "실제 일정과 적용 규정은 이용할 기관의 최신 안내에서 확인하세요."].join("\n");
    result.hidden = false;
    status.textContent = "선택한 준비표가 만들어졌습니다. 이 기기에서 열람하거나 저장할 수 있습니다.";
    resultHeading.focus({preventScroll:true});
    result.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"nearest"});
  });
  download.addEventListener("click", () => {
    if (!memo) return;
    const url = URL.createObjectURL(new Blob(["\uFEFF" + memo], {type:"text/plain;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "가상예시_" + data.brand + "_준비표.txt";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    status.textContent = "준비표 텍스트 파일을 저장하도록 브라우저에 요청했습니다.";
  });
}
