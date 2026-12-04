/**
 * celshading.js
 * Custom toon / cel-shading system using GLSL ShaderMaterial.
 * Provides 3-band stepped lighting + dark outline rendering.
 */
(function () {
    'use strict';
    window.FI = window.FI || {};

    // — Toon GLSL shaders —

    const VERT_SRC = `
        precision highp float;

        attribute vec3 position;
        attribute vec3 normal;

        uniform mat4 worldViewProjection;
        uniform mat4 world;

        varying vec3 vNormal;

        void main() {
            gl_Position = worldViewProjection * vec4(position, 1.0);

            // Transform normal into world space (works for uniform scale)
            vNormal = normalize(mat3(world) * normal);
        }
    `;

    const FRAG_SRC = `
        precision highp float;

        varying vec3 vNormal;

        uniform vec3 baseColor;
        uniform vec3 lightDir;       // direction FROM surface TOWARD the light (normalized)
        uniform vec3 skyAmbient;     // top hemisphere color
        uniform vec3 groundAmbient;  // bottom hemisphere color

        void main() {
            vec3 N = normalize(vNormal);

            // Hemispheric ambient — sky vs ground
            float skyBlend = N.y * 0.5 + 0.5;
            vec3 ambient = mix(groundAmbient, skyAmbient, skyBlend) * 0.38;

            // Lambertian diffuse with 3-band toon quantization
            float diff = max(dot(N, lightDir), 0.0);
            float toon;

            if (diff > 0.65) toon = 1.0;
            else if (diff > 0.25) toon = 0.55;
            else toon = 0.15;

            vec3 color = baseColor * toon + ambient * baseColor;
            gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
        }
    `;

    // Track all toon materials so we can update the light direction later
    FI._toonMaterials = [];
    FI._toonLightDir = new BABYLON.Vector3(0.45, 0.80, -0.40).normalize();

    // — Public API —

    /**
     * Creates a cel-shaded ShaderMaterial.
     * @param {string} name
     * @param {BABYLON.Color3} color
     * @param {BABYLON.Scene} scene
     * @returns {BABYLON.ShaderMaterial}
     */
    FI.createToonMaterial = function (name, color, scene) {
        const mat = new BABYLON.ShaderMaterial(
            name,
            scene,
            {
                vertexSource: VERT_SRC,
                fragmentSource: FRAG_SRC
            },
            {
                attributes: ['position', 'normal'],
                uniforms: [
                    'worldViewProjection',
                    'world',
                    'baseColor',
                    'lightDir',
                    'skyAmbient',
                    'groundAmbient'
                ],
                needAlphaBlending: false
            }
        );

        mat.setColor3('baseColor', color);
        mat.setVector3('lightDir', FI._toonLightDir);
        mat.setColor3('skyAmbient', new BABYLON.Color3(0.60, 0.75, 1.00));
        mat.setColor3('groundAmbient', new BABYLON.Color3(0.30, 0.28, 0.38));

        mat.backFaceCulling = true;

        FI._toonMaterials.push(mat);
        return mat;
    };

    /**
     * Applies a toon material and cartoon outline to a mesh.
     * @param {BABYLON.AbstractMesh} mesh
     * @param {BABYLON.Color3} color
     * @param {BABYLON.Scene} scene
     * @param {number} outlineWidth [outlineWidth=0.04]
     */
    FI.applyToon = function (mesh, color, scene, outlineWidth) {
        mesh.material = FI.createToonMaterial(
            mesh.name + '_toon',
            color,
            scene
        );

        mesh.renderOutline = true;
        mesh.outlineColor = new BABYLON.Color3(0.05, 0.03, 0.08);
        mesh.outlineWidth = (outlineWidth !== undefined)
            ? outlineWidth
            : 0.04;
    };

    /**
     * Updates the light direction in all existing toon materials.
     * Call this after the DirectionalLight is created.
     * @param {BABYLON.Vector3} lightDirection — the light's direction property
     * (points FROM light INTO scene)
     */
    FI.updateToonLight = function (lightDirection) {
        // The shader expects "toward the light", so negate the light's direction
        FI._toonLightDir = lightDirection.scale(-1).normalize();

        FI._toonMaterials.forEach(function (m) {
            const isDisposed = typeof m.isDisposed === 'function'
                ? m.isDisposed()
                : m.isDisposed === true;
            if (!isDisposed) {
                m.setVector3('lightDir', FI._toonLightDir);
            }
        });
    };
})();