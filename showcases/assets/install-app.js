(() => {
    "use strict";

    function setupInstall() {
        const button = document.querySelector("[data-install]");
        const help = document.querySelector("[data-install-help]");
        const status = document.querySelector("[data-offline-status]");
        if (!button && !help && !status) return;

        let promptEvent;
        let workerReady = false;
        let workerFailed = false;
        let installed = window.matchMedia("(display-mode: standalone)").matches ||
            navigator.standalone === true;
        const installGuide = "브라우저 메뉴에서 앱 설치 또는 홈 화면에 추가를 선택하세요. 아이폰·아이패드는 Safari 공유 메뉴에서 홈 화면에 추가할 수 있습니다.";

        if (status && !status.hasAttribute("aria-live")) status.setAttribute("aria-live", "polite");

        function updateStatus() {
            if (!status) return;
            if (workerReady) {
                status.textContent = navigator.onLine
                    ? "인터넷 연결 없이도 이 앱 화면과 준비표 기능을 열 수 있습니다."
                    : "오프라인으로 열었습니다. 준비표는 이 기기에서 만들 수 있습니다.";
            } else if (workerFailed) {
                status.textContent = "오프라인용 화면을 저장하지 못했습니다. 인터넷 연결 후 이 페이지를 다시 열어 주세요.";
            } else {
                status.textContent = "처음 열 때 오프라인용 화면을 준비합니다.";
            }
        }

        function showHelp(text) {
            if (!help) return;
            help.textContent = text;
            help.hidden = false;
            button?.setAttribute("aria-expanded", "true");
        }

        function presentButton() {
            if (!button) return;
            button.hidden = installed;
            button.dataset.installReady = promptEvent ? "true" : "false";
            if (help?.id) button.setAttribute("aria-controls", help.id);
        }

        window.addEventListener("beforeinstallprompt", event => {
            event.preventDefault();
            if (installed) return;
            promptEvent = event;
            presentButton();
        });
        window.addEventListener("appinstalled", () => {
            installed = true;
            promptEvent = undefined;
            presentButton();
            if (help) help.hidden = true;
        });
        button?.addEventListener("click", async event => {
            event.preventDefault();
            if (installed) return;
            const pending = promptEvent;
            if (!pending) {
                showHelp(installGuide);
                return;
            }
            promptEvent = undefined;
            presentButton();
            button.disabled = true;
            try {
                await pending.prompt();
                const choice = await pending.userChoice;
                if (choice.outcome === "accepted") {
                    installed = true;
                    presentButton();
                    if (help) help.hidden = true;
                } else {
                    showHelp(installGuide);
                }
            } catch {
                showHelp(installGuide);
            } finally {
                button.disabled = false;
            }
        });

        window.addEventListener("online", updateStatus);
        window.addEventListener("offline", updateStatus);
        presentButton();

        if (!("serviceWorker" in navigator)) {
            if (status) status.textContent = "이 브라우저에서는 오프라인 저장을 사용할 수 없습니다.";
            return;
        }

        updateStatus();
        const worker = new URL("./sw.js", window.location.href);
        const scope = new URL("./", worker).href;
        navigator.serviceWorker.register(worker, { scope: "./" }).then(registration => {
            function watchUpdate() {
                const installing = registration.installing;
                if (!installing) return;
                installing.addEventListener("statechange", () => {
                    if (installing.state === "redundant" && !registration.active) {
                        workerFailed = true;
                        updateStatus();
                    }
                });
            }
            watchUpdate();
            registration.addEventListener("updatefound", watchUpdate);
            navigator.serviceWorker.ready.then(ready => {
                if (ready.scope !== scope) return;
                workerReady = true;
                workerFailed = false;
                updateStatus();
            });
        }).catch(() => {
            workerFailed = true;
            updateStatus();
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", setupInstall, { once: true });
    } else {
        setupInstall();
    }
})();
