/* =============================================================================
 * common.js — 공통 UI 동작
 * ============================================================================= */

/* 1. 사이드 메뉴 ============================================================================= */
(function () {
    "use strict";

    var sidebar = document.querySelector("[data-l-sidebar]");
    if (!sidebar) return;

    var toggleBtn = sidebar.querySelector("[data-l-sidebar-toggle]");
    var toggleIcon = toggleBtn ? toggleBtn.querySelector("i") : null;

    /* 현재 활성 2차 메뉴가 속한 1차 아코디언 열기 */
    function syncOpenWithActiveLeaf() {
        var activeLeaf = sidebar.querySelector(".l-sidebar__sub-item.is-active");
        if (!activeLeaf) return;

        var depth1 = activeLeaf.closest(".l-sidebar__item");
        if (!depth1) return;

        closeSiblingAccordions(depth1);
        openAccordion(depth1);
    }

    /* 사이드바 펼침/접힘 */
    function setExpanded(expanded) {
        sidebar.classList.toggle("is-expanded", expanded);

        if (toggleBtn) {
            toggleBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
            toggleBtn.setAttribute("aria-label", expanded ? "메뉴 접기" : "메뉴 펼치기");
        }

        if (toggleIcon) {
            toggleIcon.classList.toggle("ph-caret-right", !expanded);
            toggleIcon.classList.toggle("ph-caret-left", expanded);
        }

        if (!expanded) {
            closeAllAccordions();
        } else {
            /* 접힘에서 선택한 2차 메뉴가 보이도록 해당 아코디언 열기 */
            syncOpenWithActiveLeaf();
        }
    }

    function closeAccordion(item) {
        var trigger = item.querySelector(":scope > [data-l-sidebar-accordion]");
        var panel = item.querySelector(":scope > .l-sidebar__sub");

        item.classList.remove("is-open");
        if (trigger) trigger.setAttribute("aria-expanded", "false");
        if (panel) panel.hidden = true;
    }

    function openAccordion(item) {
        var trigger = item.querySelector(":scope > [data-l-sidebar-accordion]");
        var panel = item.querySelector(":scope > .l-sidebar__sub");

        item.classList.add("is-open");
        if (trigger) trigger.setAttribute("aria-expanded", "true");
        if (panel) panel.hidden = false;
    }

    /* 같은 레벨의 다른 아코디언 닫기 (한 개만 열림) */
    function closeSiblingAccordions(item) {
        var parent = item.parentElement;
        if (!parent) return;

        Array.prototype.forEach.call(parent.children, function (sibling) {
            if (sibling !== item && sibling.classList.contains("is-open")) {
                closeAccordion(sibling);
            }
        });
    }

    function closeAllAccordions() {
        sidebar.querySelectorAll(".l-sidebar__item.is-open").forEach(closeAccordion);
    }

    function clearDepth1Active() {
        sidebar.querySelectorAll(".l-sidebar__item.is-active").forEach(function (el) {
            el.classList.remove("is-active");
            var link = el.querySelector(":scope > .l-sidebar__link");
            if (link) link.removeAttribute("aria-current");
        });
    }

    function setDepth1Active(item) {
        clearDepth1Active();
        item.classList.add("is-active");

        var link = item.querySelector(":scope > a.l-sidebar__link");
        if (link) link.setAttribute("aria-current", "page");
    }

    function clearLeafActive() {
        sidebar.querySelectorAll(".l-sidebar__sub-item.is-active").forEach(function (el) {
            el.classList.remove("is-active");
        });
        sidebar.querySelectorAll(".l-sidebar__sub-link[aria-current]").forEach(function (el) {
            el.removeAttribute("aria-current");
        });
    }

    function setLeafActive(subItem) {
        clearLeafActive();
        subItem.classList.add("is-active");

        var link = subItem.querySelector(":scope > a.l-sidebar__sub-link");
        if (link) link.setAttribute("aria-current", "page");

        var depth1 = subItem.closest(".l-sidebar__item");
        if (depth1) setDepth1Active(depth1);
    }

    /* 펼침/접힘 토글 버튼 */
    if (toggleBtn) {
        toggleBtn.addEventListener("click", function () {
            setExpanded(!sidebar.classList.contains("is-expanded"));
        });
    }

    /* 메뉴 클릭 위임 */
    sidebar.addEventListener("click", function (e) {
        var accordionBtn = e.target.closest("[data-l-sidebar-accordion]");
        var depth1Link = e.target.closest(".l-sidebar__item > a.l-sidebar__link");
        var subLeaf = e.target.closest("a.l-sidebar__sub-link");

        /* 1차 아코디언 (하위 메뉴 있는 항목) */
        if (accordionBtn && sidebar.contains(accordionBtn)) {
            e.preventDefault();

            var item = accordionBtn.closest(".l-sidebar__item");
            if (!item) return;

            /* 접힘 상태: 아코디언 대신 첫 2차 메뉴로 이동 */
            if (!sidebar.classList.contains("is-expanded")) {
                var firstSubItem = item.querySelector(".l-sidebar__sub > .l-sidebar__sub-item");
                if (!firstSubItem) return;

                setLeafActive(firstSubItem);

                var firstLink = firstSubItem.querySelector(":scope > a.l-sidebar__sub-link");
                if (firstLink) {
                    var href = firstLink.getAttribute("href");
                    if (href && href !== "#") {
                        window.location.assign(firstLink.href);
                    }
                }
                return;
            }

            setDepth1Active(item);
            clearLeafActive();
            closeSiblingAccordions(item);

            if (item.classList.contains("is-open")) {
                closeAccordion(item);
            } else {
                openAccordion(item);
            }
            return;
        }

        /* 1차 리프 링크 (하위 없는 메뉴) */
        if (depth1Link && sidebar.contains(depth1Link)) {
            var depth1Item = depth1Link.closest(".l-sidebar__item");
            if (!depth1Item) return;

            setDepth1Active(depth1Item);
            clearLeafActive();
            closeAllAccordions();
            return;
        }

        /* 2차 리프 링크 */
        if (subLeaf && sidebar.contains(subLeaf)) {
            var subItem = subLeaf.closest(".l-sidebar__sub-item");
            if (!subItem) return;

            setLeafActive(subItem);
        }
    });
})();


