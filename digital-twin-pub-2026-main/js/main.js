/* =============================================================================
 * 인트로 로그인 — 제출 시 index.html 이동
 * ============================================================================= */
(function () {
    "use strict";

    var form = document.getElementById("form-login");
    if (!form) return;

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        window.location.href = "./index.html";
    });
})();



/* =============================================================================
 * main.js — 메인(통합현황) 페이지 동작
 * =============================================================================
 *
 * [기능]
 * 1. OEE 현황 워터폴 차트
 *    - 가동률·성능률·품질률 더미(또는 서버) 값을 받아 OEE를 계산.
 *    - 손실 구간 높이/위치(--oee-h, --oee-bottom)를 갱신.
 *    - 헤더 종합값, 손실 수치(-%p), 하단 축 라벨을 함께 갱신.
 * 2. AI 생산량 예측 차트 (ECharts)
 *    - 실측(실선) / 예측(점선) / 목표(가로 점선)를 그림.
 *    - 현재 시각 이후 구간 배경, 끝점 라벨, hover 툴팁을 제공.
 * ============================================================================= */

(function () {
    "use strict";

    /* -------------------------------------------------------------------------
     * 1. OEE 현황 워터폴 차트
     * ------------------------------------------------------------------------- */

    /**
     * 더미 데이터 (추후 API/DB 응답으로 교체)
     * - availability: 가동률 (%)
     * - performance: 성능률 (%)
     * - quality: 품질률 (%)
     */
    var OEE_DUMMY = {
        availability: 91.4,
        performance: 88.0,
        quality: 95.1
    };

    /** 소수 n자리 반올림 */
    function roundTo(value, digits) {
        var factor = Math.pow(10, digits);
        return Math.round(value * factor) / factor;
    }

    /** 표시용 숫자 포맷 (예: 76.5, 11.0) */
    function formatNumber(value, digits) {
        return roundTo(value, digits).toFixed(digits);
    }

    /**
     * 가동·성능·품질 → 워터폴용 수치 계산
     *
     * OEE = 가동률 × 성능률 × 품질률
     * 각 손실 박스는 "직전 누적 효율 → 이번 반영 후 누적 효율" 구간을 표현한다.
     */
    function calcOeeWaterfall(rates) {
        var availability = Number(rates.availability) || 0;
        var performance = Number(rates.performance) || 0;
        var quality = Number(rates.quality) || 0;

        var afterAvailability = availability;
        var afterPerformance = (availability * performance) / 100;
        var oee = (availability * performance * quality) / 10000;

        var lossAvailability = 100 - afterAvailability;
        var lossPerformance = afterAvailability - afterPerformance;
        var lossQuality = afterPerformance - oee;

        return {
            availability: roundTo(availability, 1),
            performance: roundTo(performance, 1),
            quality: roundTo(quality, 1),
            oee: roundTo(oee, 1),
            columns: {
                plan: { height: 100, bottom: 0 },
                availability: {
                    height: roundTo(lossAvailability, 1),
                    bottom: roundTo(afterAvailability, 1),
                    delta: roundTo(lossAvailability, 1)
                },
                performance: {
                    height: roundTo(lossPerformance, 1),
                    bottom: roundTo(afterPerformance, 1),
                    delta: roundTo(lossPerformance, 1)
                },
                quality: {
                    height: roundTo(lossQuality, 1),
                    bottom: roundTo(oee, 1),
                    delta: roundTo(lossQuality, 1)
                },
                oee: { height: roundTo(oee, 1), bottom: 0 }
            }
        };
    }

    /** 컬럼 CSS 변수(--oee-h, --oee-bottom) 및 손실 텍스트 갱신 */
    function applyOeeColumn(root, key, column) {
        var col = root.querySelector('[data-oee-col="' + key + '"]');
        if (!col || !column) return;

        col.style.setProperty("--oee-h", String(column.height));
        col.style.setProperty("--oee-bottom", String(column.bottom));

        if (typeof column.delta === "number") {
            var deltaEl = col.querySelector("[data-oee-delta]");
            if (deltaEl) {
                deltaEl.textContent = "-" + formatNumber(column.delta, 1);
            }
        }
    }

    /** 하단 축 수치 갱신 */
    function applyOeeTick(root, key, text) {
        var tick = root.querySelector('[data-oee-tick="' + key + '"] [data-oee-tick-value]');
        if (tick) tick.textContent = text;
    }

    /**
     * OEE 카드 전체 렌더
     * @param {Object} rates - { availability, performance, quality }
     */
    function renderOeeStatus(rates) {
        var root = document.querySelector("[data-oee-status]");
        if (!root) return;

        var model = calcOeeWaterfall(rates);

        /* 헤더 종합 OEE */
        var totalEl = root.querySelector("[data-oee-total]");
        if (totalEl) totalEl.textContent = formatNumber(model.oee, 1);

        /* 워터폴 컬럼 */
        applyOeeColumn(root, "plan", model.columns.plan);
        applyOeeColumn(root, "availability", model.columns.availability);
        applyOeeColumn(root, "performance", model.columns.performance);
        applyOeeColumn(root, "quality", model.columns.quality);
        applyOeeColumn(root, "oee", model.columns.oee);

        /* 하단 축 */
        applyOeeTick(root, "plan", "100%");
        applyOeeTick(root, "availability", formatNumber(model.availability, 1) + "%");
        applyOeeTick(root, "performance", formatNumber(model.performance, 1) + "%");
        applyOeeTick(root, "quality", formatNumber(model.quality, 1) + "%");
        applyOeeTick(root, "oee", formatNumber(model.oee, 1) + "%");
    }

    function loadOeeStatus() {
        renderOeeStatus(OEE_DUMMY);
    }

    loadOeeStatus();




    /* -------------------------------------------------------------------------
     * 2. AI 생산량 예측 차트 (ECharts)
     * ------------------------------------------------------------------------- */

    /** 더미 데이터 (추후 API 응답으로 교체) */
    var AI_PRODUCTION_DUMMY = {
        categories: ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "14:30", "15:30", "16:30", "17:30"],
        actual: [90, 210, 380, 610, 790, 980, 1150, 1248, null, null, null],
        predict: [null, null, null, null, null, null, null, 1248, 1380, 1520, 1660],
        target: 1500,
        now: "14:30",
        yMax: 1800
    };

    var aiProductionChart = null;

    function formatAxisTime(value) {
        if (value === "08:00") return "08시";
        if (value === "11:00") return "11시";
        if (value === "14:00") return "14시";
        if (value === "17:30") return "17:30";
        return "";
    }

    function formatCount(value) {
        return Number(value).toLocaleString("ko-KR");
    }

    function buildAiProductionOption(data) {
        var pointColor = "#00E5FF";
        var goalColor = "#E0D48D";
        var textSub = "#95A6BF";
        var textPrimary = "#F3F7FF";

        return {
            animationDuration: 600,
            grid: {
                left: 8,
                right: 8,
                top: 28,
                bottom: 8,
                containLabel: true
            },
            tooltip: {
                trigger: "axis",
                axisPointer: {
                    type: "line",
                    lineStyle: {
                        color: "rgba(0, 229, 255, 0.45)",
                        type: "dashed",
                        width: 1
                    }
                },
                backgroundColor: "rgba(13, 23, 33, 0.96)",
                borderColor: "rgba(0, 229, 255, 0.55)",
                borderWidth: 1,
                padding: [12, 14],
                textStyle: {
                    fontFamily: "Pretendard, \"Noto Sans KR\", sans-serif"
                },
                extraCssText: "border-radius: 1rem; box-shadow: none;",
                formatter: function (params) {
                    if (!params || !params.length) return "";

                    var item = null;
                    var i;

                    for (i = 0; i < params.length; i += 1) {
                        if (params[i].value == null || params[i].value === "-") continue;
                        if (params[i].seriesName === "실측") {
                            item = params[i];
                            break;
                        }
                        if (!item) item = params[i];
                    }

                    if (!item) return "";

                    return (
                        '<div style="display:flex;flex-direction:column;gap:0.4rem;line-height:1.2;">' +
                            '<div style="color:#FFFFFF;font-size:1.4rem;font-weight:700;">' +
                                item.axisValue +
                            "</div>" +
                            '<div style="color:#00E5FF;font-size:1.2rem;font-weight:700;">' +
                                item.seriesName +
                                " " +
                                formatCount(item.value) +
                                " EA" +
                            "</div>" +
                        "</div>"
                    );
                }
            },
            xAxis: {
                type: "category",
                boundaryGap: false,
                data: data.categories,
                axisLine: { show: false },
                axisTick: { show: false },
                splitLine: { show: false },
                axisLabel: {
                    color: textSub,
                    fontSize: 11,
                    interval: 0,
                    formatter: formatAxisTime
                }
            },
            yAxis: {
                type: "value",
                min: 0,
                max: data.yMax,
                interval: data.yMax / 2,
                axisLine: { show: false },
                axisTick: { show: false },
                splitLine: {
                    lineStyle: {
                        color: "rgba(116, 141, 173, 0.22)",
                        type: "solid",
                        width: 1
                    }
                },
                axisLabel: {
                    color: textSub,
                    fontSize: 11,
                    formatter: function (value) {
                        return formatCount(value);
                    }
                }
            },
            series: [
                {
                    name: "실측",
                    type: "line",
                    data: data.actual,
                    smooth: 0.35,
                    symbol: "circle",
                    symbolSize: 7,
                    showSymbol: false,
                    connectNulls: false,
                    lineStyle: {
                        color: pointColor,
                        width: 2.5
                    },
                    itemStyle: {
                        color: pointColor,
                        borderColor: "#0E192B",
                        borderWidth: 2
                    },
                    emphasis: {
                        scale: 1.15,
                        itemStyle: {
                            color: pointColor,
                            borderColor: "#0E192B",
                            borderWidth: 2
                        }
                    },
                    z: 3,
                    markLine: {
                        silent: true,
                        symbol: "none",
                        animation: false,
                        data: [
                            {
                                yAxis: data.target,
                                label: {
                                    show: true,
                                    formatter: "목표 " + formatCount(data.target),
                                    position: "insideStartTop",
                                    color: goalColor,
                                    fontSize: 11,
                                    fontWeight: 500,
                                    distance: 4
                                },
                                lineStyle: {
                                    color: goalColor,
                                    type: "dashed",
                                    width: 1.5
                                }
                            },
                            {
                                xAxis: data.now,
                                label: { show: false },
                                lineStyle: {
                                    color: "rgba(0, 229, 255, 0.55)",
                                    type: "dashed",
                                    width: 1
                                }
                            }
                        ]
                    },
                    markArea: {
                        silent: true,
                        itemStyle: {
                            color: "rgba(0, 85, 255, 0.12)"
                        },
                        data: [
                            [
                                { xAxis: data.now },
                                { xAxis: data.categories[data.categories.length - 1] }
                            ]
                        ]
                    }
                },
                {
                    name: "예측",
                    type: "line",
                    data: data.predict,
                    smooth: 0.35,
                    symbol: "circle",
                    symbolSize: 7,
                    showSymbol: false,
                    connectNulls: false,
                    lineStyle: {
                        color: pointColor,
                        width: 2.5,
                        type: [6, 5]
                    },
                    itemStyle: {
                        color: pointColor,
                        borderColor: "#0E192B",
                        borderWidth: 2
                    },
                    emphasis: {
                        scale: 1.15
                    },
                    z: 4
                }
            ]
        };
    }

    var aiProductionData = null;

    /** 끝 수치를 차트 캔버스 밖 HTML로 띄워 오른쪽 여백을 쓰지 않음 */
    function updateAiProductionEndLabel(data) {
        var labelEl = document.querySelector("[data-ai-production-end]");
        if (!labelEl || !aiProductionChart || !data) return;

        var lastIndex = data.predict.length - 1;
        var lastValue = data.predict[lastIndex];
        if (lastValue == null) {
            labelEl.textContent = "";
            return;
        }

        var pixel = aiProductionChart.convertToPixel(
            { seriesIndex: 1 },
            [data.categories[lastIndex], lastValue]
        );

        if (!pixel || pixel.length < 2) return;

        labelEl.textContent = formatCount(lastValue);
        labelEl.style.left = pixel[0] + "px";
        labelEl.style.top = pixel[1] + "px";
    }

    function renderAiProductionChart(data) {
        var el = document.querySelector("[data-ai-production-chart]");
        if (!el || typeof echarts === "undefined") return;

        aiProductionData = data;

        if (!aiProductionChart) {
            aiProductionChart = echarts.init(el);
            aiProductionChart.on("finished", function () {
                updateAiProductionEndLabel(aiProductionData);
            });
        }

        aiProductionChart.setOption(buildAiProductionOption(data), true);
        updateAiProductionEndLabel(data);
    }

    function loadAiProductionChart() {
        renderAiProductionChart(AI_PRODUCTION_DUMMY);
    }

    function resizeAiProductionChart() {
        if (!aiProductionChart) return;
        aiProductionChart.resize();
        updateAiProductionEndLabel(aiProductionData);
    }

    loadAiProductionChart();
    window.addEventListener("resize", resizeAiProductionChart);

    if (typeof ResizeObserver !== "undefined") {
        var chartWrap = document.querySelector(".ai-production__chart-wrap");
        if (chartWrap) {
            var chartObserver = new ResizeObserver(function () {
                resizeAiProductionChart();
            });
            chartObserver.observe(chartWrap);
        }
    }





    /* -------------------------------------------------------------------------
     * 3. 에너지 현황 — 공정별 비율 차트
     * ------------------------------------------------------------------------- */

    /** 바·범례에 고정으로 쓰는 공정 순서 */
    var ENERGY_PROCESS_ORDER = ["투입", "적층", "밴딩", "용접", "검사", "포장"];

    /**
     * 더미 데이터 (추후 API/DB 응답으로 교체)
     * - name: 공정명 (ENERGY_PROCESS_ORDER 와 일치)
     * - value: 소비량(kWh 등). 합계 기준으로 비율·순위 계산
     */
    var ENERGY_CHART_DUMMY = [
        { name: "투입", value: 184 },
        { name: "적층", value: 645 },
        { name: "밴딩", value: 221 },
        { name: "용접", value: 461 },
        { name: "검사", value: 184 },
        { name: "포장", value: 147 }
    ];

    /**
     * value → 비율(%)·순위(1~6) 모델
     * - 바/범례 순서는 공정 고정 순서
     * - 색은 순위 기준 (--chart-1 = 1위 … --chart-6 = 6위)
     */
    function buildEnergyChartModel(items) {
        var byName = {};
        var total = 0;
        var i;

        for (i = 0; i < items.length; i++) {
            var raw = items[i];
            var name = raw && raw.name;
            var value = Math.max(0, Number(raw && raw.value) || 0);
            if (!name) continue;
            byName[name] = value;
            total += value;
        }

        if (total <= 0) total = 1;

        var ranked = ENERGY_PROCESS_ORDER.map(function (name) {
            return { name: name, value: byName[name] || 0 };
        }).sort(function (a, b) {
            return b.value - a.value;
        });

        var rankByName = {};
        for (i = 0; i < ranked.length; i++) {
            rankByName[ranked[i].name] = i + 1;
        }

        var segments = [];
        var offset = 0;

        for (i = 0; i < ENERGY_PROCESS_ORDER.length; i++) {
            var processName = ENERGY_PROCESS_ORDER[i];
            var processValue = byName[processName] || 0;
            var percent = (processValue / total) * 100;
            var displayPercent = roundTo(percent, 0);

            segments.push({
                name: processName,
                value: processValue,
                percent: percent,
                displayPercent: displayPercent,
                rank: rankByName[processName] || ENERGY_PROCESS_ORDER.length,
                center: offset + percent / 2
            });

            offset += percent;
        }

        var topTwo = ranked.slice(0, 2).map(function (item) {
            for (var s = 0; s < segments.length; s++) {
                if (segments[s].name === item.name) return segments[s];
            }
            return null;
        }).filter(Boolean);

        return {
            total: total,
            segments: segments,
            callouts: topTwo
        };
    }

    function renderEnergyChart(items) {
        var root = document.querySelector("[data-energy-chart]");
        if (!root) return;

        var model = buildEnergyChartModel(items || []);
        var barEl = root.querySelector("[data-energy-bar]");
        var calloutsEl = root.querySelector("[data-energy-callouts]");
        var legendEl = root.querySelector("[data-energy-legend]");
        if (!barEl || !calloutsEl || !legendEl) return;

        barEl.innerHTML = "";
        calloutsEl.innerHTML = "";
        legendEl.innerHTML = "";

        model.segments.forEach(function (seg) {
            var segEl = document.createElement("div");
            segEl.className =
                "energy-status__seg energy-status__seg--rank-" + seg.rank;
            segEl.style.flexGrow = String(Math.max(seg.percent, 0.01));
            segEl.title = seg.name + " " + seg.displayPercent + "%";
            barEl.appendChild(segEl);

            var legendItem = document.createElement("li");
            legendItem.className =
                "energy-status__legend-item energy-status__legend-item--rank-" +
                seg.rank;

            var swatch = document.createElement("span");
            swatch.className = "energy-status__legend-swatch";
            swatch.setAttribute("aria-hidden", "true");

            var label = document.createElement("span");
            label.className = "energy-status__legend-label";
            label.textContent = seg.name;

            legendItem.appendChild(swatch);
            legendItem.appendChild(label);
            legendEl.appendChild(legendItem);
        });

        model.callouts.forEach(function (seg) {
            var callout = document.createElement("div");
            callout.className =
                "energy-status__callout energy-status__callout--rank-" +
                seg.rank;
            callout.style.left = seg.center + "%";

            var text = document.createElement("span");
            text.className = "energy-status__callout-text";
            text.textContent = seg.name + " " + seg.displayPercent + "%";

            var marker = document.createElement("span");
            marker.className = "energy-status__callout-marker";

            callout.appendChild(text);
            callout.appendChild(marker);
            calloutsEl.appendChild(callout);
        });
    }

    function loadEnergyChart() {
        renderEnergyChart(ENERGY_CHART_DUMMY);
    }

    loadEnergyChart();
})();


