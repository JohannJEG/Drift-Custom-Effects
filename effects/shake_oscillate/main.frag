#version 330 core

// Copyright (C) 2026 Johann JEG
// SPDX-License-Identifier: GPL-3.0-only
//
// This file is part of Drift Custom Effects.
// See the LICENSE file in the repository root.

in vec2 v_texCoord;
out vec4 fragColor;

uniform sampler2D u_currentTexture;
uniform vec2 u_resolution;
uniform float u_time;

uniform float u_global_amount;
uniform float u_movement_amount_x;
uniform float u_movement_speed_x;
uniform float u_movement_phase_x;
uniform float u_movement_amount_y;
uniform float u_movement_speed_y;
uniform float u_movement_phase_y;
uniform float u_rotation_amount;
uniform float u_rotation_speed;
uniform float u_rotation_phase;

// The source texture is sampled using manual bilinear interpolation
// and mirrored-repeat wrapping. All four color channels are preserved
// without premultiplication.

float mirrorRepeatUnit(float u) {
    return 1.0 - abs(mod(u, 2.0) - 1.0);
}

// Maps texture indices to mirrored-repeat coordinates.
// Supports negative indices and indices beyond texture boundaries.

int mirrorIndex(int i, int n) {
    int period = 2 * n;
    int r = int(mod(float(i), float(period)));
    if (r >= n)
        r = period - 1 - r;
    return r;
}

// Samples the texture using bilinear interpolation with mirrored edges.

vec4 sampleMirroredBilinear(sampler2D tex, vec2 uv) {
    ivec2 sizeI = textureSize(tex, 0);
    vec2 size = vec2(sizeI);

    // Fold coordinates outside the normalized texture boundaries.
    // Coordinates inside [0,1] remain unchanged.

    vec2 u = uv;
    if (u.x < 0.0 || u.x > 1.0)
        u.x = mirrorRepeatUnit(u.x);
    if (u.y < 0.0 || u.y > 1.0)
        u.y = mirrorRepeatUnit(u.y);

    // Calculate the four neighboring texels for bilinear interpolation.

    vec2 coord = u * size - 0.5;
    vec2 base = floor(coord);
    vec2 f = coord - base;
    ivec2 i0 = ivec2(base);
    ivec2 i1 = i0 + 1;

    // Apply mirrored indexing to all four neighboring texels.

    int x0 = mirrorIndex(i0.x, sizeI.x);
    int x1 = mirrorIndex(i1.x, sizeI.x);
    int y0 = mirrorIndex(i0.y, sizeI.y);
    int y1 = mirrorIndex(i1.y, sizeI.y);

    vec4 c00 = texelFetch(tex, ivec2(x0, y0), 0);
    vec4 c10 = texelFetch(tex, ivec2(x1, y0), 0);
    vec4 c01 = texelFetch(tex, ivec2(x0, y1), 0);
    vec4 c11 = texelFetch(tex, ivec2(x1, y1), 0);
    return mix(mix(c00, c10, f.x), mix(c01, c11, f.x), f.y);
}

void main() {
    // Convert texture coordinates to the effect's Y-up coordinate space.
    vec2 uv = vec2(v_texCoord.x, 1.0 - v_texCoord.y);

    float aspect = u_resolution.x / u_resolution.y;
    vec2 p = vec2((uv.x - 0.5) * aspect + 0.5, uv.y);

    // Apply horizontal and vertical oscillating displacement.
    p.x += (u_movement_amount_x - 0.5) * 0.2 * u_global_amount
         * sin(u_movement_speed_x * 4.0 * u_time + u_movement_phase_x);

    p.y += (u_movement_amount_y - 0.5) * 0.2 * u_global_amount
         * cos(u_movement_speed_y * 4.0 * u_time + u_movement_phase_y);

    // Apply oscillating rotation around the image center.
    float rotation = (u_rotation_amount - 0.5) * 0.25 * u_global_amount
                   * sin(u_rotation_speed * 4.0 * u_time + u_rotation_phase);

    vec2 q = p - 0.5;
    p = vec2(q.x * cos(rotation) - q.y * sin(rotation),
             q.x * sin(rotation) + q.y * cos(rotation)) + 0.5;

    // Restore aspect ratio and convert back to texture coordinates.
    vec2 uvFinal = vec2((p.x - 0.5) / aspect + 0.5, p.y);
    vec2 driftUv = vec2(uvFinal.x, 1.0 - uvFinal.y);

    // Sample the transformed image with bilinear interpolation
    // and mirrored-repeat edge handling.
    fragColor = sampleMirroredBilinear(u_currentTexture, driftUv);
}