/* 2. 드롭다운 + 모달 ======================================================================== */
(function () {
    "use strict";

    /* data-action → 모달 id 매핑 */
    var ACTION_MODAL_MAP = {
        profile: "modal-profile",
        password: "modal-password",
        withdraw: "modal-withdraw"
    };

    function getDropdown(el) {
        return el.closest("[data-c-dropdown]");
    }

    function closeDropdown(dropdown) {
        if (!dropdown) return;

        var trigger = dropdown.querySelector(".c-dropdown__trigger");
        var menu = dropdown.querySelector(".c-dropdown__menu");

        dropdown.classList.remove("is-open");
        if (trigger) trigger.setAttribute("aria-expanded", "false");
        if (menu) menu.hidden = true;
    }

    function openDropdown(dropdown) {
        if (!dropdown) return;

        document.querySelectorAll("[data-c-dropdown].is-open").forEach(closeDropdown);

        var trigger = dropdown.querySelector(".c-dropdown__trigger");
        var menu = dropdown.querySelector(".c-dropdown__menu");

        dropdown.classList.add("is-open");
        if (trigger) trigger.setAttribute("aria-expanded", "true");
        if (menu) menu.hidden = false;
    }

    function toggleDropdown(dropdown) {
        if (!dropdown) return;

        if (dropdown.classList.contains("is-open")) {
            closeDropdown(dropdown);
        } else {
            openDropdown(dropdown);
        }
    }

    function getBackdrop() {
        return document.querySelector("[data-c-modal-backdrop]");
    }

    function openModal(modalId) {
        var modal = document.getElementById(modalId);
        var backdrop = getBackdrop();

        if (!modal) return;

        /* 열려 있는 다른 모달 닫기 */
        document.querySelectorAll(".c-modal:not([hidden])").forEach(function (el) {
            el.hidden = true;
        });

        if (backdrop) backdrop.hidden = false;
        modal.hidden = false;
        document.body.style.overflow = "hidden";
    }

    function closeModal() {
        var backdrop = getBackdrop();
        var openModals = document.querySelectorAll(".c-modal:not([hidden])");

        openModals.forEach(function (el) {
            if (window.CPasswordToggle) {
                window.CPasswordToggle.reset(el);
            }
            el.hidden = true;
        });

        if (backdrop) backdrop.hidden = true;
        document.body.style.overflow = "";
    }

    document.addEventListener("click", function (e) {
        var trigger = e.target.closest(".c-dropdown__trigger");
        var item = e.target.closest(".c-dropdown__item");
        var dropdown = e.target.closest("[data-c-dropdown]");
        var closeBtn = e.target.closest("[data-c-modal-close]");
        var backdrop = e.target.closest("[data-c-modal-backdrop]");

        /* 드롭다운 트리거 */
        if (trigger) {
            e.preventDefault();
            toggleDropdown(getDropdown(trigger));
            return;
        }

        /* 드롭다운 메뉴 항목 → 모달 오픈 */
        if (item) {
            var action = item.getAttribute("data-action");
            var modalId = ACTION_MODAL_MAP[action];

            closeDropdown(getDropdown(item));

            if (modalId) {
                openModal(modalId);
            }
            /* logout 등은 추후 처리 */
            return;
        }

        /* 모달 닫기 (닫기 버튼 / 백드롭) */
        if (closeBtn || backdrop) {
            closeModal();
            return;
        }
    });

    /* Esc → 드롭다운·모달 닫기 */
    document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") return;

        document.querySelectorAll("[data-c-dropdown].is-open").forEach(closeDropdown);
        closeModal();
    });

    /* 프로필/비밀번호 폼 제출 (API 연동 전 placeholder) */
    document.addEventListener("submit", function (e) {
        var form = e.target.closest("#form-profile, #form-password");
        if (!form) return;

        e.preventDefault();
        closeModal();
    });
})();


