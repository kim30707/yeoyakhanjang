(() => {
  const slug = document.body.dataset.quoteSlug;
  const supported = new Set(["print-spec", "box-fit", "print-run"]);
  if (!supported.has(slug)) return;

  const controls = document.querySelector("[data-quote-controls]");
  if (controls) {
    const chooser = controls.closest("[data-quote-chooser]");
    const panels = chooser.querySelectorAll("[data-quote-panel]");
    const showSelection = () => {
      const selected = controls.querySelector("input[type=radio]:checked");
      if (!selected) return;
      for (const panel of panels) {
        panel.hidden = panel.dataset.quotePanel !== selected.value;
      }
    };
    controls.addEventListener("change", showSelection);
    controls.hidden = false;
    chooser.classList.add("is-active");
    showSelection();
  }

  const brief = document.querySelector("[data-quote-brief]");
  if (!brief) return;
  const actions = brief.querySelector("[data-quote-actions]");
  const status = brief.querySelector("[data-brief-status]");
  const preview = brief.querySelector("[data-brief-preview]");
  const output = brief.querySelector("[data-brief-text]");
  const dateLabel = brief.querySelector("[data-brief-date]");
  const storageKey = "yh-field-brief:" + slug;

  function resetPreview() {
    preview.hidden = true;
    output.textContent = "";
    dateLabel.textContent = "";
  }

  brief.querySelector("[data-brief-load]").addEventListener("click", () => {
    resetPreview();
    let stored;
    try {
      stored = window.sessionStorage.getItem(storageKey);
    } catch {
      status.textContent = "이 브라우저에서 준비표 저장 공간을 열 수 없습니다.";
      return;
    }
    if (!stored) {
      status.textContent = "이 탭에 저장된 준비표가 없습니다. 앱에서 먼저 만들어 주세요.";
      return;
    }
    let entry;
    try {
      entry = JSON.parse(stored);
    } catch {
      status.textContent = "저장된 준비표 형식을 읽을 수 없습니다. 앱에서 다시 만들어 주세요.";
      return;
    }
    if (typeof entry?.text !== "string" || !entry.text.trim()) {
      status.textContent = "표시할 준비표 내용이 없습니다. 앱에서 다시 만들어 주세요.";
      return;
    }
    if (typeof entry.created === "string" || typeof entry.created === "number") {
      const created = new Date(entry.created);
      if (Number.isFinite(created.getTime())) {
        dateLabel.textContent = "작성 " + new Intl.DateTimeFormat("ko-KR", {
          dateStyle: "medium",
          timeStyle: "short"
        }).format(created);
      }
    }
    output.textContent = entry.text;
    preview.hidden = false;
    status.textContent = "준비표를 이 탭에 표시했습니다.";
  });

  brief.querySelector("[data-brief-clear]").addEventListener("click", () => {
    resetPreview();
    try {
      window.sessionStorage.removeItem(storageKey);
      status.textContent = "이 탭의 준비표를 지웠습니다.";
    } catch {
      status.textContent = "준비표 저장 공간을 열 수 없습니다. 탭의 저장 설정을 확인해 주세요.";
    }
  });
  actions.hidden = false;
})();
