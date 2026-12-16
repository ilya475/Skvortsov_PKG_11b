const Math3D = (() => {
    function identity() {
        return [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 0, 1]
        ];
    }

    function multiply(a, b) {
        const res = [
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0]
        ];
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                let sum = 0;
                for (let k = 0; k < 4; k++) {
                    sum += a[r][k] * b[k][c];
                }
                res[r][c] = sum;
            }
        }
        return res;
    }

    function subVec3(a, b) {
        return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    }

    function dotVec3(a, b) {
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    function crossVec3(a, b) {
        return [
            a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]
        ];
    }

    function lengthVec3(v) {
        return Math.hypot(v[0], v[1], v[2]);
    }

    function normalizeVec3(v) {
        const len = lengthVec3(v);
        if (len < 1e-9) return [0, 0, 0];
        return [v[0] / len, v[1] / len, v[2] / len];
    }

    function translation(tx, ty, tz) {
        return [
            [1, 0, 0, tx],
            [0, 1, 0, ty],
            [0, 0, 1, tz],
            [0, 0, 0, 1]
        ];
    }

    function scaling(sx, sy, sz) {
        return [
            [sx, 0, 0, 0],
            [0, sy, 0, 0],
            [0, 0, sz, 0],
            [0, 0, 0, 1]
        ];
    }

    function rotationAroundAxis(point, axis, angleDeg) {
        const len = lengthVec3(axis);
        if (len < 1e-9 || Math.abs(angleDeg) < 1e-9) {
            return identity();
        }

        const [a, b, c] = [axis[0] / len, axis[1] / len, axis[2] / len];
        const rad = (angleDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const t = 1 - cos;

        const rotOrigin = [
            [t * a * a + cos, t * a * b - sin * c, t * a * c + sin * b, 0],
            [t * a * b + sin * c, t * b * b + cos, t * b * c - sin * a, 0],
            [t * a * c - sin * b, t * b * c + sin * a, t * c * c + cos, 0],
            [0, 0, 0, 1]
        ];

        const [x0, y0, z0] = point;
        if (x0 === 0 && y0 === 0 && z0 === 0) {
            return rotOrigin;
        }

        const toOrigin = translation(-x0, -y0, -z0);
        const fromOrigin = translation(x0, y0, z0);
        return multiply(fromOrigin, multiply(rotOrigin, toOrigin));
    }

    function composeTransform(params) {
        const s = scaling(params.scale[0], params.scale[1], params.scale[2]);
        const axis = subVec3(params.p2, params.p1);
        const r = rotationAroundAxis(params.p1, axis, params.angle);
        const [rx, ry, rz] = params.euler;
        const e = multiply(rotationAroundAxis([0,0,0], [0,0,1], rz), multiply(rotationAroundAxis([0,0,0], [0,1,0], ry), rotationAroundAxis([0,0,0], [1,0,0], rx)));
        const t = translation(params.translate[0], params.translate[1], params.translate[2]);
        return multiply(t, multiply(r, multiply(e, s)));
    }

    function linearDet3x3(m) {
        return (
            m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
            m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
            m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
        );
    }

    function transformHomogeneous(matrix, v) {
        const x = v[0];
        const y = v[1];
        const z = v[2];
        const w = v.length > 3 ? v[3] : 1;

        return [
            matrix[0][0] * x + matrix[0][1] * y + matrix[0][2] * z + matrix[0][3] * w,
            matrix[1][0] * x + matrix[1][1] * y + matrix[1][2] * z + matrix[1][3] * w,
            matrix[2][0] * x + matrix[2][1] * y + matrix[2][2] * z + matrix[2][3] * w,
            matrix[3][0] * x + matrix[3][1] * y + matrix[3][2] * z + matrix[3][3] * w
        ];
    }

    function transformPoint(matrix, vertex) {
        const [nx, ny, nz, nw] = transformHomogeneous(matrix, vertex);
        const w = Math.abs(nw) > 1e-9 ? nw : 1;
        return [nx / w, ny / w, nz / w, 1];
    }

    function transformVertices(matrix, vertices) {
        return vertices.map((v) => transformPoint(matrix, v));
    }

    function lookAt(eye, target, up) {
        const f = normalizeVec3(subVec3(target, eye));
        const r = normalizeVec3(crossVec3(f, up));
        const u = crossVec3(r, f);

        return [
            [r[0], r[1], r[2], -dotVec3(r, eye)],
            [u[0], u[1], u[2], -dotVec3(u, eye)],
            [-f[0], -f[1], -f[2], dotVec3(f, eye)],
            [0, 0, 0, 1]
        ];
    }

    function perspective(fovDeg, aspect, near, far) {
        const fovRad = (fovDeg * Math.PI) / 180;
        const tanHalfFov = Math.tan(fovRad / 2);
        const f = 1 / tanHalfFov;
        const nf = 1 / (near - far);

        return [
            [f / Math.max(0.1, aspect), 0, 0, 0],
            [0, f, 0, 0],
            [0, 0, (far + near) * nf, 2 * far * near * nf],
            [0, 0, -1, 0]
        ];
    }

    function projectClipToScreen(clip, width, height) {
        const [, , , w] = clip;
        if (Math.abs(w) < 1e-7 || w <= 0) {
            return null;
        }
        const ndcX = clip[0] / w;
        const ndcY = clip[1] / w;
        const ndcZ = clip[2] / w;

        return {
            x: (ndcX * 0.5 + 0.5) * width,
            y: (-ndcY * 0.5 + 0.5) * height,
            z: ndcZ * 0.5 + 0.5
        };
    }

    return {
        identity,
        multiply,
        subVec3,
        dotVec3,
        crossVec3,
        lengthVec3,
        normalizeVec3,
        translation,
        scaling,
        rotationAroundAxis,
        composeTransform,
        linearDet3x3,
        transformHomogeneous,
        transformPoint,
        transformVertices,
        lookAt,
        perspective,
        projectClipToScreen
    };
})();