/* 3. 비밀번호 표시/숨기기 ==================================================================== */
(function () {
    "use strict";

    function getControl(btn) {
        return btn.closest(".c-field__control");
    }

    function getInput(btn) {
        var control = getControl(btn);
        return control ? control.querySelector(".c-input") : null;
    }

    function setHiddenState(btn) {
        var input = getInput(btn);
        var icon = btn.querySelector("i");

        if (input) input.type = "password";
        btn.setAttribute("aria-label", "비밀번호 표시");
        btn.classList.remove("is-visible");

        if (icon) {
            icon.classList.remove("ph-eye-slash");
            icon.classList.add("ph-eye");
        }
    }

    function setVisibleState(btn) {
        var input = getInput(btn);
        var icon = btn.querySelector("i");

        if (input) input.type = "text";
        btn.setAttribute("aria-label", "비밀번호 숨기기");
        btn.classList.add("is-visible");

        if (icon) {
            icon.classList.remove("ph-eye");
            icon.classList.add("ph-eye-slash");
        }
    }

    function toggle(btn) {
        var input = getInput(btn);
        if (!input) return;

        if (input.type === "password") {
            setVisibleState(btn);
        } else {
            setHiddenState(btn);
        }
    }

    /* 모달 닫을 때 비밀번호 필드를 숨김 상태로 초기화 */
    function reset(scope) {
        var root = scope || document;

        root.querySelectorAll("[data-password-toggle]").forEach(setHiddenState);
    }

    document.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-password-toggle]");
        if (!btn) return;

        e.preventDefault();
        toggle(btn);
    });

    /* 모달 모듈에서 호출할 수 있도록 공개 */
    window.CPasswordToggle = {
        toggle: toggle,
        reset: reset
    };
})();
