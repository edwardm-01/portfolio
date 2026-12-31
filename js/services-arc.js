(function (root) {
    'use strict';

    const DEG = Math.PI / 180;

    function computeArcLayout(count, options) {
        const settings = {
            radius: 1000,
            stepDeg: 10,
            glideFactor: 0.18,
            rotationFactor: 0.5,
            focusIndex: (count - 1) / 2,
            ...options
        };
        const glideDeg = ((count - 1) / 2 - settings.focusIndex) * settings.stepDeg * settings.glideFactor;
        return Array.from({ length: count }, (_, index) => {
            const thetaDeg = (index - (count - 1) / 2) * settings.stepDeg + glideDeg;
            const rad = thetaDeg * DEG;
            return {
                x: settings.radius * Math.sin(rad),
                y: settings.radius * (1 - Math.cos(rad)),
                rotation: thetaDeg * settings.rotationFactor
            };
        });
    }

    function getArcCardBounds(slot, options) {
        const settings = {
            cardWidth: 0,
            cardHeight: 0,
            rotation: slot.rotation,
            state: 'rotated',
            originY: 0.85,
            scale: 1.025,
            lift: 10.5,
            ...options
        };
        const isActive = settings.state === 'active';
        const rotation = isActive ? 0 : settings.rotation;
        const scale = isActive ? settings.scale : 1;
        const lift = isActive ? settings.lift : 0;
        const originX = slot.x;
        const originYWorld = slot.y + settings.originY * settings.cardHeight - lift;
        const rad = rotation * DEG;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        const corners = [
            [-settings.cardWidth / 2, -settings.originY * settings.cardHeight],
            [settings.cardWidth / 2, -settings.originY * settings.cardHeight],
            [settings.cardWidth / 2, (1 - settings.originY) * settings.cardHeight],
            [-settings.cardWidth / 2, (1 - settings.originY) * settings.cardHeight]
        ];

        let left = Infinity;
        let right = -Infinity;
        let top = Infinity;
        let bottom = -Infinity;

        for (const [lx, ly] of corners) {
            const x = originX + scale * (lx * cos - ly * sin);
            const y = originYWorld + scale * (lx * sin + ly * cos);
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }

        return { left, right, top, bottom };
    }

    function solveArcGeometry(options) {
        const settings = {
            count: 4,
            stageWidth: 1000,
            cardWidth: 240,
            cardHeight: 480,
            padding: 8,
            radiusFactor: 0.9,
            minRadius: 760,
            minOverlap: 20,
            maxOverlap: 60,
            rotationFactor: 0.5,
            glideFactor: 0.18,
            scale: 1.025,
            lift: 10.5,
            originY: 0.85,
            maxStepDeg: 20,
            stepResolution: 0.05,
            ...options
        };
        const radius = Math.max(settings.minRadius, settings.stageWidth * settings.radiusFactor);
        const limit = settings.stageWidth / 2 - settings.padding;
        const maxOverlap = settings.count > 4
            ? Math.max(settings.maxOverlap, settings.cardWidth * 0.34)
            : settings.maxOverlap;
        const rotationFactors = [
            settings.rotationFactor,
            settings.rotationFactor * 0.75,
            settings.rotationFactor * 0.5,
            settings.rotationFactor * 0.25,
            0
        ].filter((value, index, list) => value >= 0 && list.indexOf(value) === index);

        for (const rotationFactor of rotationFactors) {
            const chordStep = 2 * Math.asin(Math.min(1, settings.cardWidth / (2 * radius))) / DEG;
            const minStep = chordStep * 0.45;
            const maxStep = Math.min(settings.maxStepDeg, chordStep * 0.95);

            for (let stepDeg = maxStep; stepDeg >= minStep; stepDeg -= settings.stepResolution) {
                const result = layoutFits(stepDeg, rotationFactor);
                if (result) {
                    return {
                        radius,
                        stepDeg,
                        rotationFactor,
                        glideFactor: settings.glideFactor,
                        offsetY: result.offsetY,
                        bounds: result.bounds
                    };
                }
            }
        }

        // Narrowest fallback: cards stacked with no lateral travel.
        const fallbackLayout = computeArcLayout(settings.count, {
            radius,
            stepDeg: 0,
            glideFactor: 0,
            rotationFactor: 0,
            focusIndex: 0
        });
        const raw = boundsForAllFocus(fallbackLayout, { ...settings, rotationFactor: 0 });
        return {
            radius,
            stepDeg: 0,
            rotationFactor: 0,
            glideFactor: 0,
            offsetY: raw.offsetY,
            bounds: raw.bounds
        };

        function layoutFits(stepDeg, rotationFactor) {
            let agg = null;
            for (let focusIndex = 0; focusIndex < settings.count; focusIndex++) {
                const layout = computeArcLayout(settings.count, {
                    radius,
                    stepDeg,
                    glideFactor: settings.glideFactor,
                    rotationFactor,
                    focusIndex
                });
                for (let index = 0; index < layout.length - 1; index++) {
                    const spacing = layout[index + 1].x - layout[index].x;
                    if (spacing < settings.cardWidth - maxOverlap - 0.01) return null;
                    if (spacing > settings.cardWidth - settings.minOverlap + 0.01) return null;
                }
                agg = mergeBounds(agg, boundsForFocus(layout, settings));
            }
            if (!agg) return null;
            if (agg.minX < -limit - 0.01 || agg.maxX > limit + 0.01) return null;
            return {
                offsetY: Math.max(0, -agg.minY),
                bounds: {
                    minX: agg.minX,
                    maxX: agg.maxX,
                    minY: agg.minY + Math.max(0, -agg.minY),
                    maxY: agg.maxY + Math.max(0, -agg.minY)
                }
            };
        }

        function boundsForAllFocus(layout, opts) {
            let agg = boundsForFocus(layout, opts);
            const offsetY = Math.max(0, -agg.minY);
            agg = {
                minX: agg.minX,
                maxX: agg.maxX,
                minY: agg.minY + offsetY,
                maxY: agg.maxY + offsetY
            };
            return { offsetY, bounds: agg };
        }

        function boundsForFocus(layout, opts) {
            let agg = null;
            for (const slot of layout) {
                for (const state of ['rotated', 'active']) {
                    const bounds = getArcCardBounds(slot, {
                        cardWidth: opts.cardWidth,
                        cardHeight: opts.cardHeight,
                        rotation: slot.rotation,
                        state,
                        originY: opts.originY,
                        scale: opts.scale,
                        lift: opts.lift
                    });
                    agg = mergeBounds(agg, {
                        minX: bounds.left,
                        maxX: bounds.right,
                        minY: bounds.top,
                        maxY: bounds.bottom
                    });
                }
            }
            return agg;
        }

        function mergeBounds(agg, next) {
            if (!agg) {
                return { ...next };
            }
            return {
                minX: Math.min(agg.minX, next.minX),
                maxX: Math.max(agg.maxX, next.maxX),
                minY: Math.min(agg.minY, next.minY),
                maxY: Math.max(agg.maxY, next.maxY)
            };
        }
    }

    function buildGuidePath(options) {
        const settings = {
            stageWidth: 1000,
            cardHeight: 480,
            radius: 900,
            stepDeg: 10,
            glideFactor: 0.18,
            focusIndex: 1.5,
            count: 4,
            gap: 12,
            offsetY: 0,
            ...options
        };
        const shift = ((settings.count - 1) / 2 - settings.focusIndex) * settings.stepDeg * settings.glideFactor;
        const halfSpan = ((settings.count - 1) / 2 + settings.glideFactor) * settings.stepDeg;
        const startDeg = -halfSpan + shift - settings.stepDeg * 0.5;
        const endDeg = halfSpan + shift + settings.stepDeg * 0.5;
        const step = 1.5;
        const points = [];

        for (let theta = startDeg; theta <= endDeg + 0.001; theta += step) {
            const rad = theta * DEG;
            const x = settings.stageWidth / 2 + settings.radius * Math.sin(rad);
            const y = settings.offsetY + settings.cardHeight + settings.gap + settings.radius * (1 - Math.cos(rad));
            if (x >= 0 && x <= settings.stageWidth) {
                points.push([x, y]);
            }
        }

        if (points.length < 2) {
            const midY = settings.offsetY + settings.cardHeight + settings.gap;
            return `M 0 ${midY.toFixed(2)} L ${settings.stageWidth} ${midY.toFixed(2)}`;
        }

        return points
            .map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
            .join(' ');
    }

    const api = {
        computeArcLayout,
        getArcCardBounds,
        solveArcGeometry,
        buildGuidePath
    };

    root.ServicesArc = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
