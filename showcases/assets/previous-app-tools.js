(() => {
    "use strict";

    const days = ["", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일"];
    const localNumber = new Intl.NumberFormat("ko-KR", { maximumSignificantDigits: 8 });
    const maxLengthMetres = 1000;
    const list = value => Array.isArray(value) ? value : [];
    const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
    const empty = headline => ({ valid: false, headline, lines: [] });
    const result = (headline, lines) => ({ valid: true, headline, lines });

    function element(doc, tag, text = "", className = "") {
        const node = doc.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }

    function field(doc, title, control) {
        const label = element(doc, "label");
        label.append(element(doc, "span", title, "label"), control);
        return label;
    }

    function select(doc, options, placeholder) {
        const control = element(doc, "select");
        if (placeholder) {
            const blank = element(doc, "option", placeholder);
            blank.value = "";
            control.append(blank);
        }
        options.forEach(([value, title]) => {
            const option = element(doc, "option", title);
            option.value = value;
            control.append(option);
        });
        return control;
    }

    function action(doc, title, className) {
        const button = element(doc, "button", title, className);
        button.type = "button";
        return button;
    }

    function status(doc) {
        const note = element(doc, "p", "", "status");
        note.setAttribute("role", "status");
        return note;
    }

    function choice(doc, title, value) {
        const input = element(doc, "input");
        input.type = "checkbox";
        input.value = value;
        const label = element(doc, "label", "", "option");
        label.append(input, element(doc, "span", title));
        return { label, input };
    }

    function optionRecords(value) {
        const options = new Map();
        list(value).forEach(option => {
            if (typeof option?.k === "string" && /^[a-z0-9][a-z0-9-]*$/.test(option.k) &&
                typeof option.n === "string" && option.n.trim()) {
                options.set(option.k, option);
            }
        });
        return [...options.values()];
    }

    function selection(value, options) {
        const keys = new Set(options.map(option => option.k));
        return new Set(list(value).filter(key => keys.has(key)));
    }

    function check(config, root, changed) {
        const doc = root.ownerDocument;
        const sets = optionRecords(config.sets).filter(set =>
            Array.isArray(set.v) && set.v.length && set.v.every(step => typeof step === "string" && step.trim())
        );
        const groups = new Map(sets.map(set => [set.k, set]));
        const picker = select(doc, sets.map(set => [set.k, set.n]), "방문 유형 선택");
        const steps = element(doc, "div", "", "option-list");
        const progress = element(doc, "progress", "", "progress");
        progress.setAttribute("aria-label", "내원 준비 진행률");
        const note = status(doc);
        let completed = new Map();
        root.append(field(doc, config.group || "방문 유형", picker), progress, steps, note);

        function refreshProgress() {
            const group = groups.get(picker.value);
            progress.hidden = !group;
            if (!group) {
                note.textContent = "방문 유형을 고르면 확인할 단계가 표시됩니다.";
                return;
            }
            const done = completed.get(group.k)?.size || 0;
            progress.max = group.v.length;
            progress.value = done;
            note.textContent = done + " / " + group.v.length + "단계 완료 · " +
                Math.round(done * 100 / group.v.length) + "%";
        }

        function draw() {
            steps.replaceChildren();
            const group = groups.get(picker.value);
            if (group) {
                const selectedSteps = completed.get(group.k) || new Set();
                completed.set(group.k, selectedSteps);
                group.v.forEach((title, index) => {
                    const item = choice(doc, title, String(index));
                    item.input.checked = selectedSteps.has(index);
                    item.input.addEventListener("change", () => {
                        if (item.input.checked) selectedSteps.add(index);
                        else selectedSteps.delete(index);
                        refreshProgress();
                        changed();
                    });
                    steps.append(item.label);
                });
            }
            refreshProgress();
        }

        picker.addEventListener("change", () => {
            draw();
            changed();
        });
        draw();

        return {
            getState: () => ({
                selected: picker.value,
                completed: Object.fromEntries([...completed].map(([key, indices]) =>
                    [key, [...indices].sort((a, b) => a - b)]
                ))
            }),
            setState(saved) {
                const value = record(saved);
                const stored = record(value.completed);
                completed = new Map(sets.map(set => [
                    set.k,
                    new Set(list(stored[set.k]).filter(index =>
                        Number.isInteger(index) && index >= 0 && index < set.v.length
                    ))
                ]));
                picker.value = groups.has(value.selected) ? value.selected : "";
                draw();
            },
            result() {
                const group = groups.get(picker.value);
                if (!group) return empty("방문 유형을 먼저 선택하세요.");
                const done = completed.get(group.k);
                return result(group.n + " · " + done.size + "/" + group.v.length + "단계 완료", [
                    "남은 단계 " + (group.v.length - done.size) + "개",
                    ...group.v.map((title, index) => (done.has(index) ? "확인함 · " : "남음 · ") + title)
                ]);
            }
        };
    }

    function decimal(value) {
        if (typeof value !== "string" && typeof value !== "number") return NaN;
        const text = String(value).trim();
        return /^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/.test(text) ? Number(text) : NaN;
    }

    function area(config, root, changed) {
        const doc = root.ownerDocument;
        const lengths = element(doc, "div", "", "fields");
        const settings = element(doc, "div", "", "fields");
        const width = element(doc, "input");
        const length = element(doc, "input");
        const waste = element(doc, "input");
        const unit = select(doc, [["m", "미터 (m)"], ["cm", "센티미터 (cm)"]]);

        [width, length, waste].forEach(input => {
            input.type = "number";
            input.min = "0";
            input.step = "any";
            input.inputMode = "decimal";
            input.addEventListener("input", () => changed());
        });
        waste.max = "100";
        waste.value = "10";
        unit.addEventListener("change", () => changed());
        lengths.append(field(doc, "가로", width), field(doc, "세로", length));
        settings.append(field(doc, "길이 단위", unit), field(doc, "여유율 (%)", waste));
        root.append(lengths, settings, element(doc, "p", "길이 0 초과~1,000 m · 여유율 0~100%", "micro"));

        function lengthValue(value) {
            const number = decimal(value);
            const limit = unit.value === "cm" ? maxLengthMetres * 100 : maxLengthMetres;
            return Number.isFinite(number) && number > 0 && number <= limit ? number : NaN;
        }

        function readable(squareMetres) {
            return localNumber.format(squareMetres) + " ㎡ (" +
                localNumber.format(squareMetres * 0.3025) + "평)";
        }

        return {
            getState: () => ({ width: width.value, length: length.value, unit: unit.value, waste: waste.value }),
            setState(saved) {
                const value = record(saved);
                unit.value = value.unit === "cm" ? "cm" : "m";
                width.value = Number.isFinite(lengthValue(value.width)) ? String(value.width).trim() : "";
                length.value = Number.isFinite(lengthValue(value.length)) ? String(value.length).trim() : "";
                const percentage = decimal(value.waste);
                waste.value = value.waste === "" ? "" :
                    Number.isFinite(percentage) && percentage >= 0 && percentage <= 100 ? String(value.waste).trim() : "10";
            },
            result() {
                const a = lengthValue(width.value);
                const b = lengthValue(length.value);
                if (!Number.isFinite(a) || !Number.isFinite(b)) {
                    return empty("가로와 세로를 선택한 단위의 범위 안에서 입력하세요.");
                }
                const percent = decimal(waste.value);
                if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
                    return empty("여유율을 0~100%로 입력하세요.");
                }
                const div = unit.value === "cm" ? 100 : 1;
                const measured = (a / div) * (b / div);
                const material = measured * (1 + percent / 100);
                if (!Number.isFinite(material) || material <= 0) {
                    return empty("면적을 계산할 수 있는 길이를 입력하세요.");
                }
                return result("준비할 자재 면적 " + localNumber.format(material) + " ㎡", [
                    "가로 " + localNumber.format(a) + " " + unit.value + " × 세로 " +
                        localNumber.format(b) + " " + unit.value,
                    "실측 면적 " + readable(measured),
                    "여유율 " + localNumber.format(percent) + "%",
                    "자재 면적 " + readable(material)
                ]);
            }
        };
    }

    function calendarDate(value) {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const [year, month, day] = value.split("-").map(Number);
        const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= monthDays[month - 1];
    }

    function timeline(config, root, changed) {
        const doc = root.ownerDocument;
        const types = new Set(list(config.options).filter(type => typeof type === "string" && type.trim()));
        const kind = select(doc, [...types].map(type => [type, type]), "문서 종류 선택");
        const date = element(doc, "input");
        date.type = "date";
        date.min = "0001-01-01";
        date.max = "9999-12-31";
        const fields = element(doc, "div", "", "fields");
        fields.append(field(doc, "문서 종류", kind), field(doc, "문서 날짜", date));
        const add = action(doc, "자료 추가", "button secondary");
        const note = status(doc);
        const notes = element(doc, "ol", "", "selected-list");
        let items = [];
        root.append(fields, add, note, notes);

        function draw(message = "") {
            items.sort((a, b) => a.date.localeCompare(b.date));
            notes.replaceChildren();
            items.forEach((item, index) => {
                const row = element(doc, "li");
                const label = item.date + " · " + item.kind;
                const remove = action(doc, "삭제", "minor");
                remove.setAttribute("aria-label", label + " 삭제");
                remove.addEventListener("click", () => {
                    items.splice(index, 1);
                    draw();
                    const next = notes.querySelectorAll("button");
                    (next[index] || next[index - 1] || add).focus();
                    changed();
                });
                row.append(element(doc, "span", label), remove);
                notes.append(row);
            });
            note.textContent = message || (items.length ? "자료 " + items.length + "건" : "추가한 자료가 없습니다.");
        }

        add.addEventListener("click", () => {
            if (!types.has(kind.value) || !calendarDate(date.value)) {
                draw("문서 종류와 올바른 날짜를 선택하세요.");
                return;
            }
            items.push({ kind: kind.value, date: date.value });
            kind.value = "";
            date.value = "";
            draw();
            kind.focus();
            changed();
        });
        kind.addEventListener("change", () => { draw(); changed(); });
        date.addEventListener("input", () => { draw(); changed(); });
        draw();

        return {
            getState: () => ({
                documents: items.map(item => ({ ...item })),
                draft: { kind: kind.value, date: date.value }
            }),
            setState(saved) {
                const value = record(saved);
                const draft = record(value.draft);
                items = list(value.documents).filter(item => types.has(item?.kind) && calendarDate(item?.date))
                    .map(item => ({ kind: item.kind, date: item.date }));
                kind.value = types.has(draft.kind) ? draft.kind : "";
                date.value = calendarDate(draft.date) ? draft.date : "";
                draw();
            },
            result() {
                if (!items.length) return empty("연표에 넣을 자료를 한 건 이상 추가하세요.");
                return result("상담 자료 " + items.length + "건", items.map(item => item.date + " · " + item.kind));
            }
        };
    }

    function time(minutes) {
        return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" +
            String(minutes % 60).padStart(2, "0");
    }

    function schedule(config, root, changed) {
        const doc = root.ownerDocument;
        const options = optionRecords(config.options).filter(option =>
            Number.isInteger(option.day) && option.day >= 1 && option.day <= 7 &&
            Number.isInteger(option.start) && Number.isInteger(option.end) &&
            option.start >= 0 && option.end <= 1440 && option.start < option.end
        ).sort((a, b) => a.day - b.day || a.start - b.start);
        const choices = element(doc, "div", "", "option-list");
        const note = status(doc);
        let selected = new Set();
        const slots = options.map(option => {
            const title = days[option.day] + " " + time(option.start) + "–" + time(option.end) + " · " + option.n;
            const item = choice(doc, title, option.k);
            item.input.addEventListener("change", () => {
                if (item.input.checked) selected.add(option.k);
                else selected.delete(option.k);
                draw();
                changed();
            });
            choices.append(item.label);
            return { ...option, title, input: item.input };
        });
        root.append(choices, note);

        function planned() {
            const chosen = slots.filter(slot => selected.has(slot.k));
            const overlaps = [];
            chosen.forEach((first, index) => {
                chosen.slice(index + 1).forEach(second => {
                    if (first.day === second.day && first.start < second.end && second.start < first.end) {
                        overlaps.push(days[first.day] + " " + first.n + " / " + second.n);
                    }
                });
            });
            return { chosen, overlaps };
        }

        function draw() {
            slots.forEach(slot => { slot.input.checked = selected.has(slot.k); });
            const { chosen, overlaps } = planned();
            note.textContent = overlaps.length
                ? "시간 겹침 " + overlaps.length + "건 · " + overlaps.join(" / ")
                : "선택한 일정 " + chosen.length + "개";
        }
        draw();

        return {
            getState: () => ({ selected: [...selected] }),
            setState(saved) {
                selected = selection(record(saved).selected, options);
                draw();
            },
            result() {
                const { chosen, overlaps } = planned();
                if (!chosen.length) return empty("시간표에 담을 활동을 선택하세요.");
                return result("주간 일정 " + chosen.length + "개" +
                    (overlaps.length ? " · 시간 겹침 " + overlaps.length + "건" : ""), [
                    ...chosen.map(slot => slot.title),
                    ...overlaps.map(overlap => "시간 겹침 · " + overlap)
                ]);
            }
        };
    }

    function normalized(text) {
        return text.normalize("NFKC").toLocaleLowerCase("ko-KR").trim();
    }

    function library(config, root, changed) {
        const doc = root.ownerDocument;
        const options = optionRecords(config.options);
        const search = element(doc, "input");
        search.type = "search";
        search.maxLength = 120;
        const optionsList = element(doc, "div", "", "option-list");
        const note = status(doc);
        const savedList = element(doc, "ul", "", "selected-list");
        const emptyShelf = element(doc, "p", "보관함이 비어 있습니다.", "micro");
        let selected = new Set();

        const briefPath = option => "../" + option.k + "/brief.txt";

        function briefLink(option) {
            const link = element(doc, "a", "기획서 보기 (.txt)", "minor");
            link.setAttribute("href", briefPath(option));
            link.setAttribute("aria-label", option.n + " 기획서 보기 (.txt)");
            return link;
        }

        const choices = options.map(option => {
            const tag = typeof option.tag === "string" ? option.tag : "";
            const title = tag ? option.n + " · " + tag : option.n;
            const item = choice(doc, title, option.k);
            const row = element(doc, "div", "", "pair");
            row.append(item.label, briefLink(option));
            optionsList.append(row);
            item.input.addEventListener("change", () => {
                if (item.input.checked) selected.add(option.k);
                else selected.delete(option.k);
                draw();
                changed();
            });
            return { ...option, row, input: item.input, keywords: normalized(title) };
        });

        root.append(field(doc, "자료명 또는 주제어", search), optionsList, note,
            element(doc, "h3", "보관함"), savedList, emptyShelf);
        search.addEventListener("input", () => { draw(); changed(); });

        function draw() {
            const query = normalized(search.value).split(/\s+/).filter(Boolean);
            let matches = 0;
            choices.forEach(option => {
                option.row.hidden = !query.every(term => option.keywords.includes(term));
                if (!option.row.hidden) matches += 1;
                option.input.checked = selected.has(option.k);
            });
            note.textContent = (matches ? "표시한 자료 " + matches + "개" : "검색에 맞는 자료가 없습니다.") +
                " · 보관 " + selected.size + "개";
            emptyShelf.hidden = Boolean(selected.size);

            savedList.replaceChildren();
            choices.filter(option => selected.has(option.k)).forEach(option => {
                const row = element(doc, "li");
                const remove = action(doc, "빼기", "minor");
                remove.setAttribute("aria-label", option.n + " 보관함에서 빼기");
                remove.addEventListener("click", () => {
                    selected.delete(option.k);
                    draw();
                    (option.row.hidden ? search : option.input).focus();
                    changed();
                });
                row.append(element(doc, "span", option.n), remove);
                savedList.append(row);
            });
        }
        draw();

        return {
            getState: () => ({ query: search.value, selected: [...selected] }),
            setState(saved) {
                const value = record(saved);
                search.value = typeof value.query === "string" ? value.query.slice(0, 120) : "";
                selected = selection(value.selected, options);
                draw();
            },
            result() {
                if (!selected.size) return empty("보관함에 저장할 자료를 선택하세요.");
                return result("보관한 연구 자료 " + selected.size + "개", options
                    .filter(option => selected.has(option.k))
                    .map(option => option.n + " · " + new URL(briefPath(option), doc.baseURI).href));
            }
        };
    }

    function assign(config, root, changed) {
        const doc = root.ownerDocument;
        const options = optionRecords(config.options);
        const roles = new Set(["미정", ...list(config.roles).filter(role => typeof role === "string" && role.trim())]);
        const note = status(doc);
        const selectors = options.map(option => {
            const control = select(doc, [...roles].map(role => [role, role]));
            const label = field(doc, option.n, control);
            label.className = "pair";
            root.append(label);
            control.addEventListener("change", () => { draw(); changed(); });
            return { ...option, control };
        });
        root.append(note);

        function summary() {
            const remaining = selectors.filter(item => item.control.value === "미정").length;
            return "배정 " + (selectors.length - remaining) + "개 · 미정 " + remaining + "개";
        }

        function draw() {
            note.textContent = summary();
        }
        draw();

        return {
            getState: () => ({ roles: Object.fromEntries(selectors.map(item => [item.k, item.control.value])) }),
            setState(saved) {
                const value = record(record(saved).roles);
                selectors.forEach(item => { item.control.value = roles.has(value[item.k]) ? value[item.k] : "미정"; });
                draw();
            },
            result() {
                if (!selectors.length) return empty("역할을 나눌 준비 항목이 없습니다.");
                return result(summary(), selectors.map(item => item.n + " · " + item.control.value));
            }
        };
    }

    const builders = new Map(Object.entries({ check, area, timeline, schedule, library, assign }));

    window.YHBaseTools = {
        mount(config, root, changed) {
            root.replaceChildren();
            const build = builders.get(config?.mode);
            if (build) return build(config, root, changed);
            const message = "이 화면의 도구를 열 수 없습니다.";
            root.append(element(root.ownerDocument, "p", message, "status"));
            return { getState: () => ({}), setState() {}, result: () => empty(message) };
        }
    };
})();
